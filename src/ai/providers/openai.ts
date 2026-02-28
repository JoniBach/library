import { UseAIRequest, UseAIRequestSchema } from "./utils";
import { z as _z } from "zod";
import { OpenAI } from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { getRequiredAPIKey } from "./utils";
// Pure functional OpenAI interface factory
export const useOpenAi = async (
  request: UseAIRequest,
  zodSchema: _z.ZodType,
) => {
  const parsedRequest = UseAIRequestSchema.parse(request);
  const {
    system = "You are a helpful assistant.",
    content,
    provider = "openai",
    model = "gpt-5.1",
    description = "A simple conversation",
  } = parsedRequest;

  const client = new OpenAI({
    apiKey: getRequiredAPIKey("openai"),
  });

  const schema = zodResponseFormat(zodSchema, "response");

  const response = await client.chat.completions.parse({
    model: model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: content },
    ],
    response_format: schema,
  });

  return {
    input: parsedRequest,
    output: response.choices[0].message.parsed,
  };
};
