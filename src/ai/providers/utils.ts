import { z as _z } from "zod";
import type { LLMProvider as _LLMProvider } from "./schema";
import { LLMResponseSchema as _LLMResponseSchema } from "./schema";
import { config } from "./config";

// API Key Management
type ProviderName = string;

export type ProviderFactory = (
  request: UseAIRequest,
  zodSchema: _z.ZodType,
) => Promise<ProviderResponse>;

const apiKeys: Map<ProviderName, string> = new Map();
const customProviders: Map<string, ProviderFactory> = new Map();

/**
 * Register an API key for a specific provider
 * @param provider - The provider name (openai, anthropic, google)
 * @param apiKey - The API key to register
 */
export const registerAPIKey = (
  provider: ProviderName,
  apiKey: string,
): void => {
  if (!apiKey || typeof apiKey !== "string" || apiKey.trim() === "") {
    throw new Error(`Invalid API key provided for provider: ${provider}`);
  }
  apiKeys.set(provider, apiKey.trim());
};

/**
 * Register multiple API keys at once
 * @param keys - Object mapping provider names to API keys
 */
export const registerAPIKeys = (
  keys: Partial<Record<ProviderName, string>>,
): void => {
  Object.entries(keys).forEach(([provider, apiKey]) => {
    if (apiKey) {
      registerAPIKey(provider as ProviderName, apiKey);
    }
  });
};

/**
 * Get a registered API key for a provider
 * @param provider - The provider name
 * @returns The API key or undefined if not registered
 */
export const getAPIKey = (provider: ProviderName): string | undefined => {
  return apiKeys.get(provider);
};

/**
 * Get a required API key for a provider, throws if not found
 * @param provider - The provider name
 * @returns The API key
 * @throws Error if API key is not registered
 */
export const getRequiredAPIKey = (provider: ProviderName): string => {
  const apiKey = apiKeys.get(provider);
  if (!apiKey) {
    throw new Error(
      `API key for provider "${provider}" is not registered. ` +
        `Please call registerAPIKey("${provider}", "your-api-key") before using this provider.`,
    );
  }
  return apiKey;
};

/**
 * Check if an API key is registered for a provider
 * @param provider - The provider name
 * @returns True if API key is registered
 */
export const hasAPIKey = (provider: ProviderName): boolean => {
  return apiKeys.has(provider);
};

/**
 * Clear API key for a specific provider
 * @param provider - The provider name
 */
export const clearAPIKey = (provider: ProviderName): void => {
  apiKeys.delete(provider);
};

/**
 * Clear all registered API keys
 */
export const clearAllAPIKeys = (): void => {
  apiKeys.clear();
};

/**
 * Get list of providers with registered API keys
 * @returns Array of provider names that have API keys registered
 */
export const getRegisteredProviders = (): ProviderName[] => {
  return Array.from(apiKeys.keys());
};

// Universal AI request schema
export const UseAIRequestSchema = _z.object({
  system: _z.string().default("You are a helpful assistant."),
  content: _z.string(),
  provider: _z.string().default("anthropic"),
  model: _z.string().optional(),
  description: _z.string().optional(),
  apiKey: _z.string().optional(),
});

export type UseAIRequest = _z.infer<typeof UseAIRequestSchema>;

export type ProviderResponse<T = unknown> = {
  input: UseAIRequest;
  output: T;
};

// Lazy loading provider factories to avoid circular dependencies
const getProviderFactory = (provider: string): ProviderFactory | null => {
  // Check custom providers first
  if (customProviders.has(provider)) {
    return customProviders.get(provider)!;
  }

  // Fall back to built-in providers
  switch (provider) {
    case "openai":
      return require("./openai").useOpenAi;
    case "anthropic":
      return require("./anthropic").useAnthropic;
    case "google":
      return require("./google").useGoogle;
    default:
      return null;
  }
};

const conversationResponseSchema = _z.object({
  message: _z.string(),
});

// Universal AI interface factory
export const useAI = async <T = unknown>(
  request: UseAIRequest,
  zodSchema: _z.ZodType = conversationResponseSchema,
) => {
  const validatedRequest = UseAIRequestSchema.parse(request);
  const { provider } = validatedRequest;

  const providerFactory = getProviderFactory(provider);
  if (!providerFactory) {
    throw new Error(
      `Provider ${provider} not supported. Available: openai, anthropic, google`,
    );
  }

  // Use the provider factory to get the response
  const providerResponse = await providerFactory(validatedRequest, zodSchema);

  return {
    input: providerResponse.input,

    // Convenience method for simple text responses
    chat(): Promise<string> {
      // If it's already a string, return as-is. If it's an object, stringify it.
      const output =
        typeof providerResponse.output === "string"
          ? providerResponse.output
          : JSON.stringify(providerResponse.output);
      return Promise.resolve(output);
    },

    // Method to get the raw parsed output (for structured outputs)
    parsed(): T {
      return providerResponse.output as T;
    },
  };
};

// Get available providers (built-in + custom)
export const getAvailableProviders = (): string[] => {
  const builtInProviders = config.providers;
  const customProviderNames = Array.from(customProviders.keys());
  return [...builtInProviders, ...customProviderNames];
};

/**
 * Register a custom AI provider
 * @param name - The provider name (must be unique)
 * @param factory - Factory function that implements the provider logic
 * @example
 * ```typescript
 * registerProvider('myai', async (request, zodSchema) => {
 *   const apiKey = getRequiredAPIKey('myai');
 *   // Your custom implementation
 *   return {
 *     input: request,
 *     output: parsedResponse
 *   };
 * });
 * ```
 */
export const registerProvider = (
  name: string,
  factory: ProviderFactory,
): void => {
  if (!name || typeof name !== "string") {
    throw new Error("Provider name must be a non-empty string");
  }
  if (typeof factory !== "function") {
    throw new Error("Provider factory must be a function");
  }
  if (config.providers.includes(name)) {
    throw new Error(
      `Cannot register custom provider "${name}": this name is reserved for a built-in provider`,
    );
  }
  customProviders.set(name, factory);
};

/**
 * Unregister a custom provider
 * @param name - The provider name to unregister
 */
export const unregisterProvider = (name: string): boolean => {
  return customProviders.delete(name);
};

/**
 * Check if a provider is registered (built-in or custom)
 * @param name - The provider name
 */
export const isProviderAvailable = (name: string): boolean => {
  return config.providers.includes(name) || customProviders.has(name);
};
