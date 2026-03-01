import { z as _z } from "zod";

// ─── Tool Definition Schema ─────────────────────────────────────────────────
// A framework-agnostic tool definition that can be converted to any framework's format.

export const ToolParameterSchema = _z.object({
  name: _z.string(),
  description: _z.string().optional(),
  schema: _z.custom<_z.ZodType>((val) => val instanceof _z.ZodType, {
    message: "Must be a Zod schema",
  }),
});

export const ToolDefinitionSchema = _z.object({
  name: _z.string(),
  description: _z.string(),
  parameters: _z.custom<_z.ZodType>((val) => val instanceof _z.ZodType, {
    message: "Must be a Zod schema",
  }),
  execute: _z.custom<(params: unknown) => Promise<unknown>>(
    (val) => typeof val === "function",
    {
      message: "Must be a function",
    },
  ),
});

export type ToolDefinition = _z.infer<typeof ToolDefinitionSchema>;

// ─── Framework Request Schema ────────────────────────────────────────────────
// The unified request shape that all framework adapters accept.

export const FrameworkRequestSchema = _z.object({
  provider: _z.string().default("openai"),
  model: _z.string().optional(),
  system: _z.string().default("You are a helpful assistant."),
  prompt: _z.string(),
  tools: _z.array(ToolDefinitionSchema).optional(),
  maxTokens: _z.number().optional(),
  temperature: _z.number().optional(),
  maxSteps: _z.number().optional(),
});

export type FrameworkRequest = _z.infer<typeof FrameworkRequestSchema>;

// ─── Framework Response Schema ───────────────────────────────────────────────
// The unified response shape that all framework adapters return.

export const ToolCallResultSchema = _z.object({
  toolName: _z.string(),
  args: _z.unknown(),
  result: _z.unknown(),
});

export type ToolCallResult = _z.infer<typeof ToolCallResultSchema>;

export const FrameworkResponseSchema = _z.object({
  text: _z.string().optional(),
  toolCalls: _z.array(ToolCallResultSchema).optional(),
  structured: _z.unknown().optional(),
  usage: _z
    .object({
      promptTokens: _z.number().optional(),
      completionTokens: _z.number().optional(),
      totalTokens: _z.number().optional(),
    })
    .optional(),
  raw: _z.unknown().optional(),
});

export type FrameworkResponse = _z.infer<typeof FrameworkResponseSchema>;

// ─── Framework Adapter Interface ─────────────────────────────────────────────
// Every framework adapter must implement this interface.

export interface FrameworkAdapter {
  readonly name: string;

  /** Generate text (and optionally invoke tools) */
  generateText(request: FrameworkRequest): Promise<FrameworkResponse>;

  /** Generate structured output validated against a Zod schema */
  generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T>;

  /** Stream text generation (optional capability) */
  streamText?(request: FrameworkRequest): Promise<AsyncIterable<string>>;

  /** Convert a ToolDefinition to the framework's native tool format */
  toNativeTool(tool: ToolDefinition): unknown;

  /** Convert a Zod schema to the framework's native schema format */
  toNativeSchema(schema: _z.ZodType): unknown;
}

// ─── Framework Adapter Factory ───────────────────────────────────────────────
// A factory function that creates a framework adapter with optional config.

export const FrameworkConfigSchema = _z.object({
  apiKey: _z.string().optional(),
  baseUrl: _z.string().optional(),
  defaultModel: _z.string().optional(),
  defaultProvider: _z.string().optional(),
  options: _z.record(_z.string(), _z.unknown()).optional(),
});

export type FrameworkConfig = _z.infer<typeof FrameworkConfigSchema>;

export type FrameworkAdapterFactory = (
  config?: FrameworkConfig,
) => FrameworkAdapter;
