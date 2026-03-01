/**
 * Universal Context Manager Demo
 *
 * Shows how to maintain conversation context across ANY framework
 * using a single, unified API.
 *
 * The context manager automatically:
 * - Maintains message history
 * - Formats context for each framework
 * - Handles follow-up conversations
 * - Works with all frameworks (Vercel AI, LangChain, LlamaIndex, Fixie, Custom)
 */

const {
  // Framework switching
  setFramework,
  
  // Universal Context Manager
  createConversation,
  sendMessage,
  getConversation,
  setSystemMessage,
  startConversation,
  
  // Custom adapter (no external deps needed)
  registerFramework,
  createCustomAdapter,
} = require("../dist");

// ─── Register a simple custom adapter for demo (no API keys needed) ───────────────

registerFramework(
  "demo-adapter",
  createCustomAdapter({
    generateText: async (request) => {
      // Simulate context-aware responses
      const contextPrompt = request.system 
        ? `${request.system}\n\nUser: ${request.prompt}`
        : `User: ${request.prompt}`;
      
      console.log(`    [Demo] Processing: "${contextPrompt}"`);
      
      // Simple response logic
      if (request.prompt.toLowerCase().includes("weather")) {
        return {
          text: "Based on the context, I see you're asking about weather. It's sunny and 22°C!",
        };
      }
      
      if (request.prompt.toLowerCase().includes("follow")) {
        return {
          text: "I remember our previous conversation! Let me continue from where we left off.",
        };
      }
      
      return {
        text: `I understand you said: "${request.prompt}". This response considers our full conversation history.`,
      };
    },
  })
);

// ─── Demo 1: Basic Conversation with Context ───────────────────────────────────

async function basicConversationDemo() {
  console.log("\n🗣️  Basic Conversation Demo");
  console.log("============================");
  
  setFramework("demo-adapter");
  
  // Create a new conversation
  const conversationId = createConversation();
  console.log("Created conversation:", conversationId);
  
  // Set system context
  setSystemMessage(conversationId, "You are a helpful weather assistant. Always mention the temperature.");
  
  // First message
  console.log("\n📤 User: What's the weather like?");
  const response1 = await sendMessage(conversationId, "What's the weather like?");
  console.log("🤖 Assistant:", response1.text);
  
  // Follow-up message (context is automatically included)
  console.log("\n📤 User: How about tomorrow?");
  const response2 = await sendMessage(conversationId, "How about tomorrow?");
  console.log("🤖 Assistant:", response2.text);
  
  // Show conversation history
  const conversation = getConversation(conversationId);
  console.log(`\n📚 Total messages: ${conversation.messages.length}`);
  conversation.messages.forEach((msg, i) => {
    console.log(`  ${i + 1}. [${msg.role}] ${msg.content}`);
  });
}

// ─── Demo 2: Quick Start with startConversation ─────────────────────────────────

async function quickStartDemo() {
  console.log("\n⚡ Quick Start Demo");
  console.log("===================");
  
  // One-liner: create conversation + send first message
  const { conversationId, response } = await startConversation(
    "Tell me about AI frameworks",
    "You are an expert on AI frameworks. Be concise but informative."
  );
  
  console.log("🆔 Conversation ID:", conversationId);
  console.log("🤖 First response:", response.text);
  
  // Follow up
  const response2 = await sendMessage(conversationId, "Which one is best for beginners?");
  console.log("🤖 Follow-up:", response2.text);
}

// ─── Demo 3: Framework Switching with Preserved Context ─────────────────────────

async function frameworkSwitchingDemo() {
  console.log("\n🔄 Framework Switching Demo");
  console.log("============================");
  
  // Start with custom adapter
  setFramework("demo-adapter");
  const { conversationId } = await startConversation("I love programming");
  console.log("Started with demo-adapter");
  
  // Show the conversation exists
  const conversation = getConversation(conversationId);
  console.log("Messages:", conversation.messages.length);
  
  // In a real scenario, you could switch to Vercel AI, LangChain, etc.
  // and the same conversation ID would work with full context preserved
  console.log("💡 In production, you could switch to Vercel AI/LangChain and maintain the same context!");
  
  // Continue with the same framework for demo
  const response = await sendMessage(conversationId, "What's your favorite language?");
  console.log("🤖 Response:", response.text);
}

// ─── Demo 4: Multiple Conversations ─────────────────────────────────────────────

async function multipleConversationsDemo() {
  console.log("\n👥 Multiple Conversations Demo");
  console.log("================================");
  
  setFramework("demo-adapter");
  
  // Conversation 1 - Weather
  const weatherId = createConversation();
  setSystemMessage(weatherId, "You are a weather expert.");
  await sendMessage(weatherId, "Is it going to rain?");
  
  // Conversation 2 - Cooking
  const cookingId = createConversation();
  setSystemMessage(cookingId, "You are a cooking expert.");
  await sendMessage(cookingId, "How do I make pancakes?");
  
  // Show they're independent
  const weatherConv = getConversation(weatherId);
  const cookingConv = getConversation(cookingId);
  
  console.log("🌤️  Weather conversation:", weatherConv.messages.length, "messages");
  console.log("🥞 Cooking conversation:", cookingConv.messages.length, "messages");
  console.log("✅ Contexts are completely separate!");
}

// ─── Demo 5: Context Manager Features ───────────────────────────────────────────

async function contextManagerFeaturesDemo() {
  console.log("\n🛠️  Context Manager Features Demo");
  console.log("==================================");
  
  const { getContextManager } = require("../dist");
  const manager = getContextManager();
  
  setFramework("demo-adapter");
  
  // Create conversation with custom ID
  const customId = "my-special-conversation";
  const conversation = manager.createConversation(customId);
  console.log("Created conversation with custom ID:", conversation.id);
  
  // Add messages manually
  manager.addMessage(customId, {
    role: "user",
    content: "Hello!",
  });
  
  manager.addMessage(customId, {
    role: "assistant", 
    content: "Hi there!",
  });
  
  // Show formatted history
  const history = await manager.getFormattedHistory(customId);
  console.log("\n📜 Formatted history:");
  console.log(history);
  
  // List all conversations
  const allIds = manager.listConversations();
  console.log("\n📋 All conversations:", allIds);
  
  // Clear conversation
  const cleared = manager.clearConversation(customId);
  console.log("\n🧹 Cleared conversation. Messages now:", cleared.messages.length);
}

// ─── Main Demo Runner ───────────────────────────────────────────────────────────

async function main() {
  console.log("🚀 Universal Context Manager Demo");
  console.log("==================================");
  console.log("This demo shows how context works across ANY framework with a single API.");
  
  await basicConversationDemo();
  await quickStartDemo();
  await frameworkSwitchingDemo();
  await multipleConversationsDemo();
  await contextManagerFeaturesDemo();
  
  console.log("\n✨ Demo Complete!");
  console.log("\n📖 Key Takeaways:");
  console.log("  • Single API for context across all frameworks");
  console.log("  • Automatic message history management");
  console.log("  • Framework-agnostic conversation handling");
  console.log("  • Works with Vercel AI, LangChain, LlamaIndex, Fixie, and custom adapters");
  console.log("  • Easy: createConversation() → sendMessage() → getConversation()");
}

main().catch(console.error);
