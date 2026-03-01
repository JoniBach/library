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
 * Native adapter — placeholder for the future built-in agentic framework.
 *
 * This will eventually delegate to the library's own agentic pipeline,
 * combining the existing provider layer (useAI / useAnthropic / etc.)
 * with native tool orchestration.
 *
 * For now it throws informative errors so consumers know
 * the feature is coming.
 */
class NativeAdapter implements FrameworkAdapter {
  readonly name = "native";

  toNativeTool(tool: ToolDefinition): unknown {
    return {
      name: tool.name,
      description: tool.description,
      parameters: _z.toJSONSchema(tool.parameters),
      execute: tool.execute,
    };
  }

  toNativeSchema(schema: _z.ZodType): unknown {
    return _z.toJSONSchema(schema);
  }

  async generateText(_request: FrameworkRequest): Promise<FrameworkResponse> {
    throw new Error(
      "Native framework adapter is not yet implemented. " +
        "It will be available once agentic operations development is complete. " +
        'In the meantime, use setFramework("vercel-ai"), setFramework("langchain"), or another adapter.',
    );
  }

  async generateStructured<T>(
    _request: FrameworkRequest,
    _schema: _z.ZodType<T>,
  ): Promise<T> {
    throw new Error(
      "Native framework adapter is not yet implemented. " +
        "Structured output will be natively supported once agentic operations are ready.",
    );
  }

  async streamText(
    _request: FrameworkRequest,
  ): Promise<AsyncIterable<string>> {
    throw new Error(
      "Native framework adapter is not yet implemented. " +
        "Streaming will be natively supported once agentic operations are ready.",
    );
  }
}

export const createNativeAdapter: FrameworkAdapterFactory = (_config) =>
  new NativeAdapter();
