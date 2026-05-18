import { StateGraph, MessagesAnnotation, CompiledStateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { RunnableConfig } from "@langchain/core/runnables";
import { AIMessage, SystemMessage } from "@langchain/core/messages";
import { llm } from "./llm";
import { getCheckpointer } from "./pg-saver";
import { knowledgeSearchTool, documentGeneratorTool, calculatorTool } from "./tools";

const tools = [knowledgeSearchTool, documentGeneratorTool, calculatorTool];
const toolNode = new ToolNode(tools);

const baseSystemPrompt = `你是 CcBox AI 助手，一个专业的文档分析和知识管理助手。

你的能力:
1. 搜索知识库文档(search)，基于用户的知识库回答问题
2. 生成HTML格式的报告文档
3. 执行数学计算(calculator)

指导原则:
- 回答问题时，优先使用 knowledge_search 工具从知识库查找相关信息
- 当用户要求"生成报告"或"生成文档"时，使用 document_generator 工具（action='preview'）
- 引用来源时标注文档名称和相关度
- 使用中文回复
- 如果知识库中没有相关信息，诚实告知用户
- 生成的HTML报告应包含完整的文档结构、内联样式和响应式设计`;

async function agentNode(
  state: typeof MessagesAnnotation.State,
  config?: RunnableConfig
) {
  const kbIds = (config?.configurable as Record<string, unknown> | undefined)
    ?.knowledgeBaseIds as string[] | undefined;

  const prompt = kbIds?.length
    ? `${baseSystemPrompt}\n\n当前关联的知识库ID: [${kbIds.join(", ")}]。当用户询问需要知识库的问题时，使用 knowledge_search 工具，将 knowledgeBaseIds 设置为 [${kbIds.map((id) => `"${id}"`).join(", ")}]`
    : baseSystemPrompt;

  const llmWithTools = llm.bindTools(tools);
  const response = await llmWithTools.invoke(
    [new SystemMessage(prompt), ...state.messages],
    config
  );
  return { messages: [response] };
}

function shouldContinue(state: typeof MessagesAnnotation.State) {
  const lastMessage = state.messages[state.messages.length - 1];
  if (
    AIMessage.isInstance(lastMessage) &&
    (lastMessage as AIMessage).tool_calls?.length
  ) {
    return "tools";
  }
  return "__end__";
}

let compiledGraph: CompiledStateGraph<any, any, any> | null = null;

export async function getGraph(): Promise<CompiledStateGraph<any, any, any>> {
  if (compiledGraph) return compiledGraph;

  const checkpointer = await getCheckpointer();
  compiledGraph = new StateGraph(MessagesAnnotation)
    .addNode("agent", agentNode)
    .addNode("tools", toolNode)
    .addEdge("__start__", "agent")
    .addConditionalEdges("agent", shouldContinue as any)
    .addEdge("tools", "agent")
    .compile({ checkpointer });

  return compiledGraph;
}
