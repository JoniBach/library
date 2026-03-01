/**
 * Framework-Agnostic Adapter — Example Usage
 *
 * This example shows how to switch between AI frameworks
 * (Vercel AI SDK, LangChain, LlamaIndex, Fixie, custom)
 * using the same unified API — just like switching providers.
 *
 * Install the framework you want to use:
 *   npm install ai @ai-sdk/openai          # for Vercel AI SDK
 *   npm install @langchain/core @langchain/openai  # for LangChain
 *   npm install llamaindex                  # for LlamaIndex
 *   npm install @fixieai/sdk                # for Fixie
 */

const { z } = require("zod");
const {
  // Framework switching
  setFramework,
  useFramework,
  useStructured,
  defineTool,
  getAvailableFrameworkNames,
  getActiveFrameworkName,

  // Custom adapter
  registerFramework,
  createCustomAdapter,
} = require("../dist");

// ─── 1. Define tools once — works with ANY framework ─────────────────────────

const weatherTool = defineTool({
  name: "getWeather",
  description: "Get the current weather for a location",
  parameters: z.object({
    city: z.string().describe("The city name"),
    unit: z.enum(["celsius", "fahrenheit"]).default("celsius"),
  }),
  execute: async ({ city, unit }) => {
    // Simulated weather API call
    return {
      city,
      temperature: unit === "celsius" ? 22 : 72,
      unit,
      condition: "sunny",
    };
  },
});

// ─── 2. Define a Zod schema for structured output ────────────────────────────

const RecipeSchema = z.object({
  name: z.string(),
  ingredients: z.array(
    z.object({
      item: z.string(),
      amount: z.string(),
    }),
  ),
  steps: z.array(z.string()),
  prepTimeMinutes: z.number(),
});

// ─── 3. Switch between frameworks with one line ──────────────────────────────

async function exampleVercelAI() {
  console.log("\n=== Vercel AI SDK ===");
  try {
    setFramework("vercel-ai", { defaultProvider: "openai" });
    console.log("Active framework:", getActiveFrameworkName());

    // Vercel AI SDK excels at multi-step tool use with maxSteps
    console.log("\n🔧 Multi-step tool execution (Vercel AI strength):");
    const response = await useFramework({
      prompt: "What's the weather in London and then in Tokyo?",
      tools: [weatherTool],
      maxSteps: 3, // Vercel AI SDK specific feature
    });
    console.log("Response:", response.text);
    console.log("Tool calls:", response.toolCalls?.length || 0);

    // Structured output with native schema validation
    console.log("\n📋 Structured output:");
    const recipe = await useStructured(
      { prompt: "Give me a recipe for chocolate cake with 3 ingredients" },
      RecipeSchema,
    );
    console.log("Recipe:", recipe.name, `(${recipe.prepTimeMinutes} min)`);
    console.log(
      "Ingredients:",
      recipe.ingredients.map((i) => i.item).join(", "),
    );
  } catch (err) {
    console.log(
      "❌ Vercel AI SDK not available. Install with: npm install ai @ai-sdk/openai",
    );
    console.log("   Error:", err.message);
  }
}

async function exampleLangChain() {
  console.log("\n=== LangChain ===");
  try {
    setFramework("langchain", { defaultProvider: "openai" });
    console.log("Active framework:", getActiveFrameworkName());

    // LangChain provides rich message history and tool binding
    console.log("\n🔗 Tool binding and message handling:");
    const response = await useFramework({
      system: "You are a helpful weather assistant.",
      prompt: "What's the weather in London? Be specific.",
      tools: [weatherTool],
      temperature: 0.1, // LangChain exposes more params
    });
    console.log("Response:", response.text);
    if (response.usage) {
      console.log("Usage:", response.usage);
    }

    // Structured output with LangChain's withStructuredOutput
    console.log("\n📊 Structured output:");
    const recipe = await useStructured(
      { prompt: "Give me a recipe for pancakes" },
      RecipeSchema,
    );
    console.log("Recipe:", recipe.name, `(${recipe.prepTimeMinutes} min)`);
    console.log("Steps:", recipe.steps.length);
  } catch (err) {
    console.log(
      "❌ LangChain not available. Install with: npm install @langchain/core @langchain/openai",
    );
    console.log("   Error:", err.message);
  }
}

