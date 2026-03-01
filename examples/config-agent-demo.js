require("dotenv").config();
const { z } = require("zod");
const {
  createAgentFromConfig,
  registerAgentSchema,
  registerAgentTool,
} = require("../dist/index.js");
const { readFileSync } = require("fs");

// Example schemas for structured outputs
const TicketSummarySchema = z.object({
  title: z.string(),
  priority: z.enum(["low", "medium", "high"]),
  description: z.string(),
  tags: z.array(z.string()),
});

const SearchResultSchema = z.object({
  query: z.string(),
  results: z.array(
    z.object({
      title: z.string(),
      snippet: z.string(),
      url: z.string(),
    }),
  ),
  summary: z.string(),
});

// Register schemas by name so configs can reference them
registerAgentSchema("ticketSummary", TicketSummarySchema);
registerAgentSchema("searchResult", SearchResultSchema);

// Register example tools by name
registerAgentTool("searchDocs", {
  name: "searchDocs",
  description: "Search documentation for a query",
  parameters: z.object({
    query: z.string(),
  }),
  execute: async ({ query }) => {
    return [
      {
        title: "Getting Started",
        snippet: "This guide covers installation and basic usage.",
        url: "https://docs.example.com/getting-started",
      },
      {
        title: "API Reference",
        snippet: "Complete API reference for all methods.",
        url: "https://docs.example.com/api",
      },
    ];
  },
});

registerAgentTool("summarizeText", {
  name: "summarizeText",
  description: "Summarize a given text",
  parameters: z.object({
    text: z.string(),
  }),
  execute: async ({ text }) => {
    return `Summary: ${text.slice(0, 100)}...`;
  },
});

// Helper to load and parse a JSON config file
function loadConfig(path) {
  const raw = readFileSync(path, "utf-8");
  return JSON.parse(raw);
}

async function main() {
  console.log("=== Config-driven agent examples ===\n");

  // 1) Provider mode with structured output
  console.log("1) Provider mode (OpenAI) with structured ticket summary:");
  try {
    const providerConfig = loadConfig(
      "./examples/config-example-provider.json",
    );
    const providerAgent = createAgentFromConfig(providerConfig);
    const ticket = await providerAgent.runStructured(
      "My app crashes when I open the settings page. Error: Cannot read property 'config' of undefined. This is urgent for our production deployment.",
    );
    console.log("Result:", ticket);
  } catch (e) {
    console.error("Provider mode error:", e.message);
  }

  console.log("\n---\n");

  // 2) Framework mode (LangChain) with simple text output
  console.log("2) Framework mode (LangChain) with simple text output:");
  try {
    const frameworkConfig = loadConfig(
      "./examples/config-example-framework.json",
    );
    const frameworkAgent = createAgentFromConfig(frameworkConfig);
    const reply = await frameworkAgent.runText("How do I reset my password?");
    console.log("Reply:", reply);
  } catch (e) {
    console.error("Framework mode error:", e.message);
  }

  console.log("\n---\n");

  // 3) Framework mode (Vercel AI) with tools and structured output
  console.log("3) Framework mode (Vercel AI) with tools + structured output:");
  try {
    const toolsConfig = loadConfig("./examples/config-example-tools.json");
    const toolsAgent = createAgentFromConfig(toolsConfig);
    const searchResult = await toolsAgent.runStructured(
      "Search for information about authentication and summarize the findings.",
    );
    console.log("Search result:", searchResult);
  } catch (e) {
    console.error("Tools mode error:", e.message);
  }

  console.log("\n=== Done ===");
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
