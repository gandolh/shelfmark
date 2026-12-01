import type { Book } from "@shelfmark/shared";
import { columnById, isColumnId, type ColumnId, type LibraryColumn } from "./columns";

export interface SortKey {
  id: ColumnId;
  desc: boolean;
}

export type Sorting = readonly SortKey[];

export const DEFAULT_SORTING: Sorting = [{ id: "added", desc: true }];

export const collator = new Intl.Collator("ro", { sensitivity: "base", numeric: true });

export function firstSortDesc(column: LibraryColumn): boolean {
  return column.kind === "date" || column.kind === "number";
}

type Key = string | number | null;

function sortKey(column: LibraryColumn, book: Book): Key {
  switch (column.kind) {
    case "text": {
      const value = (column.sortKey ?? column.value)(book);
      return value === null || value.trim() === "" ? null : value;
    }
    case "pick": {
      const values = column.values(book);
      if (values.length === 0) return null;
      if (column.order) {
        const index = column.order.indexOf(values[0] ?? "");
        return index === -1 ? column.order.length : index;
      }
      return values.map(column.optionLabel).join(", ");
    }
    case "number":
      return column.value(book);
    case "date":
      return (column.sortKey ?? column.value)(book);
    case "yesno":
      return column.value(book) ? 1 : 0;
  }
}

function plain(a: Key, b: Key): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return a === b ? 0 : (a ?? "") < (b ?? "") ? -1 : 1;
}

function collated(a: Key, b: Key): number {
  return collator.compare(String(a), String(b));
}

function comparatorFor(column: LibraryColumn): (a: Key, b: Key) => number {
  if (column.kind === "text" || (column.kind === "pick" && !column.order)) return collated;
  return plain;
}

function newestFirst(a: Book, b: Book): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return b.id - a.id;
}

export function sortBooks(books: readonly Book[], sorting: Sorting): Book[] {
  const keys = (sorting.length > 0 ? sorting : DEFAULT_SORTING).filter((key) => isColumnId(key.id));
  const columns = keys.map((key) => columnById(key.id));
  const compares = columns.map(comparatorFor);
  const decorated = books.map((book) => ({ book, keys: columns.map((column) => sortKey(column, book)) }));

  decorated.sort((a, b) => {
    for (let i = 0; i < keys.length; i += 1) {
      const x = a.keys[i] ?? null;
      const y = b.keys[i] ?? null;
      if (x === null || y === null) {
        if (x === y) continue;
        return x === null ? 1 : -1;
      }
      const order = compares[i]?.(x, y) ?? 0;
      if (order !== 0) return keys[i]?.desc ? -order : order;
    }
    return newestFirst(a.book, b.book);
  });
  return decorated.map((entry) => entry.book);
}

export function toggleSort(sorting: Sorting, id: ColumnId, multi = false): Sorting {
  const column = columnById(id);
  const first = firstSortDesc(column);
  const index = sorting.findIndex((key) => key.id === id);
  const current = sorting[index];

  if (!multi) {
    if (current && sorting.length === 1) return [{ id, desc: !current.desc }];
    return [{ id, desc: current ? current.desc : first }];
  }
  if (!current) return [...sorting, { id, desc: first }];
  if (current.desc === first || sorting.length === 1) {
    return sorting.map((key) => (key.id === id ? { id, desc: !key.desc } : key));
  }
  return sorting.filter((key) => key.id !== id);
}

function nameInSentence(column: LibraryColumn): string {
  return column.label === column.label.toUpperCase() ? column.label : column.label.toLowerCase();
}

export function directionLabel(column: LibraryColumn, desc: boolean): string {
  const words = column.directions[desc ? 1 : 0];
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function describeSort(sorting: Sorting): string {
  const keys = (sorting.length > 0 ? sorting : DEFAULT_SORTING).filter((key) => isColumnId(key.id));
  const [lead, ...rest] = keys;
  if (!lead) return describeSort(DEFAULT_SORTING);
  const column = columnById(lead.id);
  if (rest.length > 0) {
    return `by ${keys.map((key) => nameInSentence(columnById(key.id))).join(", then ")}`;
  }
  if (column.id === "added") return lead.desc ? "newest first" : "oldest first";
  const plainOrder = column.kind === "text" || column.kind === "pick";
  if (plainOrder && lead.desc === firstSortDesc(column)) return `by ${nameInSentence(column)}`;
  return `by ${nameInSentence(column)}, ${column.directions[lead.desc ? 1 : 0]}`;
}
