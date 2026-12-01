import type { Book, Collection } from "@shelfmark/shared";
import { COLUMNS, exportValue, type LibraryColumn } from "../library/columns";

export type ExportCell = string | number | boolean | Date | null;

export interface ExportTable {
  header: string[];
  rows: ExportCell[][];
  dateFormats: (string | null)[];
}

export const DAY_FORMAT = "yyyy-mm-dd";
export const TIMESTAMP_FORMAT = "yyyy-mm-dd hh:mm";

const MULTI: Partial<Record<LibraryColumn["id"], (book: Book) => readonly string[]>> = {
  authors: (book) => book.authors,
  subjects: (book) => book.subjects,
  tags: (book) => book.tags,
};

export function spreadsheetDate(value: string): Date | null {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (day) return new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3])));
  const stamp = new Date(value);
  if (Number.isNaN(stamp.getTime())) return null;
  return new Date(
    Date.UTC(
      stamp.getFullYear(),
      stamp.getMonth(),
      stamp.getDate(),
      stamp.getHours(),
      stamp.getMinutes(),
      stamp.getSeconds(),
    ),
  );
}

export function cellOf(column: LibraryColumn, book: Book, typedDates: boolean): ExportCell {
  const multi = MULTI[column.id];
  if (multi) {
    const values = multi(book);
    return values.length === 0 ? null : values.join("; ");
  }
  const value = exportValue(column, book);
  if (typedDates && column.kind === "date" && typeof value === "string") return spreadsheetDate(value) ?? value;
  return value;
}

function dateFormat(column: LibraryColumn): string | null {
  if (column.kind !== "date") return null;
  return column.sortKey ? TIMESTAMP_FORMAT : DAY_FORMAT;
}

const COLLECTION_LABELS: Record<Collection, string> = { owned: "Owned", wishlist: "Wishlist" };

export function libraryTable(
  books: readonly Book[],
  typedDates: boolean,
  columns: readonly LibraryColumn[] = COLUMNS,
): ExportTable {
  return {
    header: ["Collection", ...columns.map((column) => column.label)],
    rows: books.map((book) => [
      COLLECTION_LABELS[book.collection],
      ...columns.map((column) => cellOf(column, book, typedDates)),
    ]),
    dateFormats: [null, ...columns.map(dateFormat)],
  };
}
