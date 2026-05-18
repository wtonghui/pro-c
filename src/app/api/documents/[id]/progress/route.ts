import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const doc = await prisma.document.findUnique({
    where: { id },
    include: { knowledgeBase: { select: { userId: true } } },
  });

  if (!doc || doc.knowledgeBase.userId !== session.user.id) {
    return new Response("Not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const channel = `doc:${id}:progress`;

      const subscriber = redis.duplicate();
      await subscriber.subscribe(channel);

      subscriber.on("message", (ch, message) => {
        const data = JSON.parse(message);
        controller.enqueue(
          encoder.encode(`event: progress\ndata: ${JSON.stringify(data)}\n\n`)
        );
        if (data.stage === "done" || data.stage === "failed") {
          controller.enqueue(
            encoder.encode(`event: ${data.stage}\ndata: {}\n\n`)
          );
          controller.close();
          subscriber.unsubscribe(channel);
          subscriber.quit();
        }
      });

      const currentStatus = await redis.get(`doc:${id}:status`);
      if (currentStatus) {
        const data = JSON.parse(currentStatus);
        controller.enqueue(
          encoder.encode(`event: progress\ndata: ${JSON.stringify(data)}\n\n`)
        );
      }
    },
    cancel() { /* cleanup handled in subscriber */ },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
