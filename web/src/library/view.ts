import type { Book, Collection } from "@shelfmark/shared";
import { useDeferredValue, useEffect, useMemo } from "react";
import { useBooks } from "../books/store";
import { useSearchQuery } from "../layout/search";
import type { ColumnId, LibraryColumn } from "./columns";
import { applyFilters, compileView, type Filters } from "./filters";
import { clampPage, DEFAULT_PAGE_SIZE, pageCount, pageSlice, type PageSize } from "./pagination";
import type { Layout } from "./prefs";
import { warmSearch } from "./search";
import { sortBooks, type Sorting } from "./sort";
import {
  forgetPage,
  pageFor,
  samePageBasis,
  useLibraryFilters,
  useLibraryPage,
  useLibraryPrefs,
  type PageBasis,
} from "./state";

export interface LibraryView {
  collection: Collection;
  counts: Readonly<Record<Collection, number>>;
  books: readonly Book[];
  total: number;
  rows: readonly Book[];
  page: number;
  pageCount: number;
  pageSize: PageSize;
  pageRows: readonly Book[];
  pageBasis: PageBasis;
  sorting: Sorting;
  filters: Filters;
  query: string;
  narrowed: boolean;
}

export interface ViewState {
  collection: Collection;
  query: string;
  filters: Filters;
  sorting: Sorting;
  pageSize?: PageSize;
  page?: number;
}

export function booksIn(books: readonly Book[], collection: Collection): readonly Book[] {
  return books.filter((book) => book.collection === collection);
}

const WISHLIST_EMPTY: ReadonlySet<ColumnId> = new Set<ColumnId>(["shelf", "condition", "acquiredOn", "acquiredFrom"]);

export function columnApplies(id: ColumnId, collection: Collection): boolean {
  return collection === "owned" || !WISHLIST_EMPTY.has(id);
}

export function columnsIn(collection: Collection, columns: readonly LibraryColumn[]): readonly LibraryColumn[] {
  return columns.filter((column) => columnApplies(column.id, collection));
}

export function collectionCounts(books: readonly Book[]): Record<Collection, number> {
  const counts: Record<Collection, number> = { owned: 0, wishlist: 0 };
  for (const book of books) counts[book.collection] += 1;
  return counts;
}

export function deriveView(books: readonly Book[], state: ViewState): LibraryView {
  const inCollection = booksIn(books, state.collection);
  const sorted = sortBooks(inCollection, state.sorting);
  const rows = applyFilters(sorted, state.filters, state.query);
  const pageSize = state.pageSize ?? DEFAULT_PAGE_SIZE;
  const pages = pageCount(rows.length, pageSize);
  const page = clampPage(state.page ?? 1, pages);
  return {
    collection: state.collection,
    counts: collectionCounts(books),
    books: inCollection,
    total: inCollection.length,
    rows,
    page,
    pageCount: pages,
    pageSize,
    pageRows: pageSlice(rows, page, pageSize),
    pageBasis: {
      collection: state.collection,
      query: state.query,
      filters: state.filters,
      sorting: state.sorting,
      pageSize,
    },
    sorting: state.sorting,
    filters: state.filters,
    query: state.query,
    narrowed: compileView(state.filters, state.query) !== null,
  };
}

export function useLibraryView(layout: Layout): LibraryView {
  const { books } = useBooks();
  const prefs = useLibraryPrefs(layout);
  const filters = useLibraryFilters();
  const query = useDeferredValue(useSearchQuery());

  const collection: Collection = "owned";
  const counts = useMemo(() => collectionCounts(books), [books]);
  const inCollection = useMemo(() => booksIn(books, collection), [books, collection]);
  useEffect(() => warmSearch(inCollection), [inCollection]);
  const sorted = useMemo(() => sortBooks(inCollection, prefs.sorting), [inCollection, prefs.sorting]);
  const rows = useMemo(() => applyFilters(sorted, filters, query), [sorted, filters, query]);

  const { pageSize, sorting } = prefs;
  const pageBasis = useMemo<PageBasis>(
    () => ({ collection, query, filters, sorting, pageSize }),
    [collection, query, filters, sorting, pageSize],
  );
  const choice = useLibraryPage();
  useEffect(() => {
    if (choice !== null && !samePageBasis(choice.basis, pageBasis)) forgetPage();
  }, [choice, pageBasis]);
  const pages = pageCount(rows.length, pageSize);
  const page = clampPage(pageFor(choice, pageBasis), pages);
  const pageRows = useMemo(() => pageSlice(rows, page, pageSize), [rows, page, pageSize]);

  return useMemo(
    () => ({
      collection,
      counts,
      books: inCollection,
      total: inCollection.length,
      rows,
      page,
      pageCount: pages,
      pageSize,
      pageRows,
      pageBasis,
      sorting,
      filters,
      query,
      narrowed: compileView(filters, query) !== null,
    }),
    [collection, counts, inCollection, rows, page, pages, pageSize, pageRows, pageBasis, sorting, filters, query],
  );
}
