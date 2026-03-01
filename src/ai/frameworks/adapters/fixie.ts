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
 * Fixie AI SDK adapter.
 *
 * Delegates to `@fixieai/sdk` at runtime.
 * Lazily imported so the dependency is only needed when this adapter is used.
 *
 * Expected peer dependency: `@fixieai/sdk`
 */
class FixieAdapter implements FrameworkAdapter {
  readonly name = "fixie";
  private config: FrameworkConfig;

  constructor(config: FrameworkConfig = {}) {
    this.config = config;
  }

  private async loadFixie() {
    try {
      // @ts-ignore — optional peer dependency, loaded at runtime
      return await import("@fixieai/sdk");
    } catch {
      throw new Error(
        "Fixie AI SDK not installed. Run: npm install @fixieai/sdk",
      );
    }
  }

  toNativeTool(tool: ToolDefinition): unknown {
    return {
      name: tool.name,
      description: tool.description,
      parameters: _z.toJSONSchema(tool.parameters),
      handler: tool.execute,
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    return _z.toJSONSchema(schema);
  }

  async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
    const fixie = await this.loadFixie();
    const modelName = request.model || this.config.defaultModel || "gpt-4o";

    // Fixie uses a conversation-style API
    const client = new (fixie as any).FixieClient({
      ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
      ...(this.config.baseUrl ? { url: this.config.baseUrl } : {}),
      ...(this.config.options || {}),
    });

    const messages: Array<{ role: string; content: string }> = [];
    if (request.system) {
      messages.push({ role: "system", content: request.system });
    }
    messages.push({ role: "user", content: request.prompt });

    const response = await client.chat({
      model: modelName,
      messages,
      ...(request.tools
        ? {
            tools: request.tools.map((t) => this.toNativeTool(t)),
          }
        : {}),
      ...(request.maxTokens ? { maxTokens: request.maxTokens } : {}),
      ...(request.temperature !== undefined
        ? { temperature: request.temperature }
        : {}),
    });

    return {
      text: response.message?.content || response.text || "",
      toolCalls: response.toolCalls?.map((tc: any) => ({
        toolName: tc.name,
        args: tc.arguments,
        result: tc.result,
      })),
      raw: response,
    };
  }

  async generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T> {
    // Request JSON output and parse with the provided Zod schema
    const jsonRequest: FrameworkRequest = {
      ...request,
      system: `${request.system || "You are a helpful assistant."}\n\nRespond ONLY with valid JSON matching the required schema. No additional text.`,
    };

    const response = await this.generateText(jsonRequest);
    const text = response.text || "";

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error(
        "Fixie adapter: could not extract JSON from response for structured output.",
      );
    }

    return schema.parse(JSON.parse(jsonMatch[0]));
  }
}

export const createFixieAdapter: FrameworkAdapterFactory = (config) =>
  new FixieAdapter(config);
