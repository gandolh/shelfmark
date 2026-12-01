import { z } from "zod";

export const keyParamsSchema = z.object({ key: z.string() });
