import { Readable } from 'stream'
import { minioClient, BUCKET_NAME, ensureBucket } from '@/lib/minio'

function webStreamToNodeStream(webStream: ReadableStream<Uint8Array>): Readable {
    const reader = webStream.getReader()
    return new Readable({
        async read() {
            try {
                const { done, value } = await reader.read()
                if (done) {
                    this.push(null)
                } else {
                    this.push(Buffer.from(value))
                }
            } catch (error) {
                this.destroy(error instanceof Error ? error : new Error(String(error)))
            }
        },
    })
}

export async function getFileUrl(objectKey: string, expirySeconds = 3600): Promise<string> {
    return minioClient.presignedGetObject(BUCKET_NAME, objectKey, expirySeconds)
}

export async function uploadFile(file: File, userId: string): Promise<{ key: string; url: string }> {
    if (!userId) throw new Error('User ID is required')
    if (!file || file.size === 0) throw new Error('Invalid file')

    const timestamp = Date.now()
    const sanitizedFilename = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const objectKey = `${userId}/${timestamp}-${sanitizedFilename}`

    const webStream = file.stream()
    const nodeStream = webStreamToNodeStream(webStream)

    await minioClient.putObject(BUCKET_NAME, objectKey, nodeStream, file.size, {
        'Content-Type': file.type || 'application/octet-stream',
    })

    const url = await getFileUrl(objectKey)
    return { key: objectKey, url }
}

export async function getFileFromMinIO(objectKey: string): Promise<Buffer> {
    await ensureBucket()

    try {
        const stream = await minioClient.getObject(BUCKET_NAME, objectKey)
        return new Promise<Buffer>((resolve, reject) => {
            const chunks: Buffer[] = []
            let totalSize = 0

            stream.on('data', (chunk: Buffer) => {
                totalSize += chunk.length
                chunks.push(chunk)
                if (totalSize > 500 * 1024 * 1024) {
                    console.warn(`Large file buffer: ${(totalSize / (1024 * 1024)).toFixed(2)}MB`)
                }
            })

            stream.on('end', () => {
                const buffer = Buffer.concat(chunks)
                resolve(buffer)
            })

            stream.on('error', (error: Error) => {
                console.error(`MinIO get file error for ${objectKey}:`, error)
                reject(error)
            })
        })
    } catch (error) {
        console.error('MinIO get file error:', error)
        throw new Error('Failed to get file from storage')
    }
}
