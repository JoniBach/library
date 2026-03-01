import { z as _z } from "zod";
import type {
  FrameworkAdapter,
  FrameworkAdapterFactory,
  FrameworkConfig,
  FrameworkRequest,
  FrameworkResponse,
  ToolDefinition,
} from "../schemas";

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

    // LlamaIndex uses OpenAI by default, but supports other providers
    if (providerName === "openai") {
      return new li.OpenAI({
        model: modelName,
        ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
        ...(this.config.options || {}),
      });
    }

    if (providerName === "anthropic") {
      return new li.Anthropic({
        model: modelName,
        ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
        ...(this.config.options || {}),
      });
    }

    // Fallback: try OpenAI with baseURL override
    return new li.OpenAI({
      model: modelName,
      ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
      ...(this.config.baseUrl ? { baseURL: this.config.baseUrl } : {}),
      ...(this.config.options || {}),
    });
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

    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error(
        "LlamaIndex adapter: could not extract JSON from response for structured output.",
      );
    }

    return schema.parse(JSON.parse(jsonMatch[0]));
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
