import {
  draftMetadataSource,
  parseIsbn,
  type Book,
  type BookCreate,
  type Collection,
  type LookupResponse,
  type MetadataSource,
} from "@shelfmark/shared";
import { isApiError, isTryLater } from "../api";
import { fold } from "../library/search";
import { unguard } from "./csv";
import {
  firstLast,
  isbnText,
  parseCondition,
  parseCurrency,
  parseDate,
  parseFormat,
  parseLanguage,
  parsePages,
  parsePrice,
  parseRating,
  parseSigned,
  parseStatus,
  parseYear,
  splitList,
  type ImportFieldId,
  type Mapping,
} from "./fields";

export type LookupState = "none" | "found" | "not_found" | "failed";

export type RowDetails = Omit<BookCreate, "title" | "authors" | "isbn13" | "collection" | "metadataSource">;

export interface ImportRow {
  line: number;
  title: string;
  authors: string[];
  isbnText: string;
  isbn13: string | null;
  details: RowDetails;
  lookup: LookupState;
  source: MetadataSource;
}

export type RowFlag =
  "in-library" | "in-file" | "invalid-isbn" | "needs-lookup" | "not-found" | "lookup-failed" | "empty";

const ISBN_COLUMN_LIMIT = 20;

function dedupe(items: readonly string[]): string[] {
  return [...new Set(items)];
}

function compact<T extends object>(object: T): T {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== "")) as T;
}

function cellsByField(cells: readonly string[], mapping: Mapping): Map<ImportFieldId, string[]> {
  const byField = new Map<ImportFieldId, string[]>();
  mapping.forEach((field, column) => {
    if (field === null) return;
    const text = unguard(cells[column] ?? "").trim();
    if (text === "") return;
    byField.set(field, [...(byField.get(field) ?? []), text]);
  });
  return byField;
}

export function buildRow(cells: readonly string[], mapping: Mapping, line: number): ImportRow | null {
  const by = cellsByField(cells, mapping);
  if (by.size === 0) return null;
  const first = (field: ImportFieldId) => by.get(field)?.[0];
  const firstOf = <T>(field: ImportFieldId, parse: (text: string) => T | undefined): T | undefined => {
    for (const text of by.get(field) ?? []) {
      const value = parse(text);
      if (value !== undefined) return value;
    }
    return undefined;
  };

  const authors = dedupe([
    ...(by.get("authors") ?? []).flatMap((cell) => splitList(cell, /;/)),
    ...(by.get("authorsComma") ?? []).flatMap((cell) => splitList(cell, /[;,]/)),
    ...(by.get("authorsLastFirst") ?? []).flatMap((cell) => splitList(cell, /;/).map(firstLast)),
  ]);

  const isbns = (by.get("isbn") ?? []).map(isbnText).filter((text) => text !== "" && text.length <= ISBN_COLUMN_LIMIT);
  const valid = isbns.find((text) => parseIsbn(text).ok);
  const chosen = valid ?? isbns[0] ?? "";
  const parsed = chosen === "" ? null : parseIsbn(chosen);

  const details = compact<RowDetails>({
    subtitle: first("subtitle"),
    publisher: first("publisher"),
    publishedYear: firstOf("year", parseYear),
    pages: firstOf("pages", parsePages),
    language: firstOf("language", parseLanguage),
    series: first("series"),
    seriesNumber: first("seriesNumber"),
    description: first("description"),
    subjects: dedupe((by.get("subjects") ?? []).flatMap((cell) => splitList(cell, /;/))),
    format: firstOf("format", parseFormat),
    condition: firstOf("condition", parseCondition),
    shelf: first("shelf"),
    signed: firstOf("signed", parseSigned),
    status: firstOf("status", parseStatus),
    rating: firstOf("rating", parseRating),
    notes: first("notes"),
    acquiredOn: firstOf("acquiredOn", parseDate),
    acquiredFrom: first("acquiredFrom"),
    priceMinor: firstOf("price", parsePrice),
    currency: firstOf("currency", parseCurrency),
    tags: dedupe((by.get("tags") ?? []).flatMap((cell) => splitList(cell, /[;,]/))),
  });
  if (details.subjects?.length === 0) delete details.subjects;
  if (details.tags?.length === 0) delete details.tags;

  return {
    line,
    title: first("title") ?? "",
    authors,
    isbnText: chosen,
    isbn13: parsed?.ok ? parsed.isbn13 : null,
    details,
    lookup: "none",
    source: "import",
  };
}

