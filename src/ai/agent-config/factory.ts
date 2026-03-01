import { z as _z } from "zod";
import {
  createFrameworkRunner,
  type FrameworkConfig,
  type FrameworkRequest,
  type FrameworkRunner,
} from "../frameworks";
import { useAI, type UseAIRequest } from "../providers";
import { resolveSchemaOrThrow, resolveToolsOrThrow } from "./registry";
import { AgentConfigSchema, type AgentConfig } from "./schemas";

export interface AgentRunOverrides {
  provider?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  maxSteps?: number;
  system?: string;
}

export interface ConfiguredAgent {
  readonly config: AgentConfig;
  runText(input: string, overrides?: AgentRunOverrides): Promise<string>;
  runStructured<T>(
    input: string,
    overrides?: AgentRunOverrides,
    schemaOverride?: _z.ZodType<T>,
  ): Promise<T>;
  stream?(
    input: string,
    overrides?: AgentRunOverrides,
  ): Promise<AsyncIterable<string>>;
}

const ENV_TOKEN_REGEX = /^\$\{([A-Z0-9_]+)\}$|^\{\{([A-Z0-9_]+)\}\}$/i;

const resolveEnvTokens = (value: string): string => {
  const match = value.match(ENV_TOKEN_REGEX);
  if (!match) {
    return value;
  }

  // Handle both ${VAR} and {{VAR}} formats
  const envName = match[1] || match[2];
  const envValue = process.env[envName];
  if (!envValue) {
    throw new Error(
      `Environment variable "${envName}" is not set but is referenced in agent config.`,
    );
  }

  return envValue;
};

const resolveApiKeys = (
  apiKeys?: Record<string, string>,
): Record<string, string> => {
  if (!apiKeys) {
    return {};
  }

  return Object.entries(apiKeys).reduce(
    (acc, [provider, rawValue]) => {
      acc[provider] = resolveEnvTokens(rawValue);
      return acc;
    },
    {} as Record<string, string>,
  );
};

const resolveProviderForRequest = (
  config: AgentConfig,
  overrides?: AgentRunOverrides,
): string => {
  return (
    overrides?.provider ??
    config.defaults?.provider ??
    (config.runtime.kind === "framework"
      ? config.runtime.frameworkConfig?.defaultProvider || "openai"
      : "anthropic")
  );
};

const attachScopedApiKey = <T extends { provider: string }>(
  request: T,
  resolvedApiKeys: Record<string, string>,
): T & { apiKey?: string } => {
  const scopedApiKey = resolvedApiKeys[request.provider];
  if (!scopedApiKey) {
    return request;
  }
  return {
    ...request,
    apiKey: scopedApiKey,
  };
};

const toProviderRequest = (
  config: AgentConfig,
  input: string,
  overrides?: AgentRunOverrides,
): UseAIRequest => {
  const provider = resolveProviderForRequest(config, overrides);

  return {
    system:
      overrides?.system ??
      config.agent?.system ??
      "You are a helpful assistant.",
    content: input,
    provider,
    model: overrides?.model ?? config.defaults?.model,
    description: config.agent?.name,
  };
};

const toFrameworkRequest = (
  config: AgentConfig,
  input: string,
  overrides?: AgentRunOverrides,
): FrameworkRequest => {
  return {
    prompt: input,
    system:
      overrides?.system ??
      config.agent?.system ??
      "You are a helpful assistant.",
    provider:
      overrides?.provider ??
      config.defaults?.provider ??
      (config.runtime.kind === "framework"
        ? (config.runtime.frameworkConfig?.defaultProvider ?? "openai")
        : "openai"),
    model:
      overrides?.model ??
      config.defaults?.model ??
      (config.runtime.kind === "framework"
        ? config.runtime.frameworkConfig?.defaultModel
        : undefined),
    temperature: overrides?.temperature ?? config.defaults?.temperature,
    maxTokens: overrides?.maxTokens ?? config.defaults?.maxTokens,
    maxSteps: overrides?.maxSteps ?? config.defaults?.maxSteps,
    tools: resolveToolsOrThrow(config.io.toolRefs),
  };
};

