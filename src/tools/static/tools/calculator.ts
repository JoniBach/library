import { z } from "zod";
import jsonLogic from "json-logic-js";

const request = {
  name: "Calculator",
  system: `You are a JSON Logic expression generator. Convert mathematical expressions into valid JSON Logic format.

MUST use these EXACT operators:
- Addition: {"+": [1, 1]} 
- Subtraction: {"-": [5, 3]}
- Multiplication: {"*": [2, 4]}
- Division: {"/": [10, 2]}

Examples:
"1+1" → {"+": [1, 1]}
"5-3" → {"-": [5, 3]}
"2*4" → {"*": [2, 4]}
"10/2" → {"/": [10, 2]}

CRITICAL: Use only the symbols +, -, *, / as operator keys. Never use words like 'add', 'subtract', etc.`,
  description:
    "Performing mathematical calculations using JSON Logic expressions",
};

// Define supported operators as Zod enum for validation
const operatorSchema = z.enum(["+", "-", "*", "/"]);

// Input schema - accepts any valid JSON Logic structure (OpenAI compatible)
const input = z
  .object({
    operator: operatorSchema,
    operands: z.array(z.number()),
  })
  .describe("JSON Logic expression - supports mathematical operators");

// Output schema - returns input and output
const output = z.object({
  result: z.number(),
});

export type Input = z.infer<typeof input>;
export type Output = z.infer<typeof output>;

async function fn(input: Input): Promise<Output> {
  // Convert the new schema format to JSON Logic format
  await Promise.resolve(); // Placeholder for future async operations
  const jsonLogicExpression: Record<string, number[]> = {
    [input.operator]: input.operands,
  };

  // Apply the JSON Logic expression
  const result = jsonLogic.apply(jsonLogicExpression, {});

  return output.parse({ result });
}

export const calculator = {
  input,
  output,
  fn,
  request,
};

export default calculator;