export function buildRows(table: readonly (readonly string[])[], mapping: Mapping): ImportRow[] {
  const rows: ImportRow[] = [];
  table.slice(1).forEach((cells, index) => {
    const row = buildRow(cells, mapping, index + 2);
    if (row) rows.push(row);
  });
  return rows;
}

/** What makes two books the same when no ISBN says it: the title and the first author, as a person reads them. */
function titleKey(title: string, authors: readonly string[]): string {
  return [title, authors[0] ?? ""].map((text) => fold(text).replace(/\s+/g, " ").trim()).join("\n");
}

/** The saved books a row stands for: those with its ISBN, or with its title and first author when it has none. */
function bookFinder(books: readonly Book[], collection: Collection): (row: ImportRow) => readonly Book[] {
  const byKey = new Map<string, Book[]>();
  const add = (key: string, book: Book) => byKey.set(key, [...(byKey.get(key) ?? []), book]);
  for (const book of books) {
    if (book.collection !== "owned" && book.collection !== collection) continue;
    if (book.isbn13 !== null) add(book.isbn13, book);
    add(titleKey(book.title, book.authors), book);
  }
  return ({ isbn13, title, authors }) =>
    (isbn13 === null && title === "" ? undefined : byKey.get(isbn13 ?? titleKey(title, authors))) ?? [];
}

export function flagRows(rows: readonly ImportRow[], books: readonly Book[], collection: Collection): RowFlag[][] {
  const booksOf = bookFinder(books, collection);
  const seen = new Set<string>();
  const seenTitles = new Set<string>();
  return rows.map((row) => {
    const flags: RowFlag[] = [];
    const key = row.title === "" ? null : titleKey(row.title, row.authors);
    if (row.isbn13 !== null) {
      if (booksOf(row).length > 0) flags.push("in-library");
      else if (seen.has(row.isbn13)) flags.push("in-file");
      seen.add(row.isbn13);
    } else {
      if (row.isbnText !== "") flags.push("invalid-isbn");
      if (booksOf(row).length > 0) flags.push("in-library");
      else if (key !== null && seenTitles.has(key)) flags.push("in-file");
    }
    if (key !== null) seenTitles.add(key);
    if (row.title === "") {
      if (row.lookup === "not_found") flags.push("not-found");
      else if (row.lookup === "failed") flags.push("lookup-failed");
      else if (row.isbn13 !== null) flags.push("needs-lookup");
      else if (row.isbnText === "") flags.push("empty");
    }
    return flags;
  });
}

/** A list as one text: the order counts only for authors, and a tag is one tag in any case, as it is when saved. */
function listText(key: string, items: readonly string[]): string {
  const texts = key === "tags" ? items.map((item) => item.toLowerCase()) : [...items];
  return (key === "authors" ? texts : texts.sort()).join("\n");
}

// The cells were trimmed as they were read, and the server trims what it saves.
function saysTheSame(key: string, given: unknown, saved: unknown): boolean {
  if (Array.isArray(given) && Array.isArray(saved)) return listText(key, given) === listText(key, saved);
  return given === saved;
}

/**
 * The rows whose file says something else than the book that is already there, or than each of its copies. Only what a
 * cell gives is compared, so give this the rows as they were read, without what a lookup filled in.
 */
export function otherDetails(rows: readonly ImportRow[], books: readonly Book[], collection: Collection): boolean[] {
  const booksOf = bookFinder(books, collection);
  return rows.map((row) => {
    const { shelf, ...rest } = row.details;
    const given = Object.entries({
      ...rest,
      ...(shelf !== undefined && collection === "owned" ? { shelf } : {}),
      ...(row.title !== "" ? { title: row.title } : {}),
      ...(row.authors.length > 0 ? { authors: row.authors } : {}),
    });
    const there = booksOf(row);
    return (
      there.length > 0 &&
      !there.some((book) => given.every(([key, value]) => saysTheSame(key, value, book[key as keyof Book])))
    );
  });
}

