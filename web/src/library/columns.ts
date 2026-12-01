import {
  CONDITIONS,
  FORMATS,
  LIBRARY_COLUMN_IDS,
  METADATA_SOURCES,
  STATUSES,
  type Book,
  type LibraryColumnId,
  type Reader,
  type Status,
} from "@shelfmark/shared";

export type ColumnKind = "text" | "pick" | "number" | "date" | "yesno";

export const COLUMN_IDS = LIBRARY_COLUMN_IDS;

export type ColumnId = LibraryColumnId;

interface ColumnBase {
  id: ColumnId;
  label: string;
  header: string;
  size: number;
  minSize: number;
  align: "start" | "end";
  defaultVisible: boolean;
  showOnly?: boolean;
  text: (book: Book) => string;
  directions: readonly [asc: string, desc: string];
}

export interface TextColumn extends ColumnBase {
  kind: "text";
  value: (book: Book) => string | null;
  sortKey?: (book: Book) => string | null;
  compact?: boolean;
}

export interface PickColumn extends ColumnBase {
  kind: "pick";
  values: (book: Book) => readonly string[];
  optionLabel: (value: string) => string;
  order?: readonly string[];
}

export interface NumberColumn extends ColumnBase {
  kind: "number";
  value: (book: Book) => number | null;
  scale?: number;
}

export interface DateColumn extends ColumnBase {
  kind: "date";
  value: (book: Book) => string | null;
  sortKey?: (book: Book) => string | null;
}

export interface YesNoColumn extends ColumnBase {
  kind: "yesno";
  value: (book: Book) => boolean;
}

export type LibraryColumn = TextColumn | PickColumn | NumberColumn | DateColumn | YesNoColumn;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function localDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatDay(day: string, currentYear?: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const name = month === undefined ? undefined : MONTHS[month - 1];
  if (year === undefined || name === undefined || date === undefined || Number.isNaN(date)) return day;
  return year === currentYear ? `${date} ${name}` : `${date} ${name} ${year}`;
}

export function formatAdded(iso: string, now: Date = new Date()): string {
  const day = localDay(iso);
  const today = localDay(now.toISOString());
  if (day === today) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day === localDay(yesterday.toISOString())) return "Yesterday";
  return formatDay(day, now.getFullYear());
}

export function formatPrice(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

let languageNames: Intl.DisplayNames | null | undefined;

export function languageName(code: string): string {
  if (languageNames === undefined) {
    try {
      languageNames = new Intl.DisplayNames(["en"], { type: "language" });
    } catch {
      languageNames = null;
    }
  }
  try {
    const name = languageNames?.of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) return name;
  } catch {
    // An invalid code: fall through.
  }
  return code.toUpperCase();
}

const STATUS_LABELS: Record<string, string> = {
  unread: "Unread",
  reading: "Reading",
  read: "Read",
  abandoned: "Abandoned",
};
const FORMAT_LABELS: Record<string, string> = { hardcover: "Hardcover", paperback: "Paperback", other: "Other" };
const CONDITION_LABELS: Record<string, string> = { new: "New", good: "Good", worn: "Worn", damaged: "Damaged" };
const SOURCE_LABELS: Record<string, string> = {
  openlibrary: "Open Library",
  biblacad: "Romanian Academy Library",
  bcucluj: "BCU Cluj",
  bcutimisoara: "BCU Timișoara",
  cip: "CIP lists",
  googlebooks: "Google Books",
  manual: "By hand",
  import: "Import",
};

const READER_ORDER: readonly Status[] = ["reading", "read", "abandoned", "unread"];

export function readersText(readers: readonly Reader[]): string {
  return READER_ORDER.flatMap((status) => {
    const names = readers.filter((reader) => reader.status === status).map((reader) => reader.username);
    return names.length === 0 ? [] : [`${STATUS_LABELS[status]}: ${names.join(", ")}`];
  }).join(" · ");
}

function labelFrom(labels: Record<string, string>): (value: string) => string {
  return (value) => labels[value] ?? value;
}

function one(value: string | null): readonly string[] {
  return value === null || value === "" ? [] : [value];
}

const TEXT_DIRECTIONS = ["A to Z", "Z to A"] as const;
const NUMBER_DIRECTIONS = ["lowest first", "highest first"] as const;
const DATE_DIRECTIONS = ["oldest first", "newest first"] as const;
const ORDER_DIRECTIONS = ["in order", "reversed"] as const;
const YESNO_DIRECTIONS = ["no first", "yes first"] as const;

