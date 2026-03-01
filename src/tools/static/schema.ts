import { z } from "zod";

export const toolSchema = z.object({
  input: z.any(),
  output: z.any(),
  fn: z.any(),
  request: z.object({
    system: z.string(),
    description: z.string(),
  }),
});
