import { z as _z } from "zod";
import type {
  FrameworkAdapter,
  FrameworkAdapterFactory,
  FrameworkConfig,
  FrameworkRequest,
  FrameworkResponse,
  ToolDefinition,
} from "./schemas";
import { FrameworkRequestSchema } from "./schemas";

// ─── Built-in framework names ────────────────────────────────────────────────

const BUILT_IN_FRAMEWORKS = [
  "vercel-ai",
  "langchain",
  "llamaindex",
  "fixie",
  "native",
] as const;

type BuiltInFramework = (typeof BUILT_IN_FRAMEWORKS)[number];

// ─── Framework registry ──────────────────────────────────────────────────────

const frameworkFactories: Map<string, FrameworkAdapterFactory> = new Map();
let activeFrameworkName: string | null = null;
let activeFrameworkInstance: FrameworkAdapter | null = null;

export interface FrameworkRunner {
  readonly name: string;
  generateText(request: FrameworkRequest): Promise<FrameworkResponse>;
  generateStructured<T>(
    request: FrameworkRequest,
    schema: _z.ZodType<T>,
  ): Promise<T>;
  streamText?(request: FrameworkRequest): Promise<AsyncIterable<string>>;
  toNativeTool(tool: ToolDefinition): unknown;
  toNativeSchema(schema: _z.ZodType): unknown;
}

// ─── Lazy-loading built-in adapters ──────────────────────────────────────────

const getBuiltInFactory = (name: string): FrameworkAdapterFactory | null => {
  switch (name) {
    case "vercel-ai":
      return require("./adapters/vercel-ai").createVercelAIAdapter;
    case "langchain":
      return require("./adapters/langchain").createLangChainAdapter;
    case "llamaindex":
      return require("./adapters/llamaindex").createLlamaIndexAdapter;
    case "fixie":
      return require("./adapters/fixie").createFixieAdapter;
    case "native":
      return require("./adapters/native").createNativeAdapter;
    default:
      return null;
  }
};

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Register a custom framework adapter factory.
 * @param name - Unique framework name
 * @param factory - Factory function that creates the adapter
 */
export const registerFramework = (
  name: string,
  factory: FrameworkAdapterFactory,
): void => {
  if (!name || typeof name !== "string") {
    throw new Error("Framework name must be a non-empty string");
  }
  if (typeof factory !== "function") {
    throw new Error("Framework factory must be a function");
  }
  frameworkFactories.set(name, factory);
};

/**
 * Unregister a framework adapter.
 * @param name - The framework name to remove
 */
export const unregisterFramework = (name: string): boolean => {
  if (activeFrameworkName === name) {
    activeFrameworkName = null;
    activeFrameworkInstance = null;
  }
  return frameworkFactories.delete(name);
};

/**
 * Set the active framework by name.
 * Subsequent calls to `useFramework()` will use this adapter.
 * @param name - Framework name (built-in or custom)
 * @param config - Optional configuration passed to the adapter factory
 */
export const setFramework = (name: string, config?: FrameworkConfig): void => {
  const factory = resolveFactory(name);
  if (!factory) {
    throw new Error(
      `Framework "${name}" is not registered. ` +
        `Available: ${getAvailableFrameworks().join(", ")}`,
    );
  }
  activeFrameworkName = name;
  activeFrameworkInstance = factory(config);
};

/**
 * Get the currently active framework adapter.
 * @throws Error if no framework is set
 */
export const getFramework = (): FrameworkAdapter => {
  if (!activeFrameworkInstance || !activeFrameworkName) {
    throw new Error(
      'No active framework. Call setFramework("vercel-ai") or similar first.',
    );
  }
  return activeFrameworkInstance;
};

/**
 * Get the name of the currently active framework.
 */
export const getActiveFrameworkName = (): string | null => {
  return activeFrameworkName;
};

/**
 * Check whether a framework is available (built-in or registered).
 * @param name - Framework name to check
 */
export const isFrameworkAvailable = (name: string): boolean => {
  return (
    (BUILT_IN_FRAMEWORKS as readonly string[]).includes(name) ||
    frameworkFactories.has(name)
  );
};

/**
 * List all available framework names (built-in + custom).
 */
