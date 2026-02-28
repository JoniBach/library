// zod schemas here
import { z as _z } from "zod";

export const LLMMessageSchema = _z.object({
  role: _z.enum(["system", "user", "assistant"]),
  content: _z.string(),
});

export const LLMConfigSchema = _z.object({
  model: _z.string(),
  maxTokens: _z.number().optional(),
  temperature: _z.number().optional(),
  instructions: _z.string().optional(),
});

export const LLMRequestSchema = _z.object({
  config: LLMConfigSchema,
  messages: _z.array(LLMMessageSchema).optional(),
  input: _z.string().optional(),
  toolName: _z.string().optional(),
});

export const LLMResponseSchema = _z.object({
  output: _z.unknown(),
});

// TypeScript types inferred from Zod schemas
export type LLMMessage = _z.infer<typeof LLMMessageSchema>;
export type LLMConfig = _z.infer<typeof LLMConfigSchema>;
export type LLMRequest = _z.infer<typeof LLMRequestSchema>;
export type LLMResponse = _z.infer<typeof LLMResponseSchema>;

// Interface for LLM providers
export interface LLMProvider {
  generate(
    request: LLMRequest,
    responseSchema?: _z.ZodType,
  ): Promise<LLMResponse>;
}
