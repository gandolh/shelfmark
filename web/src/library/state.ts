import type { Collection } from "@shelfmark/shared";
import { useSyncExternalStore } from "react";
import type { ColumnId } from "./columns";
import type { Filter, Filters } from "./filters";
import { browserStorage, readPrefs, writePrefs, type Layout, type LibraryPrefs } from "./prefs";
import { withoutIds, type Selection, type SelectionScope } from "./selection";
import type { Sorting } from "./sort";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify(): void {
  for (const listener of listeners) listener();
}

const prefs: Partial<Record<Layout, LibraryPrefs>> = {};
const saveTimers: Partial<Record<Layout, ReturnType<typeof setTimeout>>> = {};
const SAVE_DELAY = 300;

export function getPrefs(layout: Layout): LibraryPrefs {
  let current = prefs[layout];
  if (!current) {
    current = readPrefs(browserStorage(), layout);
    prefs[layout] = current;
  }
  return current;
}

function save(layout: Layout): void {
  delete saveTimers[layout];
  const current = prefs[layout];
  if (current) writePrefs(browserStorage(), layout, current);
}

export function updatePrefs(layout: Layout, update: (current: LibraryPrefs) => LibraryPrefs): void {
  const current = getPrefs(layout);
  const next = update(current);
  if (next === current) return;
  prefs[layout] = next;
  notify();
  clearTimeout(saveTimers[layout]);
  saveTimers[layout] = setTimeout(() => save(layout), SAVE_DELAY);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    for (const layout of Object.keys(saveTimers) as Layout[]) {
      clearTimeout(saveTimers[layout]);
      save(layout);
    }
  });
}

export function useLibraryPrefs(layout: Layout): LibraryPrefs {
  return useSyncExternalStore(subscribe, () => getPrefs(layout));
}

let filters: Filters = {};

export function getFilters(): Filters {
  return filters;
}

export function setFilter(id: ColumnId, filter: Filter | null): void {
  const next: Partial<Record<ColumnId, Filter>> = { ...filters };
  if (filter) next[id] = filter;
  else delete next[id];
  filters = next;
  notify();
}

export function clearFilters(): void {
  if (Object.keys(filters).length === 0) return;
  filters = {};
  notify();
}

export function setFilters(next: Filters): void {
  if (next === filters) return;
  filters = next;
  notify();
}

export function useLibraryFilters(): Filters {
  return useSyncExternalStore(subscribe, getFilters);
}

export interface PageBasis {
  readonly collection: Collection;
  readonly query: string;
  readonly filters: Filters;
  readonly sorting: Sorting;
  readonly pageSize: number;
}

export interface PageChoice {
  readonly page: number;
  readonly basis: PageBasis;
}

let pageChoice: PageChoice | null = null;

export function samePageBasis(a: PageBasis, b: PageBasis): boolean {
  return (
    a.collection === b.collection &&
    a.query === b.query &&
    a.filters === b.filters &&
    a.sorting === b.sorting &&
    a.pageSize === b.pageSize
  );
}

export function pageFor(choice: PageChoice | null, basis: PageBasis): number {
  return choice !== null && samePageBasis(choice.basis, basis) ? choice.page : 1;
}

export function setPage(page: number, basis: PageBasis): void {
  if (pageChoice !== null && pageChoice.page === page && samePageBasis(pageChoice.basis, basis)) return;
  pageChoice = { page, basis };
  notify();
}

export function forgetPage(): void {
  if (pageChoice === null) return;
  pageChoice = null;
  notify();
}

export function getPageChoice(): PageChoice | null {
  return pageChoice;
}

export function useLibraryPage(): PageChoice | null {
  return useSyncExternalStore(subscribe, getPageChoice);
}

export interface SelectionChoice {
  readonly books: Selection;
  readonly scope: SelectionScope;
  readonly basis: PageBasis;
  readonly page: number;
}

let selection: SelectionChoice | null = null;

export function selectionFor(choice: SelectionChoice | null, basis: PageBasis, page: number): SelectionChoice | null {
  if (choice === null || !samePageBasis(choice.basis, basis)) return null;
  return choice.scope === "all" || choice.page === page ? choice : null;
}

export function getSelection(): SelectionChoice | null {
  return selection;
}

export function setSelection(books: Selection, basis: PageBasis, page: number, scope: SelectionScope = "page"): void {
  if (books.size === 0) {
    clearSelection();
    return;
  }
  const old = selection;
  if (
    old !== null &&
    old.books === books &&
    old.scope === scope &&
    old.page === page &&
    samePageBasis(old.basis, basis)
  )
    return;
  selection = { books, scope, basis, page };
  notify();
}

export function dropFromSelection(ids: readonly number[]): void {
  if (selection === null) return;
  const books = withoutIds(selection.books, ids);
  if (books === selection.books) return;
  selection = books.size === 0 ? null : { ...selection, books };
  notify();
}

export function clearSelection(): void {
  if (selection === null) return;
  selection = null;
  notify();
}

export function useLibrarySelection(): SelectionChoice | null {
  return useSyncExternalStore(subscribe, getSelection);
}
