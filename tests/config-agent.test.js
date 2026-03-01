const assert = require("assert");
const { z } = require("zod");
const {
  createAgentFromConfig,
  registerAgentSchema,
  unregisterAgentSchema,
  registerAgentTool,
  unregisterAgentTool,
  registerProvider,
  unregisterProvider,
  getAPIKey,
  registerFramework,
  unregisterFramework,
} = require("../dist/index.js");

const run = async () => {
  // 1) Validation: structured mode requires schemaRef
  assert.throws(() => {
    createAgentFromConfig({
      runtime: { kind: "provider" },
      io: { mode: "structured" },
      defaults: { provider: "openai" },
    });
  }, /io\.schemaRef is required/);

  // 2) Provider mode should use request-scoped apiKey without mutating global registry
  const providerName = `mock-provider-${Date.now()}`;
  let seenProviderRequest;

  registerProvider(providerName, async (request) => {
    seenProviderRequest = request;
    return {
      input: request,
      output: { message: "mock reply" },
    };
  });

  const providerAgent = createAgentFromConfig({
    version: 1,
    runtime: { kind: "provider" },
    io: { mode: "simple" },
    defaults: { provider: providerName },
    apiKeys: {
      [providerName]: "mock-scoped-api-key",
    },
  });

  const providerReply = await providerAgent.runText("hello");
  assert.ok(providerReply.includes("mock reply"));
  assert.strictEqual(seenProviderRequest.apiKey, "mock-scoped-api-key");
  assert.strictEqual(getAPIKey(providerName), undefined);

  unregisterProvider(providerName);

  // 3) Framework mode should receive frameworkConfig.apiKey derived from config apiKeys
  const frameworkName = `mock-framework-${Date.now()}`;
  let seenFrameworkConfig;

  registerFramework(frameworkName, (frameworkConfig) => {
    seenFrameworkConfig = frameworkConfig;

    return {
      name: frameworkName,
      async generateText(request) {
        return { text: `ok:${request.prompt}` };
      },
      async generateStructured(_request, schema) {
        return schema.parse({ value: "structured-ok" });
      },
      async streamText() {
        async function* textStream() {
          yield "ok";
        }
        return textStream();
      },
      toNativeTool(tool) {
        return tool;
      },
      toNativeSchema(schema) {
        return schema;
      },
    };
  });

  const frameworkAgent = createAgentFromConfig({
    version: 1,
    runtime: {
      kind: "framework",
      framework: frameworkName,
      frameworkConfig: {
        defaultProvider: "openai",
      },
    },
    io: { mode: "simple" },
    defaults: {
      provider: "openai",
    },
    apiKeys: {
      openai: "framework-scoped-openai-key",
    },
  });

  const frameworkReply = await frameworkAgent.runText("ping");
  assert.strictEqual(frameworkReply, "ok:ping");
  assert.strictEqual(
    seenFrameworkConfig.apiKey,
    "framework-scoped-openai-key",
  );

  unregisterFramework(frameworkName);

  // 4) Registry safety: duplicate names must be explicit overwrite
  const duplicateSchema = z.object({ value: z.string() });
  registerAgentSchema("duplicateSchema", duplicateSchema);
  assert.throws(() => {
    registerAgentSchema("duplicateSchema", duplicateSchema);
  }, /already registered/);
  unregisterAgentSchema("duplicateSchema");

  const duplicateTool = {
    name: "duplicateTool",
    description: "duplicate tool",
    parameters: z.object({ text: z.string() }),
    execute: async () => "ok",
  };
  registerAgentTool("duplicateTool", duplicateTool);
  assert.throws(() => {
    registerAgentTool("duplicateTool", duplicateTool);
  }, /already registered/);
  unregisterAgentTool("duplicateTool");

  console.log("config-agent tests passed");
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
