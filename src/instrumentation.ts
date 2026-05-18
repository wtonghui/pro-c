export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { createAndStartWorker } = await import("@/workers/worker");
    const worker = createAndStartWorker();

    process.on("SIGTERM", async () => {
      await worker.close();
    });
    process.on("SIGINT", async () => {
      await worker.close();
    });
  }
}
