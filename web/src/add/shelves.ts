import type { Book } from "@shelfmark/shared";

export function shelvesInUse(books: readonly Pick<Book, "shelf" | "collection" | "createdAt">[]): string[] {
  const latest = new Map<string, string>();
  for (const book of books) {
    if (book.collection !== "owned" || book.shelf === null || book.shelf.trim() === "") continue;
    const seen = latest.get(book.shelf);
    if (seen === undefined || book.createdAt > seen) latest.set(book.shelf, book.createdAt);
  }
  return [...latest.entries()]
    .sort(([a, at], [b, bt]) => (at === bt ? a.localeCompare(b) : at < bt ? 1 : -1))
    .map(([shelf]) => shelf);
}

export function normalizeShelf(input: string): string | null {
  const text = input
    .replace(/\s+/g, " ")
    .replace(/\s*[·•|/>]\s*/g, " · ")
    .replace(/ [-–—] /g, " · ")
    .trim()
    .replace(/^·\s*|\s*·$/g, "")
    .trim();
  return text === "" ? null : text;
}

export function matchShelf(shelf: string, shelves: readonly string[]): string {
  const key = shelf.toLocaleLowerCase();
  return shelves.find((existing) => existing.toLocaleLowerCase() === key) ?? shelf;
}
