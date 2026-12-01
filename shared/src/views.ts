import { z } from "zod";
import { collectionSchema } from "./book.js";

export const LIBRARY_COLUMN_IDS = [
  "book",
  "authors",
  "subtitle",
  "publisher",
  "year",
  "shelf",
  "status",
  "readers",
  "added",
  "isbn",
  "barcode",
  "pages",
  "language",
  "series",
  "seriesNumber",
  "description",
  "subjects",
  "format",
  "condition",
  "signed",
  "rating",
  "tags",
  "notes",
  "acquiredOn",
  "acquiredFrom",
  "price",
  "currency",
  "cover",
  "source",
  "changed",
] as const;

export const libraryColumnIdSchema = z.enum(LIBRARY_COLUMN_IDS);
export type LibraryColumnId = z.infer<typeof libraryColumnIdSchema>;

export const BOOK_COLUMN: LibraryColumnId = "book";

const KNOWN_COLUMNS: ReadonlySet<string> = new Set(LIBRARY_COLUMN_IDS);

export function isLibraryColumnId(id: unknown): id is LibraryColumnId {
  return typeof id === "string" && KNOWN_COLUMNS.has(id);
}

export const TEXT_OPS = ["contains", "empty", "notEmpty"] as const;
export type TextOp = (typeof TEXT_OPS)[number];

const FILTER_TEXT_MAX = 500;
const PICK_VALUES_MAX = 500;

export const savedFilterSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("text"), op: z.enum(TEXT_OPS), text: z.string().max(FILTER_TEXT_MAX) }),
  z.strictObject({
    kind: z.literal("pick"),
    values: z.array(z.string().max(FILTER_TEXT_MAX)).max(PICK_VALUES_MAX).readonly(),
  }),
  z.strictObject({ kind: z.literal("number"), min: z.number().nullable(), max: z.number().nullable() }),
  z.strictObject({ kind: z.literal("date"), from: z.iso.date().nullable(), to: z.iso.date().nullable() }),
  z.strictObject({ kind: z.literal("yesno"), value: z.boolean() }),
]);
export type SavedFilter = z.infer<typeof savedFilterSchema>;

export const savedSortKeySchema = z.strictObject({ id: libraryColumnIdSchema, desc: z.boolean() });
export type SavedSortKey = z.infer<typeof savedSortKeySchema>;

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

export const savedViewStateSchema = z.strictObject({
  collection: collectionSchema,
  filters: z.partialRecord(libraryColumnIdSchema, savedFilterSchema),
  sorting: z
    .array(savedSortKeySchema)
    .max(LIBRARY_COLUMN_IDS.length)
    .readonly()
    .refine((keys) => unique(keys.map((key) => key.id)), { message: "sorts by a column twice" }),
  columns: z
    .array(libraryColumnIdSchema)
    .max(LIBRARY_COLUMN_IDS.length)
    .readonly()
    .refine(unique, { message: "lists a column twice" })
    .refine((ids) => !ids.includes(BOOK_COLUMN), { message: "the book column is always shown; leave it out" }),
});
export type SavedViewState = z.infer<typeof savedViewStateSchema>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readSavedViewState(value: unknown): SavedViewState {
  const stored = isRecord(value) ? value : {};

  const collection = collectionSchema.safeParse(stored.collection);

  const filters: Partial<Record<LibraryColumnId, SavedFilter>> = {};
  if (isRecord(stored.filters)) {
    for (const [id, raw] of Object.entries(stored.filters)) {
      const filter = savedFilterSchema.safeParse(raw);
      if (isLibraryColumnId(id) && filter.success) filters[id] = filter.data;
    }
  }

  const sorting: SavedSortKey[] = [];
  for (const raw of Array.isArray(stored.sorting) ? stored.sorting : []) {
    const key = savedSortKeySchema.safeParse(raw);
    if (key.success && !sorting.some((other) => other.id === key.data.id)) sorting.push(key.data);
  }

  const columns: LibraryColumnId[] = [];
  for (const id of Array.isArray(stored.columns) ? stored.columns : []) {
    if (isLibraryColumnId(id) && id !== BOOK_COLUMN && !columns.includes(id)) columns.push(id);
  }

  return { collection: collection.success ? collection.data : "owned", filters, sorting, columns };
}

const VIEW_NAME_MAX = 80;

export const viewNameSchema = z
  .string({ error: "a view needs a name" })
  .trim()
  .min(1, { message: "a view needs a name" })
  .max(VIEW_NAME_MAX, { message: `keep the name to ${VIEW_NAME_MAX} characters` })
  .transform((name) => name.normalize("NFC"));

export const savedViewSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  state: z.unknown().transform(readSavedViewState),
  position: z.number().int().min(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type SavedView = z.infer<typeof savedViewSchema>;

export const savedViewListSchema = z.object({ views: z.array(savedViewSchema) });
export type SavedViewList = z.infer<typeof savedViewListSchema>;

export const savedViewCreateSchema = z.strictObject({ name: viewNameSchema, state: savedViewStateSchema });
export type SavedViewCreate = z.infer<typeof savedViewCreateSchema>;

export const savedViewPatchSchema = z.strictObject({
  name: viewNameSchema.optional(),
  state: savedViewStateSchema.optional(),
  position: z.number().int().min(0).optional(),
});
export type SavedViewPatch = z.infer<typeof savedViewPatchSchema>;
