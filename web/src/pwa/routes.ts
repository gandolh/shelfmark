import { API_BASE } from "../base";

export function isApiPath(pathname: string): boolean {
  return pathname === API_BASE || pathname.startsWith(`${API_BASE}/`);
}

export function isCoverPath(pathname: string): boolean {
  return new RegExp(`^${API_BASE}/api/books/\\d+/cover$`).test(pathname);
}

export const COVER_CACHE = { name: "shelfmark-covers", maxEntries: 1000, maxAgeSeconds: 30 * 24 * 60 * 60 } as const;
