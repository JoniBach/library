import {
  add,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInMonths,
  differenceInSeconds,
  differenceInWeeks,
  differenceInYears,
  format,
  isValid,
  parseISO,
  sub,
} from "date-fns";
import { z } from "zod";

const request = {
  name: "Time",
  system: `You are a time and date utility. Use this tool for current time, formatting, date math, and date differences.

Rules:
- All input dates must be ISO-8601 strings.
- Use operation-specific fields only.
- For add/subtract, duration fields are integers.
- For difference, return a numeric difference in the requested unit.`,
  description:
    "Perform date/time operations like now, format, add/subtract durations, and compute differences",
};

const durationSchema = z
  .object({
    years: z.number().int().nullable(),
    months: z.number().int().nullable(),
    weeks: z.number().int().nullable(),
    days: z.number().int().nullable(),
    hours: z.number().int().nullable(),
    minutes: z.number().int().nullable(),
    seconds: z.number().int().nullable(),
  })
  .refine(
    (duration) =>
      Object.values(duration).some((value) => value !== null && value !== 0),
    {
      message: "Duration must contain at least one non-zero field",
    },
  );

const differenceUnitSchema = z.enum([
  "years",
  "months",
  "weeks",
  "days",
  "hours",
  "minutes",
  "seconds",
]);

const operationSchema = z.enum([
  "now",
  "format",
  "add",
  "subtract",
  "difference",
]);

const input = z
  .object({
    operation: operationSchema,
    date: z.string().nullable(),
    formatString: z.string().nullable(),
    duration: durationSchema.nullable(),
    leftDate: z.string().nullable(),
    rightDate: z.string().nullable(),
    unit: differenceUnitSchema.nullable(),
    absolute: z.boolean().nullable(),
  })
  .superRefine((value, ctx) => {
    const requireField = (condition: boolean, field: keyof typeof value) => {
      if (!condition) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `"${field}" is required for operation "${value.operation}"`,
        });
      }
    };

    switch (value.operation) {
      case "now":
        return;

      case "format":
        requireField(Boolean(value.date), "date");
        requireField(Boolean(value.formatString), "formatString");
        return;

      case "add":
      case "subtract":
        requireField(Boolean(value.date), "date");
        requireField(Boolean(value.duration), "duration");
        return;

      case "difference":
        requireField(Boolean(value.leftDate), "leftDate");
        requireField(Boolean(value.rightDate), "rightDate");
        requireField(Boolean(value.unit), "unit");
        return;
    }
  })
  .describe(
    "Time tool input for now, format, add/subtract, and difference operations",
  );

const output = z.object({
  operation: z.string(),
  result: z.string(),
  iso: z.string().optional(),
  unixMs: z.number().optional(),
  inputDate: z.string().optional(),
  formatString: z.string().optional(),
  unit: z.string().optional(),
  absolute: z.boolean().optional(),
  leftDate: z.string().optional(),
  rightDate: z.string().optional(),
});

export type Input = z.infer<typeof input>;
export type Output = z.infer<typeof output>;

const parseDateOrThrow = (value: string, fieldName: string): Date => {
  const parsed = parseISO(value);
  if (!isValid(parsed)) {
    throw new Error(`Invalid ISO date in "${fieldName}": ${value}`);
  }
  return parsed;
};

const toDateResult = (
  operation: "now" | "add" | "subtract",
  value: Date,
): Output => {
  return output.parse({
    operation,
    result: value.toISOString(),
    iso: value.toISOString(),
    unixMs: value.getTime(),
  });
};

const normalizeDuration = (duration: z.infer<typeof durationSchema>) => {
  return {
    years: duration.years ?? undefined,
    months: duration.months ?? undefined,
    weeks: duration.weeks ?? undefined,
    days: duration.days ?? undefined,
    hours: duration.hours ?? undefined,
    minutes: duration.minutes ?? undefined,
    seconds: duration.seconds ?? undefined,
  };
};

async function fn(input: Input): Promise<Output> {
  await Promise.resolve();

  switch (input.operation) {
    case "now": {
      return toDateResult("now", new Date());
    }

    case "format": {
      const sourceDate = parseDateOrThrow(input.date!, "date");
      const formatted = format(sourceDate, input.formatString!);
      return output.parse({
        operation: "format",
        result: formatted,
        inputDate: sourceDate.toISOString(),
        formatString: input.formatString!,
      });
    }

    case "add": {
      const sourceDate = parseDateOrThrow(input.date!, "date");
      const nextDate = add(sourceDate, normalizeDuration(input.duration!));
      return toDateResult("add", nextDate);
    }

    case "subtract": {
      const sourceDate = parseDateOrThrow(input.date!, "date");
      const nextDate = sub(sourceDate, normalizeDuration(input.duration!));
      return toDateResult("subtract", nextDate);
    }

    case "difference": {
      const leftDate = parseDateOrThrow(input.leftDate!, "leftDate");
      const rightDate = parseDateOrThrow(input.rightDate!, "rightDate");

      const differenceByUnit: Record<
        z.infer<typeof differenceUnitSchema>,
        (left: Date, right: Date) => number
      > = {
        years: differenceInYears,
        months: differenceInMonths,
        weeks: differenceInWeeks,
        days: differenceInDays,
        hours: differenceInHours,
        minutes: differenceInMinutes,
        seconds: differenceInSeconds,
      };

      const rawDifference = differenceByUnit[input.unit!](leftDate, rightDate);
      const result = input.absolute ? Math.abs(rawDifference) : rawDifference;

      return output.parse({
        operation: "difference",
        result: String(result),
        unit: input.unit!,
        absolute: Boolean(input.absolute),
        leftDate: leftDate.toISOString(),
        rightDate: rightDate.toISOString(),
      });
    }
  }
}

export const time = {
  input,
  output,
  fn,
  request,
};

export default time;
