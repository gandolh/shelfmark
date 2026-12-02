export const COVER_TINT_COUNT = 8;

export const TINT_CLASS: readonly string[] = [
  "bg-cover-1-bg text-cover-1-ink",
  "bg-cover-2-bg text-cover-2-ink",
  "bg-cover-3-bg text-cover-3-ink",
  "bg-cover-4-bg text-cover-4-ink",
  "bg-cover-5-bg text-cover-5-ink",
  "bg-cover-6-bg text-cover-6-ink",
  "bg-cover-7-bg text-cover-7-ink",
  "bg-cover-8-bg text-cover-8-ink",
];

export function tintKey(title: string): string {
  return title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
}

export function coverTint(title: string): number {
  let hash = 0x811c9dc5;
  for (const char of tintKey(title)) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) % COVER_TINT_COUNT) + 1;
}

export function authorLine(authors: readonly string[]): string {
  const names = authors.map((name) => name.trim()).filter((name) => name !== "");
  if (names.length <= 2) return names.join(" and ");
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

export const BOOK_PAGE_COVER_SIZES = "(min-width: 768px) 320px, 100vw";

export function coverSizes(width: number | string | undefined): string {
  if (typeof width === "number") return `${width}px`;
  return width === "100%" ? BOOK_PAGE_COVER_SIZES : "100vw";
}
