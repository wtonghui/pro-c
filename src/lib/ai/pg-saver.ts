import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";

let saver: PostgresSaver | null = null;

export async function getCheckpointer(): Promise<PostgresSaver> {
  if (saver) return saver;

  saver = PostgresSaver.fromConnString(process.env.DATABASE_URL!);
  await saver.setup();
  return saver;
}
