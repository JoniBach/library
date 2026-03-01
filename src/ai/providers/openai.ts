import { UseAIRequest, UseAIRequestSchema } from "./utils";
import { z as _z } from "zod";
import { getRequiredAPIKey } from "./utils";

let OpenAI: any;
let zodResponseFormat: any;
let cachedClient: any = null;
let cachedApiKey: string | null = null;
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

  if (!OpenAI) {
    const openaiModule = await import("openai");
    OpenAI = openaiModule.OpenAI;
    const helperModule = await import("openai/helpers/zod");
    zodResponseFormat = helperModule.zodResponseFormat;
  }

  const apiKey = parsedRequest.apiKey || getRequiredAPIKey("openai");
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new OpenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  const client = cachedClient;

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
