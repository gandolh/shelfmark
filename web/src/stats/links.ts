import { NO_VALUE, type Filter } from "../library/filters";
import { clearFilters, setFilter } from "../library/state";
import type { ColumnId } from "../library/columns";
import { setSearchQuery } from "../layout/search";
import { LIBRARY, navigate } from "../router";
import { decadeOf, UNKNOWN_YEAR } from "./count";

export interface LibraryFilter {
  column: ColumnId;
  filter: Filter;
}

export const authorFilter = (name: string): LibraryFilter => ({
  column: "authors",
  filter: { kind: "text", op: "contains", text: name },
});
export const languageFilter = (code: string): LibraryFilter => ({
  column: "language",
  filter: { kind: "pick", values: [code === "" ? NO_VALUE : code] },
});
export const statusFilter = (status: string): LibraryFilter => ({
  column: "status",
  filter: { kind: "pick", values: [status] },
});
export const shelfFilter = (shelves: readonly string[]): LibraryFilter => ({
  column: "shelf",
  filter: { kind: "pick", values: shelves.map((s) => (s === "" ? NO_VALUE : s)) },
});

export function decadeFilter(key: string): LibraryFilter | null {
  if (key === UNKNOWN_YEAR) return null;
  const start = decadeOf(Number(key));
  return { column: "year", filter: { kind: "number", min: start, max: start + 9 } };
}

export function openInLibrary({ column, filter }: LibraryFilter): void {
  setSearchQuery("");
  clearFilters();
  setFilter(column, filter);
  navigate(LIBRARY);
}
