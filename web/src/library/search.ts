import type { Book } from "@shelfmark/shared";

export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function compactIsbn(text: string): string {
  return text.replace(/[\s\-‐‑–]/g, "");
}

const haystacks = new WeakMap<Book, string>();

export function haystack(book: Book): string {
  let text = haystacks.get(book);
  if (text === undefined) {
    text = fold(
      [
        book.title,
        book.subtitle,
        book.authors.join("\n"),
        book.publisher,
        book.series,
        book.isbn13,
        book.tags.join("\n"),
        book.notes,
      ]
        .filter((part): part is string => part !== null && part !== "")
        .join("\n"),
    );
    haystacks.set(book, text);
  }
  return text;
}

export function warmSearch(books: readonly Book[]): () => void {
  const run = () => {
    for (const book of books) haystack(book);
  };
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(run, { timeout: 2000 });
    return () => cancelIdleCallback(handle);
  }
  const timer = setTimeout(run, 200);
  return () => clearTimeout(timer);
}

export function compileSearch(query: string): ((book: Book) => boolean) | null {
  const words = fold(query)
    .split(/\s+/)
    .filter((word) => word !== "");
  if (words.length === 0) return null;
  const digits = compactIsbn(query);
  const isbnQuery = /^\d{3,}$/.test(digits) ? digits : null;
  return (book) => {
    if (isbnQuery !== null && book.isbn13?.includes(isbnQuery)) return true;
    const text = haystack(book);
    return words.every((word) => text.includes(word));
  };
}

export function searchBooks(books: readonly Book[], query: string): readonly Book[] {
  const matches = compileSearch(query);
  return matches ? books.filter(matches) : books;
}
