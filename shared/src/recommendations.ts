import { z } from "zod";
import { collectionSchema } from "./book.js";

export const RECOMMENDATIONS_MAX = 30;

export const RECOMMENDATION_LANGUAGES = ["ro", "en", "fr"] as const;
export const FRENCH_MAX = 3;

export const recommendationSourceSchema = z.enum(["claude", "series", "similar"]);
export type RecommendationSource = z.infer<typeof recommendationSourceSchema>;

export const closeToSchema = z.object({
  bookId: z.number().int().positive(),
  title: z.string().min(1),
  rating: z.number().int().min(1).max(5).nullable(),
  collection: collectionSchema,
});
export type CloseTo = z.infer<typeof closeToSchema>;

export const recommendationSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  authors: z.array(z.string()),
  year: z.number().int().nullable(),
  language: z.string().nullable(),
  coverUrl: z.string().nullable(),
  isbn13: z.string().nullable(),
  reasons: z.array(z.string()),
  closeTo: closeToSchema.nullable(),
  source: recommendationSourceSchema,
  openLibraryUrl: z.string().nullable(),
});
export type Recommendation = z.infer<typeof recommendationSchema>;

export const recommendationListSchema = z.object({ recommendations: z.array(recommendationSchema) });
export type RecommendationList = z.infer<typeof recommendationListSchema>;

export const importPickSchema = z.object({
  title: z.string().trim().min(1).max(300),
  authors: z.array(z.string().trim().min(1).max(200)).max(10),
  isbn13: z
    .string()
    .regex(/^97[89]\d{10}$/, "an ISBN-13 without hyphens")
    .optional(),
  reason: z.string().trim().min(1).max(500),
});
export type ImportPick = z.infer<typeof importPickSchema>;

export const recommendationImportSchema = z.array(importPickSchema).min(1).max(RECOMMENDATIONS_MAX);
export type RecommendationImport = z.infer<typeof recommendationImportSchema>;

export const notFoundPickSchema = z.object({ title: z.string(), authors: z.array(z.string()) });

export const importJobSchema = z.object({
  state: z.enum(["idle", "running", "done"]),
  total: z.number().int().min(0),
  checked: z.number().int().min(0),
  notFound: z.array(notFoundPickSchema),
  unchecked: z.array(notFoundPickSchema),
  dropped: z.number().int().min(0),
  added: z.number().int().min(0),
});
export type ImportJob = z.infer<typeof importJobSchema>;

export const refreshJobSchema = z.object({
  state: z.enum(["idle", "running", "done", "failed"]),
  step: z.enum(["catalog", "model"]).nullable(),
  done: z.number().int().min(0),
  total: z.number().int().min(0),
  added: z.number().int().min(0),
  message: z.string().nullable(),
});
export type RefreshJob = z.infer<typeof refreshJobSchema>;