const base = { minSize: 64, align: "start", defaultVisible: false } as const;

function text(
  def: Omit<TextColumn, "kind" | "minSize" | "align" | "defaultVisible" | "directions" | "text"> & Partial<TextColumn>,
): TextColumn {
  return { ...base, directions: TEXT_DIRECTIONS, text: (book) => def.value(book) ?? "", ...def, kind: "text" };
}

function pick(
  def: Omit<PickColumn, "kind" | "minSize" | "align" | "defaultVisible" | "directions" | "text"> & Partial<PickColumn>,
): PickColumn {
  return {
    ...base,
    directions: def.order ? ORDER_DIRECTIONS : TEXT_DIRECTIONS,
    text: (book) => def.values(book).map(def.optionLabel).join(", "),
    ...def,
    kind: "pick",
  };
}

function number(
  def: Omit<NumberColumn, "kind" | "minSize" | "align" | "defaultVisible" | "directions" | "text"> &
    Partial<NumberColumn>,
): NumberColumn {
  return {
    ...base,
    align: "end",
    directions: NUMBER_DIRECTIONS,
    text: (book) => {
      const value = def.value(book);
      return value === null ? "" : String(value);
    },
    ...def,
    kind: "number",
  };
}

function date(
  def: Omit<DateColumn, "kind" | "minSize" | "align" | "defaultVisible" | "directions" | "text"> & Partial<DateColumn>,
): DateColumn {
  return {
    ...base,
    directions: DATE_DIRECTIONS,
    text: (book) => {
      const value = def.value(book);
      return value === null ? "" : formatDay(value);
    },
    ...def,
    kind: "date",
  };
}

function yesno(
  def: Omit<YesNoColumn, "kind" | "minSize" | "align" | "defaultVisible" | "directions" | "text"> &
    Partial<YesNoColumn>,
): YesNoColumn {
  return {
    ...base,
    directions: YESNO_DIRECTIONS,
    text: (book) => (def.value(book) ? "Yes" : "No"),
    ...def,
    kind: "yesno",
  };
}

