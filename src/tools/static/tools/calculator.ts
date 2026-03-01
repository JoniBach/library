import { z } from "zod";
import jsonLogic from "json-logic-js";

const request = {
  name: "Calculator",
  system: `You are a JSON Logic arithmetic expression generator.

Return structured input that can represent nested arithmetic, optional variable references, and calculation data.`,
  description:
    "Performing mathematical calculations using JSON Logic expressions",
};

const arithmeticOperatorSchema = z.enum([
  "+",
  "-",
  "*",
  "/",
  "%",
  "min",
  "max",
]);

export type ArithmeticExpression = {
  operator: z.infer<typeof arithmeticOperatorSchema>;
  operands: Array<number | { var: string } | ArithmeticExpression>;
};

const variableReferenceSchema = z.object({
  var: z.string().min(1),
});

const arithmeticExpressionSchema: z.ZodType<ArithmeticExpression> = z.lazy(() =>
  z.object({
    operator: arithmeticOperatorSchema,
    operands: z
      .array(
        z.union([
          z.number(),
          variableReferenceSchema,
          arithmeticExpressionSchema,
        ]),
      )
      .min(1),
  }),
);

const input = z
  .object({
    expression: arithmeticExpressionSchema.nullable(),
    operator: arithmeticOperatorSchema.nullable(),
    operands: z.array(z.number()).nullable(),
    data: z.object({}).catchall(z.unknown()).nullable(),
  })
  .superRefine((value, ctx) => {
    const hasExpression = Boolean(value.expression);
    const hasLegacyShape = Boolean(value.operator && value.operands);

    if (!hasExpression && !hasLegacyShape) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Provide either "expression" (preferred) or both legacy "operator" + "operands".',
      });
    }
  })
  .describe(
    "Calculator input with preferred nested expression format and optional legacy operator/operands format",
  );

const output = z.object({
  result: z.number(),
  expression: z.record(z.string(), z.unknown()),
  input: z.any(),
  data: z.record(z.string(), z.unknown()).nullable(),
});

export type Input = z.infer<typeof input>;
export type Output = z.infer<typeof output>;

const toJsonLogicOperand = (
  operand: number | { var: string } | ArithmeticExpression,
): number | { var: string } | Record<string, unknown> => {
  if (typeof operand === "number") {
    return operand;
  }

  if ("var" in operand) {
    return operand;
  }

  return toJsonLogicExpression(operand);
};

const toJsonLogicExpression = (
  expression: ArithmeticExpression,
): Record<string, unknown> => {
  return {
    [expression.operator]: expression.operands.map(toJsonLogicOperand),
  };
};

async function fn(input: Input): Promise<Output> {
  await Promise.resolve();

  const normalizedExpression: ArithmeticExpression = input.expression ?? {
    operator: input.operator!,
    operands: input.operands!,
  };

  const jsonLogicExpression = toJsonLogicExpression(normalizedExpression);
  const result = jsonLogic.apply(jsonLogicExpression, input.data ?? {});

  if (typeof result !== "number" || Number.isNaN(result)) {
    throw new Error(
      `Calculator expression must resolve to a number. Got: ${JSON.stringify(result)}`,
    );
  }

  return output.parse({
    result,
    expression: jsonLogicExpression,
    input,
    data: input.data ?? {},
  });
}

export const calculator = {
  input,
  output,
  fn,
  request,
};

export default calculator;
