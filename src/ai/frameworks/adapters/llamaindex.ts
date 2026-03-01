import { z as _z } from "zod";
import type {
  FrameworkAdapter,
  FrameworkAdapterFactory,
  FrameworkConfig,
  FrameworkRequest,
  FrameworkResponse,
  ToolDefinition,
} from "../schemas";
import { parseStructuredFromText } from "../json-utils";

/**
 * LlamaIndex adapter.
 *
 * Delegates to `llamaindex` at runtime.
 * Lazily imported so the dependency is only needed when this adapter is used.
 *
 * Expected peer dependency: `llamaindex` (^0.x)
 */
class LlamaIndexAdapter implements FrameworkAdapter {
  readonly name = "llamaindex";
  private config: FrameworkConfig;

  constructor(config: FrameworkConfig = {}) {
    this.config = config;
  }

  private async loadLlamaIndex() {
    try {
      // @ts-ignore — optional peer dependency, loaded at runtime
      return await import("llamaindex");
    } catch {
      throw new Error("LlamaIndex not installed. Run: npm install llamaindex");
    }
  }

  /** Resolve the LLM instance for LlamaIndex. */
  private async resolveLLM(provider?: string, model?: string) {
    const providerName = provider || this.config.defaultProvider || "openai";
    const modelName = model || this.config.defaultModel || "gpt-4o";

    const li = await this.loadLlamaIndex();

    // Try to import OpenAI from the correct location
    try {
      // Check if OpenAI is available as a separate import
      const { OpenAI } = await import("@llamaindex/openai");
      return new OpenAI({
        model: modelName,
        ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
        ...(this.config.options || {}),
      });
    } catch {
      // Fallback: try to use Settings with a basic configuration
      try {
        // Use the default LLM from Settings if available
        if (li.Settings.llm) {
          return li.Settings.llm;
        }
      } catch {
        // Continue to next fallback
      }
    }

    // Final fallback: throw error with installation instructions
    throw new Error(
      "LlamaIndex OpenAI provider not available. Please install @llamaindex/openai: npm install @llamaindex/openai",
    );
  }

  toNativeTool(tool: ToolDefinition): unknown {
    // LlamaIndex FunctionTool-compatible shape
    return {
      name: tool.name,
      description: tool.description,
      parameters: _z.toJSONSchema(tool.parameters),
      call: tool.execute,
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    return _z.toJSONSchema(schema);
  }

  async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
    const llm = await this.resolveLLM(request.provider, request.model);

    // Build messages for LlamaIndex chat
    const messages: Array<{ role: string; content: string }> = [];
    if (request.system) {
      messages.push({ role: "system", content: request.system });
    }
    messages.push({ role: "user", content: request.prompt });

    // LlamaIndex ChatMessage format
    const li = await this.loadLlamaIndex();
    const chatMessages = messages.map(
      (m) =>
        ({
          role: m.role as "system" | "user",
          content: m.content,
        }) as any,
    );

    const response = await llm.chat({ messages: chatMessages });

    return {
      text:
        typeof response.message?.content === "string"
          ? response.message.content
          : JSON.stringify(response.message?.content ?? response),
      raw: response,
    };
  }

  async generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T> {
    // LlamaIndex structured output: generate text then parse with Zod
    const response = await this.generateText(request);
    const text = response.text || "";
    return parseStructuredFromText(text, schema, "LlamaIndex adapter");
  }

  async streamText(request: FrameworkRequest): Promise<AsyncIterable<string>> {
    const llm = await this.resolveLLM(request.provider, request.model);

    const messages: Array<{ role: string; content: string }> = [];
    if (request.system) {
      messages.push({ role: "system", content: request.system });
    }
    messages.push({ role: "user", content: request.prompt });

    const chatMessages = messages.map(
      (m) =>
        ({
          role: m.role as "system" | "user",
          content: m.content,
        }) as any,
    );

    const stream = await llm.chat({ messages: chatMessages, stream: true });

    async function* textStream() {
      for await (const chunk of stream as any) {
        const delta = chunk.delta ?? chunk.message?.content;
        if (typeof delta === "string") {
          yield delta;
        }
      }
    }

    return textStream();
  }
}

export const createLlamaIndexAdapter: FrameworkAdapterFactory = (config) =>
  new LlamaIndexAdapter(config);