const DUPLICATE: readonly RowFlag[] = ["in-library", "in-file"];

export function isDuplicate(flags: readonly RowFlag[]): boolean {
  return flags.some((flag) => DUPLICATE.includes(flag));
}

export function tickedByDefault(flags: readonly RowFlag[]): boolean {
  return flags.every((flag) => flag === "needs-lookup");
}

export function hasTitle(row: ImportRow): boolean {
  return row.title !== "";
}

export function lookupTargets(rows: readonly ImportRow[], ticked: ReadonlySet<number>): number[] {
  return rows.flatMap((row, index) =>
    ticked.has(index) && row.title === "" && row.isbn13 !== null && row.lookup === "none" ? [index] : [],
  );
}

export function applyLookup(row: ImportRow, response: LookupResponse): ImportRow {
  const draft = response.draft;
  if (draft === null || draft.title === null || draft.title.trim() === "") return { ...row, lookup: "not_found" };
  const fill = <K extends keyof RowDetails>(key: K, value: RowDetails[K] | null | undefined | []) => {
    if (
      row.details[key] === undefined &&
      value !== null &&
      value !== undefined &&
      !(Array.isArray(value) && value.length === 0)
    ) {
      details[key] = value as RowDetails[K];
    }
  };
  const details: RowDetails = { ...row.details };
  fill("subtitle", draft.subtitle);
  fill("publisher", draft.publisher);
  fill("publishedYear", draft.publishedYear);
  fill("pages", draft.pages);
  fill("language", draft.language);
  fill("description", draft.description);
  fill("subjects", draft.subjects);
  return {
    ...row,
    title: draft.title,
    authors: row.authors.length > 0 ? row.authors : draft.authors,
    details,
    lookup: "found",
    source: draftMetadataSource(draft.sources),
  };
}

export interface LookupRun {
  done: number;
  stoppedBy: "signal" | "error" | null;
  error?: unknown;
}

export async function runLookups(
  rows: readonly ImportRow[],
  indices: readonly number[],
  lookup: (isbn13: string, signal: AbortSignal) => Promise<LookupResponse>,
  signal: AbortSignal,
  onRow: (index: number, row: ImportRow) => void,
): Promise<LookupRun> {
  let done = 0;
  for (const index of indices) {
    if (signal.aborted) return { done, stoppedBy: "signal" };
    const row = rows[index];
    if (!row || row.isbn13 === null) continue;
    try {
      onRow(index, applyLookup(row, await lookup(row.isbn13, signal)));
      done++;
    } catch (error) {
      if (signal.aborted) return { done, stoppedBy: "signal" };
      if (isApiError(error, "network") || isApiError(error, "signed_out")) return { done, stoppedBy: "error", error };
      onRow(index, { ...row, lookup: "failed" });
      done++;
    }
  }
  return { done, stoppedBy: null };
}

export function bodyFromRow(row: ImportRow, collection: Collection): BookCreate {
  const { shelf, ...rest } = row.details;
  return {
    ...rest,
    title: row.title,
    ...(row.authors.length > 0 ? { authors: row.authors } : {}),
    ...(row.isbn13 !== null ? { isbn13: row.isbn13 } : {}),
    shelf: collection === "wishlist" ? null : (shelf ?? null),
    metadataSource: row.source,
    ...(collection === "wishlist" ? { collection } : {}),
  };
}

export interface SaveFailure {
  line: number;
  title: string;
  reason: string;
}

export interface SaveReport {
  saved: number;
  failed: SaveFailure[];
  untried: number;
}

export async function saveRows(
  rows: readonly ImportRow[],
  collection: Collection,
  create: (body: BookCreate) => Promise<unknown>,
  onProgress: (done: number) => void = () => {},
): Promise<SaveReport> {
  const report: SaveReport = { saved: 0, failed: [], untried: 0 };
  for (const [index, row] of rows.entries()) {
    try {
      await create(bodyFromRow(row, collection));
      report.saved++;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "That didn't work.";
      report.failed.push({ line: row.line, title: row.title, reason });
      if (isTryLater(error) || isApiError(error, "signed_out")) {
        report.untried = rows.length - index - 1;
        break;
      }
    }
    onProgress(index + 1);
  }
  return report;
}
