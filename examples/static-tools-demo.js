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
  const prompt1 = "What is 15 multiplied by 4?";
  console.log("Prompt:", prompt1);
  try {
    const calcResult = await useTool("calculator", prompt1);
    console.log("Result:", calcResult.result);
  } catch (err) {
    console.error("❌ Calculator error:", err.message);
  }

  console.log("\n---\n");

  // ---- Calculator: Nested expression ----
  console.log("🧮 Calculator - nested:");
  const prompt2 = "What is (10 + 5) * 3 - 8?";
  console.log("Prompt:", prompt2);
  try {
    const nestedResult = await useTool("calculator", prompt2);
    console.log("Result:", nestedResult.result);
  } catch (err) {
    console.error("❌ Calculator nested error:", err.message);
  }

  console.log("\n---\n");

  // ---- Calculator: Modulo ----
  console.log("🧮 Calculator - modulo:");
  const prompt3 = "What is 27 modulo 4?";
  console.log("Prompt:", prompt3);
  try {
    const modResult = await useTool("calculator", prompt3);
    console.log("Result:", modResult.result);
  } catch (err) {
    console.error("❌ Calculator modulo error:", err.message);
  }

  console.log("\n---\n");

  // ---- Calculator: Min/Max ----
  console.log("🧮 Calculator - min/max:");
  const prompt4 = "What is the minimum of 12, 7, and 19?";
  console.log("Prompt:", prompt4);
  try {
    const minMaxResult = await useTool("calculator", prompt4);
    console.log("Result (min):", minMaxResult.result);
  } catch (err) {
    console.error("❌ Calculator min/max error:", err.message);
  }

  console.log("\n---\n");

  // ---- Calculator: Max ----
  console.log("🧮 Calculator - max:");
  const prompt5 = "What is the maximum of 5, 12, and 8?";
  console.log("Prompt:", prompt5);
  try {
    const maxResult = await useTool("calculator", prompt5);
    console.log("Result:", maxResult.result);
  } catch (err) {
    console.error("❌ Calculator max error:", err.message);
  }

  console.log("\n---\n");

  // ---- Calculator: Division ----
  console.log("🧮 Calculator - division:");
  const prompt6 = "What is 100 divided by 4?";
  console.log("Prompt:", prompt6);
  try {
    const divResult = await useTool("calculator", prompt6);
    console.log("Result:", divResult.result);
  } catch (err) {
    console.error("❌ Calculator division error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: now ----
  console.log("⏰ Time Tool - now:");
  const timePrompt1 = "What is the current time?";
  console.log("Prompt:", timePrompt1);
  try {
    const nowResult = await useTool("time", timePrompt1);
    console.log("Now ISO:", nowResult.result);
    console.log("Unix ms:", nowResult.unixMs);
  } catch (err) {
    console.error("❌ Time now error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: format ----
  console.log("📅 Time Tool - format:");
  const timePrompt2 =
    'Format the date "2024-12-31T23:59:59Z" as "EEEE, MMMM do, yyyy h:mm a"';
  console.log("Prompt:", timePrompt2);
  try {
    const formatResult = await useTool("time", timePrompt2);
    console.log("Formatted:", formatResult.result);
  } catch (err) {
    console.error("❌ Time format error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: add ----
  console.log("➕ Time Tool - add:");
  const timePrompt3 = 'Add 3 days and 5 hours to "2024-01-01T00:00:00Z"';
  console.log("Prompt:", timePrompt3);
  try {
    const addResult = await useTool("time", timePrompt3);
    console.log("New ISO:", addResult.result);
    console.log("Unix ms:", addResult.unixMs);
  } catch (err) {
    console.error("❌ Time add error:", err.message);
  }

  console.log("\n---\n");

  // ---- Time Tool: difference ----
  console.log("📏 Time Tool - difference:");
  const timePrompt4 =
    'How many days are between "2024-01-01" and "2024-01-31"? Use absolute value.';
  console.log("Prompt:", timePrompt4);
  try {
    const diffResult = await useTool("time", timePrompt4);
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
