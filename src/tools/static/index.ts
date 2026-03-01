import { calculator } from "./tools/calculator";
import { time } from "./tools/time";

import { z } from "zod";

export const staticTool = {
  calculator,
  time,
};
export type StaticTool = keyof typeof staticTool;
export const staticTools = Object.keys(staticTool) as StaticTool[];
export const staticToolSchema = z.enum(
  staticTools as [StaticTool, ...StaticTool[]],
);

// export const staticToolSchema = z.object({
//   tool: StaticTool,
//   input: z.any(),
// });

export const staticToolsSchema = z.array(staticToolSchema);
