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
  createFrameworkRunner,
  getActiveFrameworkName,
  isFrameworkAvailable,
  getAvailableFrameworks,
  useFramework,
  useStructured,
  useStream,
  toNativeTool,
  toNativeSchema,
  defineTool,
  type FrameworkRunner,
} from "./registry";

// ─── Universal Context Manager ─────────────────────────────────────────────────
export {
  createContextManager,
  getContextManager,
  setContextManager,
  createConversation,
  sendMessage,
  getConversation,
  setSystemMessage,
  startConversation,
  type ContextManager,
  type Message,
  type Conversation,
  MessageSchema,
  ConversationSchema,
} from "./context";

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
