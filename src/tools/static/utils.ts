import { useStructured } from "../../ai/frameworks";
import { z } from "zod";

import type { StaticTool } from ".";
import { staticTool } from "./index";

type StaticToolDefinition = {
  input: z.ZodTypeAny;
  output: z.ZodTypeAny;
  fn: (input: unknown) => Promise<unknown>;
  request: {
    system: string;
    description: string;
  };
};

export const getStaticTool = (tool: StaticTool): StaticToolDefinition =>
  staticTool[tool] as StaticToolDefinition;

export const useTool = async (toolId: StaticTool, prompt: string) => {
  const tool = getStaticTool(toolId);
  const structuredOutputForInput = await useStructured<unknown>(
    {
      provider: "openai",
      system: `${tool.request.system}\n\nReturn JSON only. Match the output schema exactly.`,
      prompt,
    },
    tool.input as z.ZodType<unknown>,
  );

  const functionInput = tool.input.parse(structuredOutputForInput);

  const functionOutput = await tool.fn(functionInput);

  const parsedOutput = tool.output.parse(functionOutput);

  return parsedOutput;
};