async function exampleLlamaIndex() {
  console.log("\n=== LlamaIndex ===");
  try {
    setFramework("llamaindex");
    console.log("Active framework:", getActiveFrameworkName());

    // LlamaIndex is optimized for RAG and document processing
    console.log("\n📚 Simple text generation:");
    const response = await useFramework({
      system: "You are a creative assistant.",
      prompt: "Tell me a short joke about programming",
      temperature: 0.8,
    });
    console.log("Response:", response.text);

    // LlamaIndex structured output via JSON extraction
    console.log("\n🔍 JSON-based structured output:");
    const recipe = await useStructured(
      { prompt: "Give me a simple recipe for toast" },
      RecipeSchema,
    );
    console.log("Recipe:", recipe.name);
  } catch (err) {
    console.log(
      "❌ LlamaIndex not available. Install with: npm install llamaindex",
    );
    console.log("   Error:", err.message);
  }
}

async function exampleFixie() {
  console.log("\n=== Fixie AI SDK ===");
  try {
    setFramework("fixie", { defaultModel: "gpt-4o" });
    console.log("Active framework:", getActiveFrameworkName());

    // Fixie is designed for agent workflows and tool orchestration
    console.log("\n🤖 Agent-style tool usage:");
    const response = await useFramework({
      prompt: "Check the weather in Paris and tell me if I should go outside",
      tools: [weatherTool],
      maxTokens: 500,
    });
    console.log("Response:", response.text);
    if (response.toolCalls) {
      console.log(
        "Tool results:",
        response.toolCalls.map(
          (tc) => `${tc.toolName}: ${JSON.stringify(tc.result)}`,
        ),
      );
    }

    // Fixie structured output
    console.log("\n📋 Agent structured output:");
    const recipe = await useStructured(
      { prompt: "Create a recipe for coffee" },
      RecipeSchema,
    );
    console.log(
      "Recipe:",
      recipe.name,
      `- ${recipe.ingredients.length} ingredients`,
    );
  } catch (err) {
    console.log(
      "❌ Fixie AI SDK not available. Install with: npm install @fixieai/sdk",
    );
    console.log("   Error:", err.message);
  }
}

// ─── 4. Register a fully custom adapter ──────────────────────────────────────

async function exampleCustomAdapter() {
  console.log("\n=== Custom Adapter ===");

  // Register a custom adapter with user-supplied handler functions
  registerFramework(
    "my-custom-framework",
    createCustomAdapter(
      {
        generateText: async (request) => {
          // Your custom implementation here — call any API, local model, etc.
          console.log(`  [custom] received prompt: "${request.prompt}"`);
          return {
            text: `Custom response to: ${request.prompt}`,
          };
        },
        generateStructured: async (request, schema) => {
          // Return data that matches the Zod schema
          console.log(`  [custom] structured request: "${request.prompt}"`);
          return schema.parse({
            name: "Custom Recipe",
            ingredients: [{ item: "flour", amount: "2 cups" }],
            steps: ["Mix", "Bake"],
            prepTimeMinutes: 30,
          });
        },
      },
      "my-custom-framework",
    ),
  );

  setFramework("my-custom-framework");
  console.log("Active framework:", getActiveFrameworkName());

  const response = await useFramework({ prompt: "Hello from custom!" });
  console.log("Response:", response.text);

  const recipe = await useStructured(
    { prompt: "Give me a recipe" },
    RecipeSchema,
  );
  console.log("Recipe:", recipe.name);
}

// ─── 5. Show available frameworks ────────────────────────────────────────────

async function main() {
  console.log("🚀 Framework-Agnostic Adapter Demo");
  console.log("=====================================");
  console.log("Available frameworks:", getAvailableFrameworkNames());

  // Run all framework examples with graceful error handling
  await exampleCustomAdapter();
  await exampleVercelAI();
  await exampleLangChain();
  await exampleLlamaIndex();
  await exampleFixie();

  // ─── Framework Comparison ────────────────────────────────────────────────
  console.log("\n\n📊 Framework Comparison Summary");
  console.log("==============================");
  console.log(
    "✅ Vercel AI SDK   - Best for multi-step tool use, streaming, modern React integration",
  );
  console.log(
    "✅ LangChain       - Best for complex chains, memory, extensive tool ecosystem",
  );
  console.log(
    "✅ LlamaIndex      - Best for RAG, document processing, retrieval-augmented generation",
  );
  console.log(
    "✅ Fixie AI SDK    - Best for agent workflows, tool orchestration, production agents",
  );
  console.log(
    "✅ Custom Adapter  - Best for proprietary APIs, local models, custom logic",
  );
  console.log("⏳ Native Adapter - Coming soon: Built-in agentic framework");

  console.log("\n🔧 Usage:");
  console.log("  setFramework('vercel-ai')     // Switch frameworks");
  console.log("  useFramework({prompt, tools}) // Unified API");
  console.log("  defineTool({...})             // Framework-agnostic tools");

  console.log(
    "\n✨ Done! Each framework shows its unique strengths while using the same API.",
  );
}

main().catch(console.error);
