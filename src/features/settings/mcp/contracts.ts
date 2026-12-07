import { z } from "zod";

export const mcpCallDetails = z.object({
  server: z.string().max(80),
  brand: z.string().max(32),
  tool: z.string().max(512),
  response: z.string().max(8200).optional(),
  failed: z.boolean().optional(),
});

export const skippedToolCall = z.object({ skipped: z.literal(true) });
