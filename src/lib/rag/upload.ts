import { prisma } from '@/lib/prisma'
import { v4 as uuid } from "uuid";
import { uploadFile } from "@/lib/rag/stream";
import { enqueueFileEmbedding } from "@/lib/rag/queue";
export const processFileUpload = async (file: File, knowledgeBaseId: string, userId: string) => {
    try {
        const docId = uuid();
        const ext = file.name.split(".").pop() || "bin";

        const document = await prisma.document.create({
            data: {
                id: docId,
                title: file.name,
                fileName: file.name,
                fileUrl: '',
                fileType: ext.toLowerCase(),
                fileSize: file.size,
                knowledgeBaseId,
                status: "PENDING",
            },
        });
        const uploadResultMinIO = await uploadFile(file, userId)
        await prisma.document.update({
            where: { id: docId },
            data: { fileUrl: uploadResultMinIO.key },
        });
        await enqueueFileEmbedding(document.id, userId)
        return {
            id: document.id,
            name: document.title,
            size: document.fileSize,
            minioKey: document.fileUrl,
            status: 'READY',
        }
    }
    catch (error) {
        console.error('File upload failed:', error)
        throw error instanceof Error ? error : new Error(String(error))
    }
}