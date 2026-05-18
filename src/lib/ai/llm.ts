import { ChatDeepSeek } from "@langchain/deepseek";
import { createAgent } from 'langchain'



export const llm = new ChatDeepSeek({
  model: process.env.DEEPSEEK_API_MODEL,
  apiKey: process.env.DEEPSEEK_API_KEY,
  temperature: 1.3,
  streaming: true,
  modelKwargs: {
    thinking: { type: "disabled" }   // ✅ 正确禁用思考模式的参数
  },
});

export const deepseekAgent = (prompt: string) => createAgent({
  model: llm,
  systemPrompt: prompt,
})
