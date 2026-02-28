import { UseAIRequest, UseAIRequestSchema, getRequiredAPIKey } from "./utils";
import { z as _z } from "zod";
import { Anthropic } from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

// Pure functional Anthropic interface factory
export const useAnthropic = async (
  request: UseAIRequest,
  zodSchema: _z.ZodType,
) => {
  const parsedRequest = UseAIRequestSchema.parse(request);
  const {
    system = "You are a helpful assistant.",
    content,
    provider = "anthropic",
    model = "claude-sonnet-4-5-20250929",
    description = "A simple conversation",
  } = parsedRequest;

  const client = new Anthropic({
    apiKey: getRequiredAPIKey("anthropic"),
  });

  const schema = betaZodOutputFormat(zodSchema);

  const response = await client.beta.messages.parse({
    model: model,
    max_tokens: 1024,
    temperature: 1,
    system,
    betas: ["structured-outputs-2025-11-13"],
    messages: [{ role: "user", content: content }],
    output_format: schema,
  });

  return {
    input: parsedRequest,
    output: response.parsed_output,
  };
};
