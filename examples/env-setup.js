const dotenv = require("dotenv");
const { z } = require("zod");
const {
  registerAPIKeys,
  useAI,
  getRegisteredProviders,
  hasAPIKey,
} = require("../dist/ai/providers/index.js");

// Load environment variables from .env file
dotenv.config();

// Define a structured output schema for our example
const WeatherResponseSchema = z.object({
  location: z.string(),
  temperature: z.number(),
  condition: z.string(),
  humidity: z.number(),
  windSpeed: z.number(),
});

// Register API keys from environment variables
console.log("🔑 Registering API keys...");
registerAPIKeys({
  anthropic: process.env.ANTHROPIC_API_KEY,
  google: process.env.GEMINI_API_KEY,
  openai: process.env.OPENAI_API_KEY,
});

// Check which providers are available
const registeredProviders = getRegisteredProviders();
console.log("✅ Registered providers:", registeredProviders);

// Example 1: Simple text response
async function simpleChatExample() {
  console.log("\n📝 Simple Chat Example:");

  try {
    const response = await useAI({
      system: "You are a helpful assistant.",
      content: "What is the capital of France? Give a brief answer.",
      provider: "anthropic",
    });

    const answer = await response.chat();
    console.log("Answer:", answer);
  } catch (error) {
    console.error(
      "❌ Error:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

// Example 2: Structured output with weather data
async function structuredWeatherExample() {
  console.log("\n🌤️  Structured Weather Example:");

  try {
    const response = await useAI(
      {
        system: "You are a helpful weather assistant.",
        content:
          "What is the current weather in New York City? Provide realistic data.",
        provider: "openai",
      },
      WeatherResponseSchema,
    );

    const weatherData = response.parsed();
    console.log("Weather Data:", weatherData);

    // Type-safe access to structured data
    console.log(`Temperature: ${weatherData.temperature}°F`);
    console.log(`Condition: ${weatherData.condition}`);
  } catch (error) {
    console.error(
      "❌ Error:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

// Example 3: Try different providers
async function multiProviderExample() {
  console.log("\n🔄 Multi-Provider Example:");

  const prompt = "Generate a random joke about programming.";

  for (const provider of ["anthropic", "openai", "google"]) {
    if (hasAPIKey(provider)) {
      try {
        console.log(`\nTrying ${provider}:`);
        const response = await useAI({
          system: "You are a funny comedian.",
          content: prompt,
          provider,
        });

        const joke = await response.chat();
        // Try to parse as JSON if it looks like JSON, otherwise use as-is
        let parsedJoke;
        try {
          parsedJoke = JSON.parse(joke);
          console.log(`🎭 ${provider}:`, parsedJoke.message || parsedJoke);
        } catch {
          console.log(`🎭 ${provider}:`, joke);
        }
      } catch (error) {
        console.error(
          `❌ ${provider} failed:`,
          error instanceof Error ? error.message : String(error),
        );
      }
    } else {
      console.log(`⚠️  ${provider}: No API key registered`);
    }
  }
}

// Example 4: Complex structured output
const CodeAnalysisSchema = z.object({
  language: z.string(),
  complexity: z.enum(["low", "medium", "high"]),
  issues: z.array(
    z.object({
      type: z.string(),
      severity: z.enum(["error", "warning", "info"]),
      description: z.string(),
      line: z.number().optional(),
    }),
  ),
  suggestions: z.array(z.string()),
});

async function codeAnalysisExample() {
  console.log("\n🔍 Code Analysis Example:");

  const code = `
function calculateSum(a, b) {
  return a + b
}
`;

  try {
    const response = await useAI({
      system:
        "You are a code analysis expert. Provide analysis in JSON format with language, complexity, issues array, and suggestions array.",
      content: `Analyze this code and provide feedback:\n\`\`\`javascript\n${code}\n\`\`\``,
      provider: "anthropic",
    });

    const analysisText = await response.chat();
    console.log("Code Analysis Response:", analysisText);

    // Try to parse as JSON if it's structured
    try {
      const analysis = JSON.parse(analysisText);
      console.log("Language:", analysis.language);
      console.log("Complexity:", analysis.complexity);
      console.log(
        "Issues found:",
        analysis.issues ? analysis.issues.length : 0,
      );

      if (analysis.issues && analysis.issues.length > 0) {
        console.log("Issues:");
        analysis.issues.forEach((issue, index) => {
          console.log(
            `  ${index + 1}. [${issue.severity.toUpperCase()}] ${issue.type}: ${issue.description}`,
          );
        });
      }

      if (analysis.suggestions && analysis.suggestions.length > 0) {
        console.log("Suggestions:");
        analysis.suggestions.forEach((suggestion, index) => {
          console.log(`  ${index + 1}. ${suggestion}`);
        });
      }
    } catch {
      console.log("Response as text:", analysisText);
    }
  } catch (error) {
    console.error(
      "❌ Error:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

// Run all examples
async function runExamples() {
  console.log("🚀 AI Structured Tooling Examples\n");

  await simpleChatExample();
  await structuredWeatherExample();
  await multiProviderExample();
  await codeAnalysisExample();

  console.log("\n✨ Examples completed!");
}

// Check if we have any API keys before running
if (registeredProviders.length === 0) {
  console.error("❌ No API keys found! Please add them to your .env file:");
  console.error("   ANTHROPIC_API_KEY=your_key_here");
  console.error("   OPENAI_API_KEY=your_key_here");
  console.error("   GEMINI_API_KEY=your_key_here");
  process.exit(1);
}

// Run the examples
runExamples().catch(console.error);
