import { tool } from "@langchain/core/tools";
import { z } from "zod";

export const calculatorTool = tool(
  async (input: any) => {
    const { expression } = input;
    try {
      const sanitized = expression.replace(/[^0-9+\-*/().%\s]/g, "");
      const result = Function(`"use strict"; return (${sanitized})`)();
      return `计算结果: ${result}`;
    } catch {
      return "无法计算该表达式";
    }
  },
  {
    name: "calculator",
    description: "执行数学计算。输入一个数学表达式字符串。",
    schema: z.object({
      expression: z.string().describe("数学表达式，如 '(2+3)*4'"),
    }),
  }
);
