import type { Collection } from "@shelfmark/shared";
import { BOOK_COLUMN_ID, COLUMNS, columnById, isColumnId, type ColumnId } from "./columns";
import { DEFAULT_PAGE_SIZE, isPageSize, type PageSize } from "./pagination";
import { DEFAULT_SORTING, type SortKey, type Sorting } from "./sort";

export type Layout = "desktop" | "phone";
export type ViewMode = "table" | "covers";

export interface LibraryPrefs {
  collection: Collection;
  view: ViewMode;
  sorting: Sorting;
  columnOrder: readonly ColumnId[];
  columnVisibility: Readonly<Record<ColumnId, boolean>>;
  columnSizing: Readonly<Partial<Record<ColumnId, number>>>;
  pageSize: PageSize;
}

export type PrefsStorage = Pick<Storage, "getItem" | "setItem">;

const MAX_WIDTH = 1200;

export function prefsKey(layout: Layout): string {
  return `shelfmark.library.${layout}`;
}

export function defaultView(layout: Layout): ViewMode {
  return layout === "desktop" ? "table" : "covers";
}

export const DEFAULT_ORDER: readonly ColumnId[] = COLUMNS.map((column) => column.id);

export const DEFAULT_VISIBILITY: Readonly<Record<ColumnId, boolean>> = Object.fromEntries(
  COLUMNS.map((column) => [column.id, column.defaultVisible]),
) as Record<ColumnId, boolean>;

export function defaultPrefs(layout: Layout): LibraryPrefs {
  return {
    collection: "owned",
    view: defaultView(layout),
    sorting: DEFAULT_SORTING,
    columnOrder: DEFAULT_ORDER,
    columnVisibility: DEFAULT_VISIBILITY,
    columnSizing: {},
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeSorting(value: unknown): Sorting {
  if (!Array.isArray(value)) return DEFAULT_SORTING;
  const keys: SortKey[] = [];
  for (const item of value) {
    if (!isRecord(item) || !isColumnId(item.id) || typeof item.desc !== "boolean") continue;
    if (columnById(item.id).showOnly) continue;
    if (keys.some((key) => key.id === item.id)) continue;
    keys.push({ id: item.id, desc: item.desc });
  }
  return keys.length > 0 ? keys : DEFAULT_SORTING;
}

export function mergeColumnOrder(stored: unknown, defaults: readonly ColumnId[] = DEFAULT_ORDER): readonly ColumnId[] {
  const order: ColumnId[] = [BOOK_COLUMN_ID];
  for (const id of Array.isArray(stored) ? stored : []) {
    if (isColumnId(id) && !order.includes(id)) order.push(id);
  }
  defaults.forEach((id, index) => {
    if (order.includes(id)) return;
    let at = 0;
    for (let before = index - 1; before >= 0; before--) {
      const found = order.indexOf(defaults[before] as ColumnId);
      if (found >= 0) {
        at = found + 1;
        break;
      }
    }
    order.splice(at, 0, id);
  });
  return order;
}

export function normalizeOrder(value: unknown): readonly ColumnId[] {
  return mergeColumnOrder(value);
}

export function normalizeVisibility(value: unknown): Readonly<Record<ColumnId, boolean>> {
  const saved = isRecord(value) ? value : {};
  const visibility = { ...DEFAULT_VISIBILITY };
  for (const id of DEFAULT_ORDER) {
    const choice = saved[id];
    if (typeof choice === "boolean") visibility[id] = choice;
  }
  visibility[BOOK_COLUMN_ID] = true;
  return visibility;
}

export function normalizeSizing(value: unknown): Readonly<Partial<Record<ColumnId, number>>> {
  if (!isRecord(value)) return {};
  const sizing: Partial<Record<ColumnId, number>> = {};
  for (const [id, width] of Object.entries(value)) {
    if (!isColumnId(id) || typeof width !== "number" || !Number.isFinite(width)) continue;
    sizing[id] = Math.round(Math.min(MAX_WIDTH, Math.max(columnById(id).minSize, width)));
  }
  return sizing;
}

export function parsePrefs(value: unknown, layout: Layout): LibraryPrefs {
  const saved = isRecord(value) ? value : {};
  return {
    collection: "owned",
    view: saved.view === "table" || saved.view === "covers" ? saved.view : defaultView(layout),
    sorting: normalizeSorting(saved.sorting),
    columnOrder: normalizeOrder(saved.columnOrder),
    columnVisibility: normalizeVisibility(saved.columnVisibility),
    columnSizing: normalizeSizing(saved.columnSizing),
    pageSize: isPageSize(saved.pageSize) ? saved.pageSize : DEFAULT_PAGE_SIZE,
  };
}

export function readPrefs(storage: PrefsStorage | null, layout: Layout): LibraryPrefs {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(prefsKey(layout)) ?? null;
  } catch {
    // Blocked storage (a private window, a policy): the defaults it is.
  }
  if (raw === null) return defaultPrefs(layout);
  try {
    return parsePrefs(JSON.parse(raw), layout);
  } catch {
    return defaultPrefs(layout);
  }
}

export function writePrefs(storage: PrefsStorage | null, layout: Layout, prefs: LibraryPrefs): boolean {
  if (!storage) return false;
  try {
    storage.setItem(prefsKey(layout), JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

export function browserStorage(): PrefsStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
