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
 * Vercel AI SDK adapter.
 *
 * Delegates to `ai` (the Vercel AI SDK package) at runtime.
 * The package is lazily imported so it only needs to be installed
 * when this adapter is actually used.
 *
 * Expected peer dependency: `ai` (^4.x)
 */
class VercelAIAdapter implements FrameworkAdapter {
  readonly name = "vercel-ai";
  private config: FrameworkConfig;
  private _ai: any = null;

  constructor(config: FrameworkConfig = {}) {
    this.config = config;
  }

  private async loadAI() {
    if (!this._ai) {
      try {
        // @ts-ignore — optional peer dependency, loaded at runtime
        this._ai = await import("ai");
      } catch {
        throw new Error(
          "Vercel AI SDK not installed. Run: npm install ai @ai-sdk/openai",
        );
      }
    }
    return this._ai;
  }

  /** Resolve a provider+model string into a Vercel AI SDK model instance. */
  private async resolveModel(provider?: string, model?: string) {
    const providerName = provider || this.config.defaultProvider || "openai";
    const modelName = model || this.config.defaultModel || "gpt-4o";

    // Attempt to load the corresponding @ai-sdk/<provider> package
    try {
      const providerModule = await import(`@ai-sdk/${providerName}`);
      const createModel =
        providerModule[providerName] || providerModule.default;
      if (typeof createModel === "function") {
        return createModel(modelName);
      }
      // Some provider modules export the provider as an object with a callable
      if (
        createModel &&
        typeof createModel === "object" &&
        typeof createModel.chat === "function"
      ) {
        return createModel.chat(modelName);
      }
      return createModel(modelName);
    } catch {
      throw new Error(
        `Could not load Vercel AI SDK provider "@ai-sdk/${providerName}". ` +
          `Install it with: npm install @ai-sdk/${providerName}`,
      );
    }
  }

  toNativeTool(tool: ToolDefinition): unknown {
    // Vercel AI SDK tool format
    return {
      [tool.name]: {
        description: tool.description,
        parameters: tool.parameters,
        execute: tool.execute,
      },
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    return _z.toJSONSchema(schema);
  }

  async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
    const ai = await this.loadAI();
    const model = await this.resolveModel(request.provider, request.model);

    const tools: Record<string, any> = {};
    if (request.tools) {
      for (const t of request.tools) {
        const native = this.toNativeTool(t) as Record<string, any>;
        Object.assign(tools, native);
      }
    }

    const result = await ai.generateText({
      model,
      system: request.system,
      prompt: request.prompt,
      tools: Object.keys(tools).length > 0 ? tools : undefined,
      maxTokens: request.maxTokens,
      temperature: request.temperature,
      maxSteps: request.maxSteps,
    });

    return {
      text: result.text,
      toolCalls: result.toolResults?.map((r: any) => ({
        toolName: r.toolName,
        args: r.args,
        result: r.result,
      })),
      usage: result.usage
        ? {
            promptTokens: result.usage.promptTokens,
            completionTokens: result.usage.completionTokens,
            totalTokens: result.usage.totalTokens,
          }
        : undefined,
      raw: result,
    };
  }

  async generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T> {
    const ai = await this.loadAI();
    const model = await this.resolveModel(request.provider, request.model);

    const result = await ai.generateObject({
      model,
      system: request.system,
      prompt: request.prompt,
      schema,
      maxTokens: request.maxTokens,
      temperature: request.temperature,
    });

    return result.object as T;
  }

  async streamText(request: FrameworkRequest): Promise<AsyncIterable<string>> {
    const ai = await this.loadAI();
    const model = await this.resolveModel(request.provider, request.model);

    const tools: Record<string, any> = {};
    if (request.tools) {
      for (const t of request.tools) {
        const native = this.toNativeTool(t) as Record<string, any>;
        Object.assign(tools, native);
      }
    }

    const result = ai.streamText({
      model,
      system: request.system,
      prompt: request.prompt,
      tools: Object.keys(tools).length > 0 ? tools : undefined,
      maxTokens: request.maxTokens,
      temperature: request.temperature,
    });

    return result.textStream;
  }
}

export const createVercelAIAdapter: FrameworkAdapterFactory = (config) =>
  new VercelAIAdapter(config);
