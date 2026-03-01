import { z as _z } from "zod";
import type { ToolDefinition } from "../frameworks";

const schemaRegistry = new Map<string, _z.ZodType<unknown>>();
const toolRegistry = new Map<string, ToolDefinition>();

export const registerAgentSchema = <T>(
  name: string,
  schema: _z.ZodType<T>,
  options?: { overwrite?: boolean },
): void => {
  if (!name || typeof name !== "string") {
    throw new Error("Schema name must be a non-empty string");
  }
  if (!(schema instanceof _z.ZodType)) {
    throw new Error("Schema must be a valid Zod schema");
  }

  if (schemaRegistry.has(name) && !options?.overwrite) {
    throw new Error(
      `Schema ref "${name}" is already registered. Use registerAgentSchema("${name}", schema, { overwrite: true }) to replace it.`,
    );
  }

  schemaRegistry.set(name, schema as _z.ZodType<unknown>);
};

export const unregisterAgentSchema = (name: string): boolean => {
  return schemaRegistry.delete(name);
};

export const getAgentSchema = (
  name: string,
): _z.ZodType<unknown> | undefined => {
  return schemaRegistry.get(name);
};

export const registerAgentTool = (
  name: string,
  tool: ToolDefinition,
  options?: { overwrite?: boolean },
): void => {
  if (!name || typeof name !== "string") {
    throw new Error("Tool name must be a non-empty string");
  }

  if (toolRegistry.has(name) && !options?.overwrite) {
    throw new Error(
      `Tool ref "${name}" is already registered. Use registerAgentTool("${name}", tool, { overwrite: true }) to replace it.`,
    );
  }

  toolRegistry.set(name, tool);
};

export const unregisterAgentTool = (name: string): boolean => {
  return toolRegistry.delete(name);
};

export const getAgentTool = (name: string): ToolDefinition | undefined => {
  return toolRegistry.get(name);
};

export const resolveSchemaOrThrow = (name: string): _z.ZodType<unknown> => {
  const schema = getAgentSchema(name);
  if (!schema) {
    throw new Error(
      `Schema ref "${name}" is not registered. Register it with registerAgentSchema("${name}", schema).`,
    );
  }
  return schema;
};

export const resolveToolsOrThrow = (toolRefs?: string[]): ToolDefinition[] => {
  if (!toolRefs || toolRefs.length === 0) {
    return [];
  }

  return toolRefs.map((toolRef) => {
    const tool = getAgentTool(toolRef);
    if (!tool) {
      throw new Error(
        `Tool ref "${toolRef}" is not registered. Register it with registerAgentTool("${toolRef}", toolDefinition).`,
      );
    }
    return tool;
  });
};
