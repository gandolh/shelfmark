import { savedViewSchema, savedViewStateSchema } from "@shelfmark/shared";
import { z } from "zod";

export const savedViewOutputSchema = savedViewSchema.extend({ state: savedViewStateSchema });

export const savedViewListOutputSchema = z.object({ views: z.array(savedViewOutputSchema) });