const createStructuredSchemaResolver = (config: AgentConfig) => {
  return <T>(schemaOverride?: _z.ZodType<T>): _z.ZodType<T> => {
    if (schemaOverride) {
      return schemaOverride;
    }

    if (!config.io.schemaRef) {
      throw new Error(
        "No schema configured. Set io.schemaRef in your config or pass schemaOverride to runStructured().",
      );
    }

    return resolveSchemaOrThrow(config.io.schemaRef) as _z.ZodType<T>;
  };
};

const createFrameworkStream = (
  config: AgentConfig,
  runner: FrameworkRunner,
): ((
  input: string,
  overrides?: AgentRunOverrides,
) => Promise<AsyncIterable<string>>) => {
  return async (input: string, overrides?: AgentRunOverrides) => {
    if (!runner.streamText) {
      throw new Error(
        `Framework "${config.runtime.kind === "framework" ? config.runtime.framework : "unknown"}" does not support streaming.`,
      );
    }
    const request = toFrameworkRequest(config, input, overrides);
    return runner.streamText(request);
  };
};

export const createAgentFromConfig = (rawConfig: unknown): ConfiguredAgent => {
  const config = AgentConfigSchema.parse(rawConfig);

  const resolvedApiKeys = resolveApiKeys(config.apiKeys);

  const resolveStructuredSchema = createStructuredSchemaResolver(config);

  if (config.runtime.kind === "provider") {
    return {
      config,
      async runText(
        input: string,
        overrides?: AgentRunOverrides,
      ): Promise<string> {
        const request = attachScopedApiKey(
          toProviderRequest(config, input, overrides),
          resolvedApiKeys,
        );
        const response = await useAI(request);
        return response.chat();
      },
      async runStructured<T>(
        input: string,
        overrides?: AgentRunOverrides,
        schemaOverride?: _z.ZodType<T>,
      ): Promise<T> {
        const request = attachScopedApiKey(
          toProviderRequest(config, input, overrides),
          resolvedApiKeys,
        );
        const response = await useAI<T>(
          request,
          resolveStructuredSchema(schemaOverride),
        );
        return response.parsed();
      },
    };
  }

  const frameworkConfig: FrameworkConfig | undefined =
    config.runtime.frameworkConfig;

  const frameworkProviderName =
    config.defaults?.provider ?? frameworkConfig?.defaultProvider;

  const frameworkApiKey =
    frameworkConfig?.apiKey ||
    (frameworkProviderName
      ? resolvedApiKeys[frameworkProviderName]
      : undefined);

  const resolvedFrameworkConfig: FrameworkConfig | undefined =
    frameworkApiKey && frameworkConfig
      ? {
          ...frameworkConfig,
          apiKey: frameworkApiKey,
        }
      : frameworkApiKey
        ? {
            apiKey: frameworkApiKey,
          }
        : frameworkConfig;

  const runner = createFrameworkRunner(
    config.runtime.framework,
    resolvedFrameworkConfig,
  );

  return {
    config,
    async runText(
      input: string,
      overrides?: AgentRunOverrides,
    ): Promise<string> {
      const request = toFrameworkRequest(config, input, overrides);
      const response = await runner.generateText(request);
      if (typeof response.text === "string") {
        return response.text;
      }
      return JSON.stringify(response.structured ?? response.raw ?? null);
    },
    async runStructured<T>(
      input: string,
      overrides?: AgentRunOverrides,
      schemaOverride?: _z.ZodType<T>,
    ): Promise<T> {
      const request = toFrameworkRequest(config, input, overrides);
      return runner.generateStructured(
        request,
        resolveStructuredSchema(schemaOverride),
      );
    },
    stream: createFrameworkStream(config, runner),
  };
};
