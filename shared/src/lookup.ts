import { z } from "zod";
import { isbn13Schema, type MetadataSource } from "./book.js";

export const LOOKUP_SOURCES = ["openlibrary", "biblacad", "bcucluj", "bcutimisoara", "cip", "googlebooks"] as const;
export const lookupSourceSchema = z.enum(LOOKUP_SOURCES);
export type LookupSource = z.infer<typeof lookupSourceSchema>;

export const LOOKUP_OUTCOMES = ["found", "not_found", "error", "skipped_no_key"] as const;
export const lookupOutcomeSchema = z.enum(LOOKUP_OUTCOMES);
export type LookupOutcome = z.infer<typeof lookupOutcomeSchema>;

export const coverCandidateSchema = z.object({
  url: z.url({ protocol: /^https$/ }),
  source: lookupSourceSchema,
});
export type CoverCandidate = z.infer<typeof coverCandidateSchema>;

export const draftSchema = z.object({
  isbn13: isbn13Schema,
  title: z.string().nullable(),
  subtitle: z.string().nullable(),
  authors: z.array(z.string()),
  publisher: z.string().nullable(),
  publishedYear: z.number().int().nullable(),
  pages: z.number().int().nullable(),
  language: z.string().nullable(),
  description: z.string().nullable(),
  subjects: z.array(z.string()),
  coverCandidates: z.array(coverCandidateSchema),
  sources: z.array(lookupSourceSchema).min(1),
});
export type Draft = z.infer<typeof draftSchema>;

export function draftMetadataSource(sources: readonly LookupSource[]): MetadataSource {
  return sources[0] ?? "openlibrary";
}

export const lookupRequestSchema = z.strictObject({
  isbn: z.string({ error: "send the ISBN as a string" }).max(64),
});
export type LookupRequest = z.infer<typeof lookupRequestSchema>;

export const lookupResponseSchema = z.object({
  isbn13: isbn13Schema,
  draft: draftSchema.nullable(),
  tried: z.array(z.object({ source: lookupSourceSchema, outcome: lookupOutcomeSchema })),
  owned: z.array(
    z.object({ id: z.number().int().positive(), shelf: z.string().nullable(), createdAt: z.iso.datetime() }),
  ),
  wishlisted: z.array(z.object({ id: z.number().int().positive() })),
});
export type LookupResponse = z.infer<typeof lookupResponseSchema>;

export const COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const coverMimeSchema = z.enum(COVER_MIME_TYPES);
export type CoverMime = z.infer<typeof coverMimeSchema>;

export const COVER_MAX_BYTES = 2 * 1024 * 1024;

export const COVER_SOURCES = ["upload", "openlibrary", "googlebooks"] as const;
export const coverSourceSchema = z.enum(COVER_SOURCES);
export type CoverSource = z.infer<typeof coverSourceSchema>;

export const coverInfoSchema = z.object({
  mime: coverMimeSchema,
  size: z.number().int().positive(),
  source: coverSourceSchema,
  updatedAt: z.iso.datetime(),
});
export type CoverInfo = z.infer<typeof coverInfoSchema>;

export const coverFetchRequestSchema = z.strictObject({
  url: z.string({ error: "send the cover URL as a string" }).max(2048),
});
export type CoverFetchRequest = z.infer<typeof coverFetchRequestSchema>;
