import { z } from "zod";

export const errorBodySchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

export const coverQuerySchema = z.object({
  w: z.enum(["160", "320", "640"], { error: "w must be 160, 320 or 640." }).optional(),
  v: z.string().optional(),
});
