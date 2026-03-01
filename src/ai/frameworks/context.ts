import { z as _z } from "zod";
import type { FrameworkRequest, FrameworkResponse } from "./schemas";
import { FrameworkRequestSchema } from "./schemas";
import { getFramework } from "./registry";

// ─── Universal Message Schema ─────────────────────────────────────────────────────

export const MessageSchema = _z.object({
  id: _z.string().optional(),
  role: _z.enum(["system", "user", "assistant", "tool"]),
  content: _z.string(),
  timestamp: _z.date().optional(),
  toolCalls: _z
    .array(
      _z.object({
        toolName: _z.string(),
        args: _z.unknown(),
        result: _z.unknown(),
      }),
    )
    .optional(),
});

export type Message = _z.infer<typeof MessageSchema>;

// ─── Universal Conversation Schema ───────────────────────────────────────────────

export const ConversationSchema = _z.object({
  id: _z.string(),
  messages: _z.array(MessageSchema),
  metadata: _z.record(_z.string(), _z.unknown()).optional(),
  createdAt: _z.date().optional(),
  updatedAt: _z.date().optional(),
});

export type Conversation = _z.infer<typeof ConversationSchema>;

// ─── Universal Context Manager ───────────────────────────────────────────────────

export interface ContextManager {
  /** Create a new conversation */
  createConversation(id?: string): Conversation;

  /** Get an existing conversation */
  getConversation(id: string): Conversation | null;

  /** Delete a conversation */
  deleteConversation(id: string): boolean;

  /** Add a message to a conversation */
  addMessage(
    conversationId: string,
    message: Omit<Message, "id" | "timestamp">,
  ): Conversation;

  /** Send a message and get AI response (updates conversation automatically) */
  sendMessage(
    conversationId: string,
    request: Omit<FrameworkRequest, "system" | "provider"> & {
      provider?: string;
    },
  ): Promise<FrameworkResponse>;

  /** Get conversation history formatted for the active framework */
  getFormattedHistory(conversationId: string): Promise<string>;

  /** Clear all messages in a conversation */
  clearConversation(id: string): Conversation;

  /** List all conversation IDs */
  listConversations(): string[];
}

// ─── In-Memory Context Manager Implementation ───────────────────────────────────

class InMemoryContextManager implements ContextManager {
  private conversations = new Map<string, Conversation>();

