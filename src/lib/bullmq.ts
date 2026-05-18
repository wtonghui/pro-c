/**
 * BullMQ Queue Configuration
 * Central place for queue initialization and Redis connection
 * Using ioredis for better performance and reliability
 */

import { Queue, Worker, QueueEvents, Processor } from 'bullmq'
import { redis } from '@/lib/redis'

export const EMBEDDING_TASK = 'embedding'
export const EMBEDDING_QUEUE_NAME = 'embedding-queue'

export const getRedisClient = () => redis

export interface EmbeddingJobData {
  fileId: string
  priority?: number
  attempts?: number
}

export interface EmbeddingJobResult {
  success: boolean
  chunkCount?: number
  error?: string
  jobId?: string
  fileId?: string
  embeddingCount?: number
  completedAt?: Date
}

export type JobPriority = 1 | 2 | 3

export const embeddingQueue = new Queue<EmbeddingJobData>(EMBEDDING_QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: {
      age: 24 * 3600,
    },
    removeOnFail: {
      age: 7 * 24 * 3600,
    },
  },
})

export const embeddingQueueEvents = new QueueEvents(EMBEDDING_QUEUE_NAME, {
  connection: redis,
})

export const EMBEDDING_TASK_REF = 'process-embedding'

export async function getQueueStats() {
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    embeddingQueue.getWaitingCount(),
    embeddingQueue.getActiveCount(),
    embeddingQueue.getCompletedCount(),
    embeddingQueue.getFailedCount(),
    embeddingQueue.getDelayedCount(),
  ])

  return {
    waiting,
    active,
    completed,
    failed,
    delayed,
    total: waiting + active + completed + failed + delayed,
  }
}

export function createWorker(
  processor: Processor,
  concurrency = 5
): Worker<EmbeddingJobData> {
  return new Worker(EMBEDDING_QUEUE_NAME, processor, {
    connection: redis,
    concurrency,
    autorun: true,
    lockDuration: 60000,
    stalledInterval: 30000,
    maxStalledCount: 3,
  })
}
