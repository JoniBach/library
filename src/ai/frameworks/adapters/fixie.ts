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
 * Fixie adapter (OpenAI-compatible gateway mode).
 *
 * Newer `@fixieai/sdk` versions are focused on AI-JSX agent runtime components
 * and no longer expose the legacy client constructor used by earlier releases.
 *
 * This adapter uses an OpenAI-compatible chat completions path and can target:
 * - Fixie proxy endpoint (when FIXIE credentials are provided), or
 * - direct OpenAI endpoint (fallback for local/dev compatibility).
 *
 * Expected dependency: `openai`
 */
class FixieAdapter implements FrameworkAdapter {
  readonly name = "fixie";
  private config: FrameworkConfig;
  private _openai: any = null;

  constructor(config: FrameworkConfig = {}) {
    this.config = config;
  }

  private async loadOpenAI() {
    if (!this._openai) {
      try {
        // @ts-ignore — optional dependency loaded at runtime
        const mod = await import("openai");
        this._openai = mod.default || mod;
      } catch {
        throw new Error("OpenAI SDK not installed. Run: npm install openai");
      }
    }
    return this._openai;
  }

  private resolveFixieRuntimeConfig() {
    const fixieApiKey =
      process.env.FIXIE_API_KEY || process.env.FIXIE_AUTH_TOKEN || "";

    const fixieApiUrl =
      this.config.baseUrl ||
      process.env.FIXIE_API_URL ||
      "https://api.fixie.ai";

    const hasFixieCreds = Boolean(fixieApiKey);

    if (hasFixieCreds) {
      const normalizedBaseUrl =
        fixieApiUrl.endsWith("/") ||
        fixieApiUrl.endsWith("/api/openai-proxy/v1")
          ? `${fixieApiUrl.replace(/\/$/, "")}${
              fixieApiUrl.endsWith("/api/openai-proxy/v1")
                ? ""
                : "/api/openai-proxy/v1"
            }`
          : `${fixieApiUrl}/api/openai-proxy/v1`;

      return {
        apiKey: fixieApiKey,
        baseURL: normalizedBaseUrl,
      };
    }

    // Default to OpenAI-compatible mode when explicit Fixie credentials are absent.
    const openaiApiKey =
      this.config.apiKey ||
      process.env.OPENAI_API_KEY ||
      process.env.OPENAI_KEY ||
      "";
    if (!openaiApiKey) {
      throw new Error(
        "Fixie adapter requires credentials. Provide FIXIE_API_KEY (gateway mode) or OPENAI_API_KEY (OpenAI-compatible mode).",
      );
    }

    return {
      apiKey: openaiApiKey,
      baseURL: undefined,
    };
  }

  toNativeTool(tool: ToolDefinition): unknown {
    return {
      type: "function",
      function: {
        name: tool.name,
        description: tool.description,
        parameters: _z.toJSONSchema(tool.parameters),
      },
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    return _z.toJSONSchema(schema);
  }

  async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
    const OpenAI = await this.loadOpenAI();
    const modelName = request.model || this.config.defaultModel || "gpt-4o";
    const runtime = this.resolveFixieRuntimeConfig();

    const client = new OpenAI({
      apiKey: runtime.apiKey,
      ...(runtime.baseURL ? { baseURL: runtime.baseURL } : {}),
      ...(this.config.options || {}),
    });

    const messages: Array<{ role: string; content: string }> = [];
    if (request.system) {
      messages.push({ role: "system", content: request.system });
    }
    messages.push({ role: "user", content: request.prompt });

    const response = await client.chat.completions.create({
      model: modelName,
      messages,
      ...(request.tools
        ? {
            tools: request.tools.map((t) => this.toNativeTool(t)),
          }
        : {}),
      ...(request.maxTokens ? { max_tokens: request.maxTokens } : {}),
      ...(request.temperature !== undefined
        ? { temperature: request.temperature }
        : {}),
    });

    const firstChoice = response.choices?.[0];
    const assistantMessage = firstChoice?.message;

    const toolCalls = assistantMessage?.tool_calls?.map((tc: any) => {
      let parsedArgs: unknown = tc.function?.arguments;
      if (typeof parsedArgs === "string") {
        try {
          parsedArgs = JSON.parse(parsedArgs);
        } catch {
          // Keep raw argument string if parsing fails.
        }
      }

      return {
        toolName: tc.function?.name || "unknown",
        args: parsedArgs,
        result: undefined,
      };
    });

    return {
      text: assistantMessage?.content || "",
      toolCalls: toolCalls?.length ? toolCalls : undefined,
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
    return parseStructuredFromText(text, schema, "Fixie adapter");
  }
}

export const createFixieAdapter: FrameworkAdapterFactory = (config) =>
  new FixieAdapter(config);