export const getAvailableFrameworks = (): string[] => {
  const custom = Array.from(frameworkFactories.keys());
  return [
    ...BUILT_IN_FRAMEWORKS,
    ...custom.filter(
      (n) => !(BUILT_IN_FRAMEWORKS as readonly string[]).includes(n),
    ),
  ];
};

/**
 * Create an instance-scoped framework runner without mutating global active framework state.
 * Useful when multiple configured agents run concurrently.
 */
export const createFrameworkRunner = (
  name: string,
  config?: FrameworkConfig,
): FrameworkRunner => {
  const factory = resolveFactory(name);
  if (!factory) {
    throw new Error(
      `Framework "${name}" is not registered. ` +
        `Available: ${getAvailableFrameworks().join(", ")}`,
    );
  }

  const adapter = factory(config);

  return {
    name,
    async generateText(request: FrameworkRequest): Promise<FrameworkResponse> {
      const validated = FrameworkRequestSchema.parse(request);
      return adapter.generateText(validated);
    },
    async generateStructured<T>(
      request: FrameworkRequest,
      schema: _z.ZodType<T>,
    ): Promise<T> {
      const validated = FrameworkRequestSchema.parse(request);
      return adapter.generateStructured(validated, schema);
    },
    async streamText(
      request: FrameworkRequest,
    ): Promise<AsyncIterable<string>> {
      if (!adapter.streamText) {
        throw new Error(`Framework "${name}" does not support streaming.`);
      }
      const validated = FrameworkRequestSchema.parse(request);
      return adapter.streamText(validated);
    },
    toNativeTool(tool: ToolDefinition): unknown {
      return adapter.toNativeTool(tool);
    },
    toNativeSchema(schema: _z.ZodType): unknown {
      return adapter.toNativeSchema(schema);
    },
  };
};

// ─── Convenience wrappers that delegate to the active framework ──────────────

/**
 * Generate text using the active framework.
 * This is the primary entry-point — mirrors `useAI` for providers.
 */
export const useFramework = async (
  request: FrameworkRequest,
): Promise<FrameworkResponse> => {
  const adapter = getFramework();
  const validated = FrameworkRequestSchema.parse(request);
  return adapter.generateText(validated);
};

/**
 * Generate structured output using the active framework.
 */
export const useStructured = async <T>(
  request: FrameworkRequest,
  schema: _z.ZodType<T>,
): Promise<T> => {
  const adapter = getFramework();
  const validated = FrameworkRequestSchema.parse(request);
  return adapter.generateStructured(validated, schema);
};

/**
 * Stream text using the active framework (if supported).
 */
export const useStream = async (
  request: FrameworkRequest,
): Promise<AsyncIterable<string>> => {
  const adapter = getFramework();
  if (!adapter.streamText) {
    throw new Error(
      `Framework "${activeFrameworkName}" does not support streaming.`,
    );
  }
  const validated = FrameworkRequestSchema.parse(request);
  return adapter.streamText(validated);
};

/**
 * Convert a Zod-based tool definition to the active framework's native format.
 */
export const toNativeTool = (tool: ToolDefinition): unknown => {
  const adapter = getFramework();
  return adapter.toNativeTool(tool);
};

/**
 * Convert a Zod schema to the active framework's native schema format.
 */
export const toNativeSchema = (schema: _z.ZodType): unknown => {
  const adapter = getFramework();
  return adapter.toNativeSchema(schema);
};

// ─── Define a tool in framework-agnostic way ─────────────────────────────────

/**
 * Define a tool using a Zod schema. Works with any framework.
 * @param definition - Tool name, description, parameters (Zod), and execute fn
 * @returns The same definition (typed), ready to pass into `useFramework`
 */
export const defineTool = <TParams extends _z.ZodType>(definition: {
  name: string;
  description: string;
  parameters: TParams;
  execute: (params: _z.infer<TParams>) => Promise<unknown>;
}): ToolDefinition => {
  return definition as ToolDefinition;
};

// ─── Internal helpers ────────────────────────────────────────────────────────

function resolveFactory(name: string): FrameworkAdapterFactory | null {
  // Custom registrations take priority
  if (frameworkFactories.has(name)) {
    return frameworkFactories.get(name)!;
  }
  // Then built-in
  return getBuiltInFactory(name);
}
