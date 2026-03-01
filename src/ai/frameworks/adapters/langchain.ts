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
 * LangChain adapter.
 *
 * Delegates to `@langchain/core` and the relevant provider packages at runtime.
 * Lazily imported so the dependency is only needed when this adapter is used.
 *
 * Expected peer dependencies:
 *  - `@langchain/core`
 *  - `@langchain/openai` / `@langchain/anthropic` / `@langchain/google-genai` etc.
 */
class LangChainAdapter implements FrameworkAdapter {
  readonly name = "langchain";
  private config: FrameworkConfig;

  constructor(config: FrameworkConfig = {}) {
    this.config = config;
  }

  /** Resolve a LangChain chat model based on provider string. */
  private async resolveChatModel(provider?: string, model?: string) {
    const providerName = provider || this.config.defaultProvider || "openai";
    const modelName = model || this.config.defaultModel || "gpt-4o";

    const providerMap: Record<string, { pkg: string; className: string }> = {
      openai: { pkg: "@langchain/openai", className: "ChatOpenAI" },
      anthropic: { pkg: "@langchain/anthropic", className: "ChatAnthropic" },
      google: { pkg: "@langchain/google-genai", className: "ChatGoogleGenerativeAI" },
    };

    const entry = providerMap[providerName];
    if (!entry) {
      throw new Error(
        `LangChain adapter: unsupported provider "${providerName}". ` +
          `Supported: ${Object.keys(providerMap).join(", ")}. ` +
          `For other providers, register a custom adapter.`,
      );
    }

    try {
      const mod = await import(entry.pkg);
      const ChatModel = mod[entry.className];
      return new ChatModel({
        model: modelName,
        modelName, // some packages use modelName
        ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
        ...(this.config.options || {}),
      });
    } catch {
      throw new Error(
        `LangChain provider package "${entry.pkg}" not installed. ` +
          `Run: npm install ${entry.pkg}`,
      );
    }
  }

  toNativeTool(tool: ToolDefinition): unknown {
    // LangChain DynamicStructuredTool-compatible shape
    return {
      name: tool.name,
      description: tool.description,
      schema: tool.parameters,
      func: tool.execute,
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    return _z.toJSONSchema(schema);
  }

  async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
    const chatModel = await this.resolveChatModel(request.provider, request.model);

    // Build messages
    const messages: Array<{ role: string; content: string }> = [];
    if (request.system) {
      messages.push({ role: "system", content: request.system });
    }
    messages.push({ role: "user", content: request.prompt });

    // Bind tools if provided
    let model = chatModel;
    if (request.tools && request.tools.length > 0) {
      try {
        const coreModule = await import("@langchain/core/tools");
        const { DynamicStructuredTool } = coreModule;

        const langchainTools = request.tools.map(
          (t) =>
            new DynamicStructuredTool({
              name: t.name,
              description: t.description,
              schema: t.parameters as _z.ZodObject<any>,
              func: t.execute as any,
            }),
        );

        model = chatModel.bindTools(langchainTools);
      } catch {
        throw new Error(
          'LangChain tools require @langchain/core. Run: npm install @langchain/core',
        );
      }
    }

    // Invoke via LangChain message classes
    let coreMessages: any;
    try {
      const msgModule = await import("@langchain/core/messages");
      coreMessages = msgModule;
    } catch {
      throw new Error(
        '@langchain/core not installed. Run: npm install @langchain/core',
      );
    }

    const lcMessages = messages.map((m) => {
      if (m.role === "system") return new coreMessages.SystemMessage(m.content);
      return new coreMessages.HumanMessage(m.content);
    });

    const result = await model.invoke(lcMessages);

    const toolCalls = result.tool_calls?.map((tc: any) => ({
      toolName: tc.name,
      args: tc.args,
      result: undefined,
    }));

    return {
      text: typeof result.content === "string" ? result.content : JSON.stringify(result.content),
      toolCalls: toolCalls?.length ? toolCalls : undefined,
      usage: result.usage_metadata
        ? {
            promptTokens: result.usage_metadata.input_tokens,
            completionTokens: result.usage_metadata.output_tokens,
            totalTokens: result.usage_metadata.total_tokens,
          }
        : undefined,
      raw: result,
    };
  }

  async generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T> {
    const chatModel = await this.resolveChatModel(request.provider, request.model);

    // Use LangChain's withStructuredOutput
    const structuredModel = chatModel.withStructuredOutput(schema);

    let coreMessages: any;
    try {
      coreMessages = await import("@langchain/core/messages");
    } catch {
      throw new Error(
        '@langchain/core not installed. Run: npm install @langchain/core',
      );
    }

    const lcMessages: any[] = [];
    if (request.system) {
      lcMessages.push(new coreMessages.SystemMessage(request.system));
    }
    lcMessages.push(new coreMessages.HumanMessage(request.prompt));

    const result = await structuredModel.invoke(lcMessages);
    return result as T;
  }

  async streamText(
    request: FrameworkRequest,
  ): Promise<AsyncIterable<string>> {
    const chatModel = await this.resolveChatModel(request.provider, request.model);

    let coreMessages: any;
    try {
      coreMessages = await import("@langchain/core/messages");
    } catch {
      throw new Error(
        '@langchain/core not installed. Run: npm install @langchain/core',
      );
    }

    const lcMessages: any[] = [];
    if (request.system) {
      lcMessages.push(new coreMessages.SystemMessage(request.system));
    }
    lcMessages.push(new coreMessages.HumanMessage(request.prompt));

    const stream = await chatModel.stream(lcMessages);

    async function* textStream() {
      for await (const chunk of stream) {
        const content = chunk.content;
        if (typeof content === "string") {
          yield content;
        } else if (Array.isArray(content)) {
          for (const part of content) {
            if (typeof part === "string") yield part;
            else if (part.type === "text") yield part.text;
          }
        }
      }
    }

    return textStream();
  }
}

export const createLangChainAdapter: FrameworkAdapterFactory = (config) =>
  new LangChainAdapter(config);
