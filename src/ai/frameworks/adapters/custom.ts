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
 * Custom / user-configured agnostic adapter.
 *
 * This adapter accepts user-supplied handler functions so that *any*
 * framework (or no framework at all) can be wired in without writing
 * a full FrameworkAdapter class.
 *
 * Usage:
 * ```ts
 * registerFramework("my-framework", createCustomAdapter({
 *   generateText: async (request) => { ... },
 *   generateStructured: async (request, schema) => { ... },
 * }));
 * ```
 */

export interface CustomAdapterHandlers {
  /** Required: generate text from a prompt. */
  generateText: (request: FrameworkRequest) => Promise<FrameworkResponse>;

  /** Optional: generate structured output validated with a Zod schema. */
  generateStructured?: <T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ) => Promise<T>;

  /** Optional: stream text from a prompt. */
  streamText?: (request: FrameworkRequest) => Promise<AsyncIterable<string>>;

  /** Optional: convert a tool definition to native format. */
  toNativeTool?: (tool: ToolDefinition) => unknown;

  /** Optional: convert a Zod schema to native format. */
  toNativeSchema?: (schema: _z.ZodType) => unknown;
}

class CustomAdapter implements FrameworkAdapter {
  readonly name: string;
  private handlers: CustomAdapterHandlers;

  constructor(adapterName: string, handlers: CustomAdapterHandlers) {
    this.name = adapterName;
    this.handlers = handlers;
  }

  toNativeTool(tool: ToolDefinition): unknown {
    if (this.handlers.toNativeTool) {
      return this.handlers.toNativeTool(tool);
    }
    // Default: return a plain object representation
    return {
      name: tool.name,
      description: tool.description,
      parameters: _z.toJSONSchema(tool.parameters),
      execute: tool.execute,
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    if (this.handlers.toNativeSchema) {
      return this.handlers.toNativeSchema(schema);
    }
    return _z.toJSONSchema(schema);
  }

  async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
    return this.handlers.generateText(request);
  }

  async generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T> {
    if (this.handlers.generateStructured) {
      return this.handlers.generateStructured(request, schema);
    }

    // Fallback: generate text, extract JSON, validate with Zod
    const augmentedRequest: FrameworkRequest = {
      ...request,
      system: `${request.system || "You are a helpful assistant."}\n\nRespond ONLY with valid JSON matching the required schema. No additional text.`,
    };

    const response = await this.generateText(augmentedRequest);
    const text = response.text || "";

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error(
        `Custom adapter "${this.name}": could not extract JSON from response for structured output.`,
      );
    }

    return schema.parse(JSON.parse(jsonMatch[0]));
  }

  async streamText(
    request: FrameworkRequest,
  ): Promise<AsyncIterable<string>> {
    if (this.handlers.streamText) {
      return this.handlers.streamText(request);
    }
    throw new Error(
      `Custom adapter "${this.name}" does not implement streamText.`,
    );
  }
}

/**
 * Create a custom framework adapter from user-supplied handler functions.
 * @param handlers - Object with generateText (required) and optional methods
 * @param adapterName - Name for the adapter (default: "custom")
 */
export const createCustomAdapter = (
  handlers: CustomAdapterHandlers,
  adapterName = "custom",
): FrameworkAdapterFactory => {
  return (_config?: FrameworkConfig) => new CustomAdapter(adapterName, handlers);
};
