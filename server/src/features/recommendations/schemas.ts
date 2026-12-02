import { z } from "zod";

export const keyParamsSchema = z.object({ key: z.string() });

export const recommendationCoverQuerySchema = z.object({
  w: z.enum(["160", "320"], { error: "w must be 160 or 320." }),
});
