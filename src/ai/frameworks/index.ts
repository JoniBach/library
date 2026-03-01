// ─── Schemas & Types ─────────────────────────────────────────────────────────
export {
  type ToolDefinition,
  type FrameworkRequest,
  type FrameworkResponse,
  type ToolCallResult,
  type FrameworkAdapter,
  type FrameworkConfig,
  type FrameworkAdapterFactory,
  ToolDefinitionSchema,
  ToolParameterSchema,
  FrameworkRequestSchema,
  FrameworkResponseSchema,
  ToolCallResultSchema,
  FrameworkConfigSchema,
} from "./schemas";

// ─── Registry & Switching ────────────────────────────────────────────────────
export {
  registerFramework,
  unregisterFramework,
  setFramework,
  getFramework,
  getActiveFrameworkName,
  isFrameworkAvailable,
  getAvailableFrameworks,
  useFramework,
  useStructured,
  useStream,
  toNativeTool,
  toNativeSchema,
  defineTool,
} from "./registry";

// ─── Adapter Factories ──────────────────────────────────────────────────────
export {
  createVercelAIAdapter,
  createLangChainAdapter,
  createLlamaIndexAdapter,
  createFixieAdapter,
  createCustomAdapter,
  createNativeAdapter,
  type CustomAdapterHandlers,
} from "./adapters";