export const COLUMNS: readonly LibraryColumn[] = [
  text({
    id: "book",
    label: "Title",
    header: "Book",
    size: 320,
    minSize: 220,
    defaultVisible: true,
    value: (book) => book.title,
  }),
  text({
    id: "authors",
    label: "Author",
    header: "Author",
    size: 200,
    value: (book) => (book.authors.length > 0 ? book.authors.join(", ") : null),
    sortKey: (book) => book.authorSort ?? book.authors[0] ?? null,
  }),
  text({ id: "subtitle", label: "Subtitle", header: "Subtitle", size: 200, value: (book) => book.subtitle }),
  text({
    id: "publisher",
    label: "Publisher",
    header: "Publisher",
    size: 150,
    defaultVisible: true,
    value: (book) => book.publisher,
  }),
  number({
    id: "year",
    label: "Year",
    header: "Year",
    size: 80,
    minSize: 56,
    defaultVisible: true,
    directions: DATE_DIRECTIONS,
    value: (book) => book.publishedYear,
  }),
  pick({
    id: "shelf",
    label: "Shelf",
    header: "Shelf",
    size: 150,
    defaultVisible: true,
    values: (book) => one(book.shelf),
    optionLabel: (value) => value,
  }),
  pick({
    id: "status",
    label: "Your status",
    header: "Your status",
    size: 112,

    defaultVisible: true,
    values: (book) => [book.status],
    optionLabel: labelFrom(STATUS_LABELS),
    order: STATUSES,
  }),
  text({
    id: "readers",
    label: "Readers",
    header: "Readers",
    size: 180,
    minSize: 120,
    defaultVisible: true,
    showOnly: true,
    value: (book) => readersText(book.readers) || null,
  }),
  date({
    id: "added",
    label: "Added",
    header: "Added",
    size: 110,
    defaultVisible: true,
    value: (book) => localDay(book.createdAt),
    sortKey: (book) => book.createdAt,
    text: (book) => formatAdded(book.createdAt),
  }),
  text({ id: "isbn", label: "ISBN", header: "ISBN", size: 140, compact: true, value: (book) => book.isbn13 }),
  text({ id: "barcode", label: "Barcode", header: "Barcode", size: 140, compact: true, value: (book) => book.barcode }),
  number({
    id: "pages",
    label: "Pages",
    header: "Pages",
    size: 72,
    directions: ["shortest first", "longest first"],
    value: (book) => book.pages,
  }),
  pick({
    id: "language",
    label: "Language",
    header: "Language",
    size: 110,
    values: (book) => one(book.language),
    optionLabel: languageName,
  }),
  text({
    id: "series",
    label: "Series",
    header: "Series",
    size: 160,
    value: (book) => book.series,
    sortKey: (book) => (book.series === null ? null : `${book.series} ${book.seriesNumber ?? ""}`.trim()),
  }),
  text({
    id: "seriesNumber",
    label: "Number in series",
    header: "No.",
    size: 64,
    minSize: 56,
    align: "end",
    value: (book) => book.seriesNumber,
  }),
  text({
    id: "description",
    label: "Description",
    header: "Description",
    size: 260,
    value: (book) => book.description,
  }),
  text({
    id: "subjects",
    label: "Subjects",
    header: "Subjects",
    size: 200,
    value: (book) => (book.subjects.length > 0 ? book.subjects.join(", ") : null),
  }),
  pick({
    id: "format",
    label: "Format",
    header: "Format",
    size: 110,
    values: (book) => one(book.format),
    optionLabel: labelFrom(FORMAT_LABELS),
    order: FORMATS,
  }),
  pick({
    id: "condition",
    label: "Condition",
    header: "Condition",
    size: 100,
    values: (book) => one(book.condition),
    optionLabel: labelFrom(CONDITION_LABELS),
    order: CONDITIONS,
  }),
  yesno({ id: "signed", label: "Signed", header: "Signed", size: 80, value: (book) => book.signed }),
  number({
    id: "rating",
    label: "Your rating",
    header: "Your rating",
    size: 104,
    value: (book) => book.rating,
    text: (book) => (book.rating === null ? "" : `${book.rating}/5`),
  }),
  pick({
    id: "tags",
    label: "Tags",
    header: "Tags",
    size: 180,
    values: (book) => book.tags,
    optionLabel: (value) => value,
  }),
  text({ id: "notes", label: "Notes", header: "Notes", size: 240, value: (book) => book.notes }),
  date({ id: "acquiredOn", label: "Acquired", header: "Acquired", size: 110, value: (book) => book.acquiredOn }),
  text({
    id: "acquiredFrom",
    label: "Acquired from",
    header: "Acquired from",
    size: 160,
    value: (book) => book.acquiredFrom,
  }),
  number({
    id: "price",
    label: "Price",
    header: "Price",
    size: 110,
    scale: 100,
    directions: ["cheapest first", "dearest first"],
    value: (book) => book.priceMinor,
    text: (book) => (book.priceMinor === null ? "" : formatPrice(book.priceMinor, book.currency)),
  }),
  pick({
    id: "currency",
    label: "Currency",
    header: "Currency",
    size: 90,
    values: (book) => [book.currency],
    optionLabel: (value) => value,
  }),
  yesno({ id: "cover", label: "Cover", header: "Cover", size: 80, value: (book) => book.hasCover }),
  pick({
    id: "source",
    label: "Details from",
    header: "Details from",
    size: 130,
    values: (book) => [book.metadataSource],
    optionLabel: labelFrom(SOURCE_LABELS),
    order: METADATA_SOURCES,
  }),
  date({
    id: "changed",
    label: "Changed",
    header: "Changed",
    size: 110,
    value: (book) => localDay(book.updatedAt),
    sortKey: (book) => book.updatedAt,
    text: (book) => formatAdded(book.updatedAt),
  }),
];

const BY_ID = new Map<string, LibraryColumn>(COLUMNS.map((column) => [column.id, column]));

export const BOOK_COLUMN_ID: ColumnId = "book";

export function isColumnId(id: unknown): id is ColumnId {
  return typeof id === "string" && BY_ID.has(id);
}

export function columnById(id: ColumnId): LibraryColumn {
  const column = BY_ID.get(id);
  if (!column) throw new Error(`No column ${id}`);
  return column;
}

export function exportValue(column: LibraryColumn, book: Book): string | number | boolean | null {
  switch (column.kind) {
    case "text":
      return column.value(book);
    case "pick": {
      const values = column.values(book);
      return values.length === 0 ? null : values.map(column.optionLabel).join(", ");
    }
    case "number": {
      const value = column.value(book);
      return value === null ? null : value / (column.scale ?? 1);
    }
    case "date":
      return column.sortKey?.(book) ?? column.value(book);
    case "yesno":
      return column.value(book);
  }
}
