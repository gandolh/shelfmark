export const PAGE_SIZES = [10, 25, 50, 100] as const;

export type PageSize = (typeof PAGE_SIZES)[number];

export const DEFAULT_PAGE_SIZE: PageSize = 10;

const SMALLEST_PAGE_SIZE: PageSize = PAGE_SIZES[0];

export function isPageSize(value: unknown): value is PageSize {
  return PAGE_SIZES.includes(value as PageSize);
}

export function pageCount(total: number, size: number): number {
  if (!(size > 0) || !(total > 0)) return 1;
  return Math.ceil(total / size);
}

export function clampPage(page: number, count: number): number {
  const last = Math.max(1, Math.floor(count));
  if (!Number.isFinite(page)) return 1;
  return Math.min(last, Math.max(1, Math.floor(page)));
}

export function pageSlice<T>(rows: readonly T[], page: number, size: number): readonly T[] {
  if (rows.length <= size) return rows;
  const start = (clampPage(page, pageCount(rows.length, size)) - 1) * size;
  return rows.slice(start, start + size);
}

export function pageRange(page: number, size: number, total: number): { first: number; last: number } {
  if (total <= 0) return { first: 0, last: 0 };
  const start = (clampPage(page, pageCount(total, size)) - 1) * size;
  return { first: start + 1, last: Math.min(total, start + size) };
}

export type PageItem = number | "gap";

const SLOTS = 7;

export function pageItems(page: number, count: number): PageItem[] {
  const last = Math.max(1, Math.floor(count));
  const current = clampPage(page, last);
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (last <= SLOTS) return range(1, last);
  if (current <= SLOTS - 3) return [...range(1, SLOTS - 2), "gap", last];
  if (current >= last - (SLOTS - 4)) return [1, "gap", ...range(last - (SLOTS - 3), last)];
  return [1, "gap", current - 1, current, current + 1, "gap", last];
}

export function showsPager(total: number, size: number): boolean {
  return pageCount(total, size) > 1 || total > SMALLEST_PAGE_SIZE;
}
