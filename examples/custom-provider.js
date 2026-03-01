const { z } = require("zod");
const {
  registerProvider,
  registerAPIKey,
  getRequiredAPIKey,
  useAI,
  isProviderAvailable,
} = require("../dist/ai/providers/index.js");

const ResponseSchema = z.object({
  message: z.string(),
});

const myCustomProvider = async (request, zodSchema) => {
  const apiKey = getRequiredAPIKey("mycustom");

  console.log(`Using custom provider with API key: ${apiKey.substring(0, 10)}...`);
  console.log(`Request: ${request.content}`);

  const mockResponse = {
    message: `Custom AI response to: "${request.content}"`,
  };

  const parsed = zodSchema.parse(mockResponse);

  return {
    input: request,
    output: parsed,
  };
};

async function demonstrateCustomProvider() {
  console.log("🔧 Custom Provider Example\n");

  console.log("1. Registering custom provider 'mycustom'...");
  registerProvider("mycustom", myCustomProvider);
  registerAPIKey("mycustom", "custom-api-key-12345");

  console.log("2. Checking if provider is available...");
  console.log(`   Is 'mycustom' available? ${isProviderAvailable("mycustom")}`);

  console.log("\n3. Using custom provider...");
  const response = await useAI(
    {
      system: "You are a helpful assistant.",
      content: "Hello from custom provider!",
      provider: "mycustom",
    },
    ResponseSchema
  );

  const result = response.parsed();
  console.log("   Response:", result.message);

  console.log("\n✅ Custom provider demonstration complete!");
}

demonstrateCustomProvider().catch(console.error);
