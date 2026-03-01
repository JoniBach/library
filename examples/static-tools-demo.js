const dotenv = require("dotenv");
const { setFramework } = require("../dist/ai/frameworks");
const { useTool } = require("../dist/tools/static/utils");

// Load environment variables
dotenv.config();

// Set up framework (you can change this to "anthropic", "google", etc.)
setFramework("vercel-ai", { defaultProvider: "openai" });

async function demoStaticTools() {
  console.log("🚀 Static Tools Demo\n");

  // ---- Calculator Demo ----
  console.log("🧮 Calculator:");
  try {
    const calcResult = await useTool(
      "calculator",
      "What is 15 multiplied by 4?",
    );
    console.log("Result:", calcResult.result);
  } catch (err) {
    console.error("❌ Calculator error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: now ----
  console.log("⏰ Time Tool - now:");
  try {
    const nowResult = await useTool("time", "What is the current time?");
    console.log("Now ISO:", nowResult.result);
    console.log("Unix ms:", nowResult.unixMs);
  } catch (err) {
    console.error("❌ Time now error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: format ----
  console.log("📅 Time Tool - format:");
  try {
    const formatResult = await useTool(
      "time",
      'Format the date "2024-12-31T23:59:59Z" as "EEEE, MMMM do, yyyy h:mm a"',
    );
    console.log("Formatted:", formatResult.result);
  } catch (err) {
    console.error("❌ Time format error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: add ----
  console.log("➕ Time Tool - add:");
  try {
    const addResult = await useTool(
      "time",
      'Add 3 days and 5 hours to "2024-01-01T00:00:00Z"',
    );
    console.log("New ISO:", addResult.result);
    console.log("Unix ms:", addResult.unixMs);
  } catch (err) {
    console.error("❌ Time add error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: difference ----
  console.log("📏 Time Tool - difference:");
  try {
    const diffResult = await useTool(
      "time",
      'How many days are between "2024-01-01" and "2024-01-31"? Use absolute value.',
    );
    console.log("Difference (days):", diffResult.result);
  } catch (err) {
    console.error("❌ Time difference error:", err.message);
  }

  console.log("\n✨ Demo complete!");
}

// Run demo
demoStaticTools().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
