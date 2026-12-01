import type { Book, SavedFilter } from "@shelfmark/shared";
import { columnById, formatDay, isColumnId, type ColumnId, type LibraryColumn, type PickColumn } from "./columns";
import { compactIsbn, compileSearch, fold } from "./search";
import { collator } from "./sort";

export type { TextOp } from "@shelfmark/shared";

export type Filter = SavedFilter;

export type Filters = Readonly<Partial<Record<ColumnId, Filter>>>;

export const NO_VALUE = "";

export function emptyFilter(column: LibraryColumn): Filter {
  switch (column.kind) {
    case "text":
      return { kind: "text", op: "contains", text: "" };
    case "pick":
      return { kind: "pick", values: [] };
    case "number":
      return { kind: "number", min: null, max: null };
    case "date":
      return { kind: "date", from: null, to: null };
    case "yesno":
      return { kind: "yesno", value: true };
  }
}

export function isActive(filter: Filter | undefined): filter is Filter {
  if (!filter) return false;
  switch (filter.kind) {
    case "text":
      return filter.op !== "contains" || filter.text.trim() !== "";
    case "pick":
      return filter.values.length > 0;
    case "number":
      return filter.min !== null || filter.max !== null;
    case "date":
      return filter.from !== null || filter.to !== null;
    case "yesno":
      return true;
  }
}

export function activeFilters(filters: Filters): [LibraryColumn, Filter][] {
  const entries: [LibraryColumn, Filter][] = [];
  for (const [id, filter] of Object.entries(filters)) {
    if (!isColumnId(id) || !isActive(filter)) continue;
    const column = columnById(id);
    if (column.kind === filter.kind && !column.showOnly) entries.push([column, filter]);
  }
  return entries;
}

function textMatcher(
  column: LibraryColumn & { kind: "text" },
  filter: Filter & { kind: "text" },
): (book: Book) => boolean {
  const isBlank = (value: string | null) => value === null || value.trim() === "";
  if (filter.op === "empty") return (book) => isBlank(column.value(book));
  if (filter.op === "notEmpty") return (book) => !isBlank(column.value(book));
  const prepare = column.compact ? (text: string) => fold(compactIsbn(text)) : fold;
  const needle = prepare(filter.text.trim());
  return (book) => {
    const value = column.value(book);
    return value !== null && prepare(value).includes(needle);
  };
}

export function compileFilter(column: LibraryColumn, filter: Filter): (book: Book) => boolean {
  if (column.kind === "text" && filter.kind === "text") return textMatcher(column, filter);
  if (column.kind === "pick" && filter.kind === "pick") {
    const chosen = new Set(filter.values);
    const wantsNone = chosen.has(NO_VALUE);
    return (book) => {
      const values = column.values(book);
      if (values.length === 0) return wantsNone;
      return values.some((value) => chosen.has(value));
    };
  }
  if (column.kind === "number" && filter.kind === "number") {
    const { min, max } = filter;
    return (book) => {
      const value = column.value(book);
      return value !== null && (min === null || value >= min) && (max === null || value <= max);
    };
  }
  if (column.kind === "date" && filter.kind === "date") {
    const { from, to } = filter;
    return (book) => {
      const value = column.value(book);
      return value !== null && (from === null || value >= from) && (to === null || value <= to);
    };
  }
  if (column.kind === "yesno" && filter.kind === "yesno") {
    return (book) => column.value(book) === filter.value;
  }
  return () => true;
}

export function compileView(filters: Filters, query: string, except?: ColumnId): ((book: Book) => boolean) | null {
  const tests = activeFilters(filters)
    .filter(([column]) => column.id !== except)
    .map(([column, filter]) => compileFilter(column, filter));
  const search = compileSearch(query);
  if (search) tests.unshift(search);
  if (tests.length === 0) return null;
  return (book) => tests.every((test) => test(book));
}

export function applyFilters(books: readonly Book[], filters: Filters, query = ""): readonly Book[] {
  const test = compileView(filters, query);
  return test ? books.filter(test) : books;
}

export interface PickOption {
  value: string;
  label: string;
  count: number;
}

export function pickOptions(column: PickColumn, books: readonly Book[], filters: Filters, query: string): PickOption[] {
  const counts = new Map<string, number>();
  const test = compileView(filters, query, column.id);
  let anyEmpty = false;
  let emptyInView = 0;
  for (const book of books) {
    const values = column.values(book);
    const inView = !test || test(book);
    if (values.length === 0) {
      anyEmpty = true;
      if (inView) emptyInView += 1;
    }
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + (inView ? 1 : 0));
  }

  const options = [...counts].map(([value, count]) => ({ value, label: column.optionLabel(value), count }));
  const { order } = column;
  if (order) {
    const rank = (value: string) => {
      const index = order.indexOf(value);
      return index === -1 ? order.length : index;
    };
    options.sort((a, b) => rank(a.value) - rank(b.value) || collator.compare(a.label, b.label));
  } else {
    options.sort((a, b) => collator.compare(a.label, b.label));
  }
  if (anyEmpty) options.push({ value: NO_VALUE, label: `No ${column.label.toLowerCase()}`, count: emptyInView });
  return options;
}

export function valueRange(
  column: LibraryColumn,
  books: readonly Book[],
): { min: number | string; max: number | string } | null {
  if (column.kind !== "number" && column.kind !== "date") return null;
  let min: number | string | null = null;
  let max: number | string | null = null;
  for (const book of books) {
    const value = column.value(book);
    if (value === null) continue;
    if (min === null || value < min) min = value;
    if (max === null || value > max) max = value;
  }
  return min === null || max === null ? null : { min, max };
}

function formatNumber(column: LibraryColumn, value: number): string {
  const scale = column.kind === "number" ? (column.scale ?? 1) : 1;
  const major = value / scale;
  return scale === 1 ? String(major) : major.toFixed(2).replace(/\.00$/, "");
}

function listOf(labels: string[]): string {
  if (labels.length <= 2) return labels.join(", ");
  return `${labels[0]}, ${labels[1]} and ${labels.length - 2} more`;
}

export function filterSummary(column: LibraryColumn, filter: Filter): string {
  switch (filter.kind) {
    case "text":
      if (filter.op === "empty") return "is empty";
      if (filter.op === "notEmpty") return "is not empty";
      return `contains “${filter.text.trim()}”`;
    case "pick": {
      const label = (value: string) =>
        value === NO_VALUE
          ? `no ${column.label.toLowerCase()}`
          : column.kind === "pick"
            ? column.optionLabel(value)
            : value;
      return listOf(filter.values.map(label));
    }
    case "number": {
      const { min, max } = filter;
      if (min !== null && max !== null) {
        return min === max ? formatNumber(column, min) : `${formatNumber(column, min)} to ${formatNumber(column, max)}`;
      }
      if (min !== null) return `at least ${formatNumber(column, min)}`;
      return `at most ${formatNumber(column, max ?? 0)}`;
    }
    case "date": {
      const { from, to } = filter;
      if (from !== null && to !== null) return from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`;
      if (from !== null) return `from ${formatDay(from)}`;
      return `until ${formatDay(to ?? "")}`;
    }
    case "yesno":
      return filter.value ? "yes" : "no";
  }
}

export function describeFilter(column: LibraryColumn, filter: Filter): string {
  const summary = filterSummary(column, filter);
  return filter.kind === "text" ? `${column.label} ${summary}` : `${column.label}: ${summary}`;
}
