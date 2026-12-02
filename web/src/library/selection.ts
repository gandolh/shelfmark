import type { Book } from "@shelfmark/shared";

export type Selection = ReadonlyMap<number, string>;

export const NO_SELECTION: Selection = new Map();

export function isSelected(selection: Selection, book: Pick<Book, "id" | "createdAt">): boolean {
  return selection.get(book.id) === book.createdAt;
}

export function withBooks(selection: Selection, books: readonly Book[], selected: boolean): Selection {
  let next: Map<number, string> | null = null;
  for (const book of books) {
    if (isSelected(selection, book) === selected) continue;
    next ??= new Map(selection);
    if (selected) next.set(book.id, book.createdAt);
    else next.delete(book.id);
  }
  return next ?? selection;
}

export function toggleBook(selection: Selection, book: Book): Selection {
  return withBooks(selection, [book], !isSelected(selection, book));
}

export function toggleRange(
  selection: Selection,
  rows: readonly Book[],
  anchorId: number | null,
  book: Book,
): Selection {
  const to = rows.findIndex((row) => row.id === book.id);
  const from = anchorId === null ? -1 : rows.findIndex((row) => row.id === anchorId);
  const anchor = rows[from];
  if (to < 0 || !anchor) return toggleBook(selection, book);
  return withBooks(selection, rows.slice(Math.min(from, to), Math.max(from, to) + 1), isSelected(selection, anchor));
}

export function withoutIds(selection: Selection, ids: readonly number[]): Selection {
  if (!ids.some((id) => selection.has(id))) return selection;
  const next = new Map(selection);
  for (const id of ids) next.delete(id);
  return next;
}

export type SelectAllState = "none" | "some" | "all";

export function selectAllState(selection: Selection, rows: readonly Book[]): SelectAllState {
  let count = 0;
  for (const row of rows) if (isSelected(selection, row)) count += 1;
  return count === 0 ? "none" : count === rows.length ? "all" : "some";
}

export function toggleAll(selection: Selection, rows: readonly Book[]): Selection {
  return withBooks(selection, rows, selectAllState(selection, rows) !== "all");
}

export function selectedBooks(selection: Selection, books: readonly Book[]): Book[] {
  return selection.size === 0 ? [] : books.filter((book) => isSelected(selection, book));
}

export interface SelectionSummary {
  count: number;
  owned: number;
}

export function summarizeSelection(selected: readonly Book[]): SelectionSummary {
  return { count: selected.length, owned: selected.filter((book) => book.collection === "owned").length };
}

export type SelectionScope = "page" | "all";

export interface SelectionList {
  readonly pageRows: readonly Book[];
  readonly rows: readonly Book[];
}

export function reachedBooks(selection: Selection, scope: SelectionScope, list: SelectionList): Book[] {
  return selectedBooks(selection, scope === "all" ? list.rows : list.pageRows);
}

export function pageTicks(selection: Selection, pageRows: readonly Book[]): Selection {
  return withBooks(NO_SELECTION, selectedBooks(selection, pageRows), true);
}

export type SelectionLine =
  { kind: "page"; page: number } | { kind: "more"; page: number; total: number } | { kind: "all"; total: number };

export function selectionLine(selection: Selection, scope: SelectionScope, list: SelectionList): SelectionLine | null {
  if (scope === "all") {
    const total = reachedBooks(selection, scope, list).length;
    return total > 0 ? { kind: "all", total } : null;
  }
  const page = list.pageRows.length;
  const state = selectAllState(selection, list.pageRows);
  if (state === "none") return null;
  if (state === "some") return { kind: "page", page };
  return list.rows.length > page ? { kind: "more", page, total: list.rows.length } : { kind: "all", total: page };
}
