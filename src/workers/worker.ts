import { Processor } from "bullmq";
import { createWorker, EMBEDDING_TASK, embeddingQueue, embeddingQueueEvents, getQueueStats } from "@/lib/bullmq";
import { processEmbeddingJob } from "@/lib/rag/queue";

export function createAndStartWorker() {
  const processor: Processor = async (job) => {
    console.log(`\n📥 Worker received job ${job.id} (attempt ${job.attemptsMade + 1})`);

    if (job.name === EMBEDDING_TASK) {
      const { fileId } = job.data;
      if (!fileId) throw new Error("Missing fileId in job data");
      return processEmbeddingJob(fileId);
    }
  };

  const worker = createWorker(processor);

  worker.on("active", (job) => {
    console.log(`🟢 Job ${job.id} started - fileId: ${job.data.fileId}`);
  });

  worker.on("completed", (job, result) => {
    console.log(`✅ Job ${job.id} completed - ${result?.embeddingCount || 0} chunks embedded`);
  });

  worker.on("failed", (job, err) => {
    console.error(`💥 Job ${job?.id} failed (attempt ${job?.attemptsMade}): ${err.message}`);
  });

  worker.on("error", (err) => {
    console.error(`🔴 Worker error: ${err.message}`);
  });

  worker.on("drained", async () => {
    const stats = await getQueueStats();
    console.log(`📊 Queue drained - pending: ${stats.waiting}, completed: ${stats.completed}, failed: ${stats.failed}`);
  });

  embeddingQueueEvents.on("waiting", ({ jobId }) => {
    console.log(`⏳ Job ${jobId} waiting`);
  });

  embeddingQueueEvents.on("completed", async ({ jobId }) => {
    const job = await embeddingQueue.getJob(jobId);
    console.log(`🏁 Job ${jobId} finished - fileId: ${job?.data?.fileId}`);
  });

  embeddingQueueEvents.on("failed", ({ jobId, failedReason }) => {
    console.error(`❌ Job ${jobId} failed: ${failedReason}`);
  });

  console.log("🚀 Embedding queue worker started");

  return worker;
}
