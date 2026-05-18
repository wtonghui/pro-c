

import { embeddingQueue, type EmbeddingJobData, type EmbeddingJobResult, getQueueStats as getQueueStatsFromBullMQ, EMBEDDING_TASK } from '@/lib/bullmq'
import { prisma } from '@/lib/prisma'
import { splitTextByFile } from '@/lib/rag/splitter'
import { batchCreateFileChunks } from '@/lib/rag/vectorize'
import { getFileFromMinIO } from '@/lib/rag/stream'

export async function enqueueFileEmbedding(
    fileId: string,
    userId: string,
): Promise<string> {
    try {
        // Check if job already exists for this file
        const existingJob = await embeddingQueue.getJobs(
            ['waiting', 'active', 'delayed'],
            0,
            -1
        )

        const duplicateJob = existingJob.find(
            (job) => job.data.fileId === fileId
        )

        if (duplicateJob) {
            console.log(`Job already exists for file ${fileId}: ${duplicateJob.id}`)
            return duplicateJob.id as string
        }

        // Add job to queue with priority
        const job = await embeddingQueue.add(
            EMBEDDING_TASK,
            {
                fileId,
                // userId,
            },
            // {
            //   priority, // Lower number = higher priority
            //   jobId: `embedding-${fileId}-${Date.now()}`,
            // }
        )

        console.log(`✅ Enqueued file ${fileId} , Job ID: ${job.id}`)
        return job.id as string
    } catch (error) {
        console.error('Enqueue file embedding error:', error)
        throw error
    }
}


export async function processEmbeddingJob(fileId: string): Promise<EmbeddingJobResult> {
    try {
        console.log(`🔄 Processing embeddings for file ${fileId}`)

        const file = await prisma.document.findUnique({
            where: { id: fileId },
            include: { knowledgeBase: { select: { userId: true } } },
        })

        console.log(file, 'file')
        if (!file) throw new Error(`File not found: ${fileId}`)
        if (file.status !== "PENDING") throw new Error(`File is not pending: ${file.status}`)

        await prisma.document.update({
            where: { id: fileId },
            data: { status: "PROCESSING" },
        })

        const fileBuffer = await getFileFromMinIO(file.fileUrl)

        const chunks = await splitTextByFile(
            fileBuffer,
            file.fileName || file.title,
            file.fileType,
            file.knowledgeBase.userId,
            {
                chunkSize: 300,
                chunkOverlap: 50,
            }
        )
        console.log(`📝 Generated ${chunks.length} chunks from file ${file.fileName}`)

        const embeddingCount = await batchCreateFileChunks(chunks, file.id)

        await prisma.document.update({
            where: { id: fileId },
            data: { status: "READY", content: fileBuffer.toString("utf-8").slice(0, 10000) },
        })

        return {
            success: true,
            jobId: fileId,
            fileId,
            embeddingCount,
            completedAt: new Date(),
        }
    } catch (error) {
        console.error(`❌ Failed to process file ${fileId}:`, error)
        await prisma.document.update({
            where: { id: fileId },
            data: { status: "FAILED", errorMessage: String(error) },
        }).catch(() => { })
        throw error
    }
}