import { z } from "zod";

export const STATUSES = ["unread", "reading", "read", "abandoned"] as const;
export const statusSchema = z.enum(STATUSES);
export type Status = z.infer<typeof statusSchema>;

export const FORMATS = ["hardcover", "paperback", "other"] as const;
export const formatSchema = z.enum(FORMATS);
export type Format = z.infer<typeof formatSchema>;

export const CONDITIONS = ["new", "good", "worn", "damaged"] as const;
export const conditionSchema = z.enum(CONDITIONS);
export type Condition = z.infer<typeof conditionSchema>;

export const COLLECTIONS = ["owned", "wishlist"] as const;
export const collectionSchema = z.enum(COLLECTIONS);
export type Collection = z.infer<typeof collectionSchema>;

export const METADATA_SOURCES = [
  "openlibrary",
  "biblacad",
  "bcucluj",
  "bcutimisoara",
  "cip",
  "googlebooks",
  "manual",
  "import",
] as const;
export const metadataSourceSchema = z.enum(METADATA_SOURCES);
export type MetadataSource = z.infer<typeof metadataSourceSchema>;

export const DEFAULT_CURRENCY = "RON";

const ISBN13 = /^97[89]\d{10}$/;
const ISBN13_MESSAGE = "must be 13 digits starting with 978 or 979";

export const isbn13Schema = z.string().regex(ISBN13, { message: ISBN13_MESSAGE });

const ratingSchema = z.number().int().min(1).max(5);

export const readerSchema = z.object({
  userId: z.string(),
  username: z.string(),
  status: statusSchema,
  rating: ratingSchema.nullable(),
  updatedAt: z.iso.datetime(),
});
export type Reader = z.infer<typeof readerSchema>;

export const bookSchema = z.object({
  id: z.number().int().positive(),
  isbn13: isbn13Schema.nullable(),
  barcode: z.string().nullable(),
  title: z.string(),
  subtitle: z.string().nullable(),
  authors: z.array(z.string()),
  authorSort: z.string().nullable(),
  publisher: z.string().nullable(),
  publishedYear: z.number().int().nullable(),
  pages: z.number().int().nullable(),
  language: z.string().nullable(),
  series: z.string().nullable(),
  seriesNumber: z.string().nullable(),
  description: z.string().nullable(),
  subjects: z.array(z.string()),
  collection: collectionSchema,
  format: formatSchema.nullable(),
  condition: conditionSchema.nullable(),
  shelf: z.string().nullable(),
  signed: z.boolean(),
  status: statusSchema,
  rating: ratingSchema.nullable(),
  notes: z.string().nullable(),
  acquiredOn: z.iso.date().nullable(),
  acquiredFrom: z.string().nullable(),
  priceMinor: z.number().int().nullable(),
  currency: z.string(),
  metadataSource: metadataSourceSchema,
  tags: z.array(z.string()),
  readers: z.array(readerSchema),
  hasCover: z.boolean(),
  coverUpdatedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Book = z.infer<typeof bookSchema>;

export const bookListSchema = z.object({ books: z.array(bookSchema) });
export type BookList = z.infer<typeof bookListSchema>;

const SHORT_TEXT_MAX = 500;
const LONG_TEXT_MAX = 20_000;
const LIST_MAX = 100;

function clearable<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? null : value), schema.nullish());
}

const shortText = z.string().trim().max(SHORT_TEXT_MAX);
const longText = z.string().trim().max(LONG_TEXT_MAX);
const names = z
  .array(shortText)
  .max(LIST_MAX)
  .transform((items) => items.filter((item) => item !== ""));

const titleSchema = z
  .string({ error: "a book needs a title" })
  .trim()
  .min(1, { message: "a book needs a title" })
  .max(SHORT_TEXT_MAX);

const bookFields = {
  isbn13: clearable(z.string().trim().regex(ISBN13, { message: ISBN13_MESSAGE })),
  barcode: clearable(z.string().trim().max(64)),
  subtitle: clearable(shortText),
  authors: clearable(names),
  authorSort: clearable(shortText),
  publisher: clearable(shortText),
  publishedYear: clearable(z.number().int().min(1).max(9999)),
  pages: clearable(z.number().int().min(1).max(100_000)),
  language: clearable(
    z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z]{2}$/, { message: "must be a two-letter ISO 639-1 code such as ro" }),
  ),
  series: clearable(shortText),
  seriesNumber: clearable(z.string().trim().max(32)),
  description: clearable(longText),
  subjects: clearable(names),
  collection: clearable(collectionSchema),
  format: clearable(formatSchema),
  condition: clearable(conditionSchema),
  shelf: clearable(shortText),
  signed: clearable(z.boolean()),
  status: clearable(statusSchema),
  rating: clearable(z.number().int().min(1, { message: "must be 1 to 5" }).max(5, { message: "must be 1 to 5" })),
  notes: clearable(longText),
  acquiredOn: clearable(z.iso.date({ message: "must be a date as YYYY-MM-DD" })),
  acquiredFrom: clearable(shortText),
  priceMinor: clearable(z.number().int().min(0)),
  currency: clearable(
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, { message: "must be a three-letter code such as RON" }),
  ),
  metadataSource: clearable(metadataSourceSchema),
  tags: clearable(names),
};

export const bookCreateSchema = z.strictObject({ title: titleSchema, ...bookFields });
export type BookCreate = z.infer<typeof bookCreateSchema>;

export const bookSaveSchema = bookCreateSchema.extend({ knownCopies: z.number().int().min(0).optional() });
export type BookSave = z.infer<typeof bookSaveSchema>;

export const bookPatchSchema = z.strictObject({ title: titleSchema.optional(), ...bookFields });
export type BookPatch = z.infer<typeof bookPatchSchema>;

export const BULK_MAX_BOOKS = 10_000;

const someTags = names.pipe(z.array(z.string()).min(1, { message: "name at least one tag" }));

export const bulkChangeSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("shelf"),
    shelf: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      shortText.nullable(),
    ),
  }),
  z.strictObject({ kind: z.literal("status"), status: statusSchema }),
  z.strictObject({ kind: z.literal("addTags"), tags: someTags }),
  z.strictObject({ kind: z.literal("removeTags"), tags: someTags }),
  z.strictObject({ kind: z.literal("delete") }),
]);
export type BulkChange = z.infer<typeof bulkChangeSchema>;

export const bookBulkSchema = z.strictObject({
  ids: z
    .array(z.number().int().positive())
    .min(1, { message: "name at least one book" })
    .max(BULK_MAX_BOOKS)
    .transform((ids) => [...new Set(ids)]),
  change: bulkChangeSchema,
});
export type BookBulk = z.infer<typeof bookBulkSchema>;

export const bookBulkResultSchema = z.object({
  books: z.array(bookSchema),
  deleted: z.array(z.number().int().positive()),
  skipped: z.array(z.number().int().positive()),
});
export type BookBulkResult = z.infer<typeof bookBulkResultSchema>;

export function deriveAuthorSort(authors: readonly string[]): string | null {
  const first = authors[0]?.trim().replace(/\s+/g, " ");
  if (!first) return null;
  if (first.includes(",")) return first;
  const space = first.lastIndexOf(" ");
  if (space === -1) return first;
  return `${first.slice(space + 1)}, ${first.slice(0, space)}`;
}
