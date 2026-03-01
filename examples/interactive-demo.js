const readline = require("readline");
require("dotenv").config();

const { z } = require("zod");
const {
  setFramework,
  getFramework,
  createContextManager,
} = require("../dist/index.js");

// Create readline interface for interactive input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Available frameworks
const frameworks = ["vercel-ai", "langchain", "llamaindex", "fixie", "native"];

// Simple schema for structured output examples
const WeatherSchema = z.object({
  temperature: z.number(),
  condition: z.string(),
  location: z.string(),
  humidity: z.number().optional(),
});

function prompt(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

function showHelp() {
  console.log(`
🤖 AI Structured Tooling - Interactive Example
===============================================

Available commands:
  help                    - Show this help message
  frameworks              - List available frameworks
  set <framework>         - Set active framework
  current                 - Show current framework
  text <message>          - Send text message
  structured <message>    - Send structured output request (weather)
  context start           - Start a new conversation
  context send <message>  - Send message in conversation context
  context show            - Show conversation history
  quit                    - Exit the example

Available frameworks: ${frameworks.join(", ")}
  `);
}

async function handleTextMessage(message) {
  try {
    console.log("📤 Sending message...");
    const framework = getFramework();
    const response = await framework.generateText({
      prompt: message,
      system: "You are a helpful assistant.",
      provider: "openai",
    });
    console.log("📥 Response:", response.text);
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

async function handleStructuredMessage(message) {
  try {
    console.log("📤 Sending structured request...");
    const framework = getFramework();
    const result = await framework.generateStructured(
      {
        prompt: `Provide weather information for: ${message}`,
        system:
          "You are a weather assistant. Respond with weather data in the requested JSON format.",
        provider: "openai",
      },
      WeatherSchema,
    );
    console.log("📥 Structured Response:", JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

async function main() {
  console.log("🚀 Welcome to AI Structured Tooling Interactive Example!");

  // Set initial framework
  try {
    setFramework("vercel-ai");
    console.log("✅ Framework set to: vercel-ai");
  } catch (error) {
    console.error("❌ Failed to set initial framework:", error.message);
    console.log("💡 Make sure you have required API keys in your .env file");
  }

  showHelp();

  // Context manager for conversation examples
  const contextManager = createContextManager();
  let currentConversationId = null;

  while (true) {
    const input = await prompt("\n> ");
    const trimmed = input.trim();

    if (!trimmed) continue;

    const [command, ...args] = trimmed.split(" ");
    const message = args.join(" ");

    switch (command.toLowerCase()) {
      case "help":
      case "h":
        showHelp();
        break;

      case "frameworks":
      case "fw":
        console.log("Available frameworks:", frameworks.join(", "));
        break;

      case "set":
        if (!message) {
          console.log("❌ Please specify a framework. Usage: set <framework>");
          break;
        }
        if (!frameworks.includes(message)) {
          console.log(
            "❌ Invalid framework. Available:",
            frameworks.join(", "),
          );
          break;
        }
        try {
          setFramework(message);
          console.log(`✅ Framework set to: ${message}`);
        } catch (error) {
          console.error("❌ Error setting framework:", error.message);
        }
        break;

      case "current":
      case "cur":
        try {
          const framework = getFramework();
          console.log(
            `Current framework: ${framework.constructor.name.replace("Adapter", "").toLowerCase()}`,
          );
        } catch (error) {
          console.error("❌ Error getting current framework:", error.message);
        }
        break;

      case "text":
      case "t":
        if (!message) {
          console.log("❌ Please provide a message. Usage: text <message>");
          break;
        }
        await handleTextMessage(message);
        break;

      case "structured":
      case "struct":
        if (!message) {
          console.log(
            "❌ Please provide a location. Usage: structured <location>",
          );
          break;
        }
        await handleStructuredMessage(message);
        break;

      case "context":
      case "ctx":
        if (!message) {
          console.log(
            "❌ Please provide a context command. Usage: context <start|send|show>",
          );
          break;
        }

        const contextCommand = message.toLowerCase();
        if (contextCommand === "start") {
          const conversation = contextManager.createConversation();
          currentConversationId = conversation.id;
          contextManager.addMessage(currentConversationId, {
            role: "system",
            content:
              "You are a helpful assistant that remembers our conversation.",
          });
          console.log(`✅ Started new conversation: ${currentConversationId}`);
        } else if (contextCommand === "send") {
          if (!currentConversationId) {
            console.log(
              '❌ No active conversation. Use "context start" first.',
            );
            break;
          }
          const userMessage = await prompt("Enter your message: ");
          try {
            console.log("📤 Sending message with context...");
            const response = contextManager.sendMessage(currentConversationId, {
              prompt: userMessage,
              provider: "openai",
            });
            console.log("📥 Response:", (await response).text);
          } catch (error) {
            console.error("❌ Error:", error.message);
          }
        } else if (contextCommand === "show") {
          if (!currentConversationId) {
            console.log(
              '❌ No active conversation. Use "context start" first.',
            );
            break;
          }
          const conversation = contextManager.getConversation(
            currentConversationId,
          );
          if (conversation) {
            console.log("\n📝 Conversation History:");
            conversation.messages.forEach((msg, i) => {
              const role = msg.role === "user" ? "👤" : "🤖";
              console.log(`${role} [${i}]: ${msg.content}`);
            });
          }
        } else {
          console.log("❌ Invalid context command. Use: start, send, or show");
        }
        break;

      case "quit":
      case "exit":
      case "q":
        console.log("👋 Goodbye!");
        rl.close();
        return;

      default:
        console.log('❌ Unknown command. Type "help" for available commands.');
        break;
    }
  }
}

// Handle cleanup on exit
rl.on("close", () => {
  console.log("\n👋 Thanks for using AI Structured Tooling!");
  process.exit(0);
});

// Start the interactive example
main().catch(console.error);