  createConversation(id?: string): Conversation {
    const conversationId = id || this.generateId();
    const conversation: Conversation = {
      id: conversationId,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.conversations.set(conversationId, conversation);
    return conversation;
  }

  getConversation(id: string): Conversation | null {
    return this.conversations.get(id) || null;
  }

  deleteConversation(id: string): boolean {
    return this.conversations.delete(id);
  }

  addMessage(
    conversationId: string,
    message: Omit<Message, "id" | "timestamp">,
  ): Conversation {
    const conversation = this.getConversation(conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    const fullMessage: Message = {
      ...message,
      id: this.generateId(),
      timestamp: new Date(),
    };

    conversation.messages.push(fullMessage);
    conversation.updatedAt = new Date();
    return conversation;
  }

  async sendMessage(
    conversationId: string,
    request: Omit<FrameworkRequest, "system" | "provider"> & {
      provider?: string;
    },
  ): Promise<FrameworkResponse> {
    const conversation = this.getConversation(conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    // Add user message
    this.addMessage(conversationId, {
      role: "user",
      content: request.prompt,
    });

    // Use the full conversation as the prompt so follow-up turns preserve context.
    const contextPrompt = this.formatMessages(
      conversation.messages.filter((m) => m.role !== "system"),
    );

    // Use the most recent system message if present.
    const systemMessage = [...conversation.messages]
      .reverse()
      .find((m) => m.role === "system");

    // Resolve framework at send time so runtime framework switching works.
    const frameworkAdapter = getFramework();
    const normalizedRequest = FrameworkRequestSchema.parse({
      ...request,
      prompt: contextPrompt,
      system: systemMessage?.content || "You are a helpful assistant.",
    });
    const response = await frameworkAdapter.generateText(normalizedRequest);

    // Add assistant response
    this.addMessage(conversationId, {
      role: "assistant",
      content: response.text || "",
      toolCalls: response.toolCalls,
    });

    return response;
  }

  async getFormattedHistory(conversationId: string): Promise<string> {
    const conversation = this.getConversation(conversationId);
    if (!conversation) return "";

    return this.formatMessages(conversation.messages);
  }

  private formatMessages(messages: Message[]): string {
    return messages
      .map((msg) => {
        switch (msg.role) {
          case "system":
            return `System: ${msg.content}`;
          case "user":
            return `User: ${msg.content}`;
          case "assistant":
            return `Assistant: ${msg.content}`;
          case "tool":
            return `Tool (${msg.toolCalls?.[0]?.toolName}): ${JSON.stringify(msg.toolCalls?.[0]?.result)}`;
          default:
            return `${msg.role}: ${msg.content}`;
        }
      })
      .join("\n\n");
  }

  clearConversation(id: string): Conversation {
    const conversation = this.getConversation(id);
    if (!conversation) {
      throw new Error(`Conversation ${id} not found`);
    }

    conversation.messages = [];
    conversation.updatedAt = new Date();
    return conversation;
  }

  listConversations(): string[] {
    return Array.from(this.conversations.keys());
  }

  private generateId(): string {
    return `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ─── Universal Context Manager Factory ───────────────────────────────────────────

let activeContextManager: ContextManager | null = null;

/**
 * Create an isolated in-memory context manager instance.
 * Useful when consumers want to avoid sharing global singleton state.
 */
export const createContextManager = (): ContextManager => {
  return new InMemoryContextManager();
};

/**
 * Get or create the active context manager
 */
export const getContextManager = (): ContextManager => {
  if (!activeContextManager) {
    activeContextManager = createContextManager();
  }
  return activeContextManager;
};

/**
 * Set a custom context manager implementation
 */
export const setContextManager = (manager: ContextManager): void => {
  activeContextManager = manager;
};

/**
 * Create a new conversation and return its ID
 */
export const createConversation = (id?: string): string => {
  const manager = getContextManager();
  const conversation = manager.createConversation(id);
  return conversation.id;
};

/**
 * Send a message in a conversation (handles context automatically)
 */
export const sendMessage = async (
  conversationId: string,
  prompt: string,
  options?: Partial<Omit<FrameworkRequest, "prompt" | "system">>,
): Promise<FrameworkResponse> => {
  const manager = getContextManager();
  return manager.sendMessage(conversationId, {
    prompt,
    ...options,
  });
};

/**
 * Get conversation history
 */
export const getConversation = (id: string): Conversation | null => {
  const manager = getContextManager();
  return manager.getConversation(id);
};

/**
 * Add a system message to set context
 */
export const setSystemMessage = (
  conversationId: string,
  content: string,
): void => {
  const manager = getContextManager();
  const conversation = manager.getConversation(conversationId);
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`);
  }

  // Remove existing system message if any
  conversation.messages = conversation.messages.filter(
    (m) => m.role !== "system",
  );

  // Add new system message
  manager.addMessage(conversationId, {
    role: "system",
    content,
  });
};

// ─── Convenience Hooks ─────────────────────────────────────────────────────────────

/**
 * Quick start: Create conversation and send first message
 */
export const startConversation = async (
  prompt: string,
  systemMessage?: string,
  options?: Partial<Omit<FrameworkRequest, "prompt" | "system">>,
): Promise<{ conversationId: string; response: FrameworkResponse }> => {
  const conversationId = createConversation();

  if (systemMessage) {
    setSystemMessage(conversationId, systemMessage);
  }

  const response = await sendMessage(conversationId, prompt, options);

  return { conversationId, response };
};
