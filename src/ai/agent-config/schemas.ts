import { z as _z } from "zod";

const RuntimeKindSchema = _z.enum(["provider", "framework"]);
const IOModeSchema = _z.enum(["simple", "structured"]);

const AgentInfoSchema = _z
  .object({
    name: _z.string().optional(),
    system: _z.string().optional(),
  })
  .optional();

const DefaultsSchema = _z
  .object({
    provider: _z.string().optional(),
    model: _z.string().optional(),
    temperature: _z.number().min(0).max(2).optional(),
    maxTokens: _z.number().int().positive().optional(),
    maxSteps: _z.number().int().positive().optional(),
  })
  .optional();

const ProviderRuntimeSchema = _z.object({
  kind: _z.literal("provider"),
});

const FrameworkRuntimeSchema = _z.object({
  kind: _z.literal("framework"),
  framework: _z.string().trim().min(1),
  frameworkConfig: _z
    .object({
      apiKey: _z.string().optional(),
      baseUrl: _z.string().optional(),
      defaultModel: _z.string().optional(),
      defaultProvider: _z.string().optional(),
      options: _z.record(_z.string(), _z.unknown()).optional(),
    })
    .optional(),
});

const IOSchema = _z.object({
  mode: IOModeSchema.default("simple"),
  schemaRef: _z.string().optional(),
  toolRefs: _z.array(_z.string().trim().min(1)).optional(),
});

export const AgentConfigSchema = _z
  .object({
    version: _z.number().int().positive().default(1),
    agent: AgentInfoSchema,
    runtime: _z.discriminatedUnion("kind", [
      ProviderRuntimeSchema,
      FrameworkRuntimeSchema,
    ]),
    io: IOSchema.default({ mode: "simple" }),
    defaults: DefaultsSchema,
    apiKeys: _z.record(_z.string(), _z.string()).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.io.mode === "structured" && !val.io.schemaRef) {
      ctx.addIssue({
        code: _z.ZodIssueCode.custom,
        path: ["io", "schemaRef"],
        message:
          'io.schemaRef is required when io.mode is "structured" so the output schema can be resolved.',
      });
    }

    if (val.runtime.kind === "provider" && !val.defaults?.provider) {
      ctx.addIssue({
        code: _z.ZodIssueCode.custom,
        path: ["defaults", "provider"],
        message:
          'defaults.provider is required when runtime.kind is "provider".',
      });
    }
  });

export type AgentConfig = _z.infer<typeof AgentConfigSchema>;
export type RuntimeKind = _z.infer<typeof RuntimeKindSchema>;
export type IOMode = _z.infer<typeof IOModeSchema>;
