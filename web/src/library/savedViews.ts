import type { SavedView, SavedViewState } from "@shelfmark/shared";
import { useSyncExternalStore } from "react";
import { BOOK_COLUMN_ID, type ColumnId } from "./columns";
import { activeFilters, type Filter, type Filters } from "./filters";
import { normalizeOrder, normalizeSorting, type Layout, type LibraryPrefs, type ViewMode } from "./prefs";
import { getFilters, getPrefs, setFilters, updatePrefs } from "./state";

function keptFilter(filter: Filter): Filter {
  switch (filter.kind) {
    case "text":
      return { kind: "text", op: filter.op, text: filter.op === "contains" ? filter.text.trim() : "" };
    case "pick":
      return { kind: "pick", values: [...new Set(filter.values)] };
    case "number":
      return { kind: "number", min: filter.min, max: filter.max };
    case "date":
      return { kind: "date", from: filter.from, to: filter.to };
    case "yesno":
      return { kind: "yesno", value: filter.value };
  }
}

export function keptFilters(filters: Filters): Partial<Record<ColumnId, Filter>> {
  return Object.fromEntries(activeFilters(filters).map(([column, filter]) => [column.id, keptFilter(filter)]));
}

export function shownColumns(prefs: Pick<LibraryPrefs, "columnOrder" | "columnVisibility">): ColumnId[] {
  return prefs.columnOrder.filter((id) => id !== BOOK_COLUMN_ID && prefs.columnVisibility[id]);
}

export function currentViewState(prefs: LibraryPrefs, filters: Filters): SavedViewState {
  return {
    collection: prefs.collection,
    filters: keptFilters(filters),
    sorting: prefs.sorting.map(({ id, desc }) => ({ id, desc })),
    columns: shownColumns(prefs),
  };
}

function sameFilter(a: Filter, b: Filter): boolean {
  if (a.kind === "pick" && b.kind === "pick") {
    const values = new Set(a.values);
    return values.size === new Set(b.values).size && b.values.every((value) => values.has(value));
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

function sameList<T>(a: readonly T[], b: readonly T[], same: (x: T, y: T) => boolean): boolean {
  return (
    a.length === b.length &&
    a.every((x, i) => {
      const y = b[i];
      return y !== undefined && same(x, y);
    })
  );
}

export function sameViewState(
  a: SavedViewState,
  b: SavedViewState,
  { columns = true }: { columns?: boolean } = {},
): boolean {
  if (a.collection !== b.collection) return false;

  const fa = keptFilters(a.filters);
  const fb = keptFilters(b.filters);
  const ids = Object.keys(fa) as ColumnId[];
  if (ids.length !== Object.keys(fb).length) return false;
  for (const id of ids) {
    const x = fa[id];
    const y = fb[id];
    if (!x || !y || !sameFilter(x, y)) return false;
  }

  if (!sameList(normalizeSorting(a.sorting), normalizeSorting(b.sorting), (x, y) => x.id === y.id && x.desc === y.desc))
    return false;
  return !columns || sameList(a.columns, b.columns, (x, y) => x === y);
}

export function matchingView(
  views: readonly SavedView[],
  current: SavedViewState,
  mode: ViewMode,
): SavedView | undefined {
  return views.find((view) => sameViewState(view.state, current, { columns: mode === "table" }));
}

export function updatedViewState(view: SavedView, current: SavedViewState, mode: ViewMode): SavedViewState {
  return mode === "table" ? current : { ...current, columns: view.state.columns };
}

export function prefsWithView(prefs: LibraryPrefs, state: SavedViewState): LibraryPrefs {
  const shown = new Set<ColumnId>(state.columns);
  const columnOrder = normalizeOrder([
    BOOK_COLUMN_ID,
    ...state.columns,
    ...prefs.columnOrder.filter((id) => !shown.has(id)),
  ]);
  const columnVisibility = Object.fromEntries(
    columnOrder.map((id) => [id, id === BOOK_COLUMN_ID || shown.has(id)]),
  ) as LibraryPrefs["columnVisibility"];
  return {
    ...prefs,
    collection: state.collection,
    sorting: normalizeSorting(state.sorting),
    columnOrder,
    columnVisibility,
  };
}

let onViewId: number | null = null;
const listeners = new Set<() => void>();

function setOnView(id: number | null): void {
  if (id === onViewId) return;
  onViewId = id;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLastViewId(): number | null {
  return onViewId;
}

export function useLastViewId(): number | null {
  return useSyncExternalStore(subscribe, getLastViewId);
}

export function rememberView(id: number): void {
  setOnView(id);
}

export function forgetView(id: number): void {
  if (onViewId === id) setOnView(null);
}

export function applyView(layout: Layout, view: SavedView): void {
  updatePrefs(layout, (prefs) => prefsWithView(prefs, view.state));
  setFilters(keptFilters(view.state.filters));
  setOnView(view.id);
}

export function currentStateOf(layout: Layout): SavedViewState {
  return currentViewState(getPrefs(layout), getFilters());
}
