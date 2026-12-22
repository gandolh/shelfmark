import type { Book, Collection } from "@shelfmark/shared";
import { deviceMark } from "../auth/device";
import { inOrder, inStore, STORES } from "./db";

export interface OfflineBook {
  isbn13: string;
  title: string;
  shelf: string | null;
  collection: Collection;
}

export interface LibraryCopy {
  savedAt: string;
  books: OfflineBook[];
}

export type OfflineAnswer =
  | { kind: "owned"; copies: OfflineBook[]; savedAt: string }
  | { kind: "wishlisted"; copies: OfflineBook[]; savedAt: string }
  | { kind: "absent"; savedAt: string };

export function copyOf(books: readonly Book[], now: Date = new Date()): LibraryCopy {
  const kept: OfflineBook[] = [];
  for (const book of books) {
    if (book.isbn13 === null) continue;
    kept.push({ isbn13: book.isbn13, title: book.title, shelf: book.shelf, collection: book.collection });
  }
  return { savedAt: now.toISOString(), books: kept };
}

export function answerFor(copy: LibraryCopy, isbn13: string): OfflineAnswer {
  const matches = copy.books.filter((book) => book.isbn13 === isbn13);
  const owned = matches.filter((book) => book.collection === "owned");
  if (owned.length > 0) return { kind: "owned", copies: owned, savedAt: copy.savedAt };
  const wished = matches.filter((book) => book.collection === "wishlist");
  if (wished.length > 0) return { kind: "wishlisted", copies: wished, savedAt: copy.savedAt };
  return { kind: "absent", savedAt: copy.savedAt };
}

const KEY = "copy";

/** The copy with the device's mark that its list was asked under. */
type StoredCopy = LibraryCopy & { mark?: string };

export function saveLibraryCopy(books: readonly Book[], mark: string): Promise<boolean> {
  const copy: StoredCopy = { ...copyOf(books), mark };
  return inOrder(() => inStore(STORES.library, "readwrite", (store) => store.put(copy, KEY))).then(
    () => true,
    () => false,
  );
}

/** Null too for a copy from another sign-in, also one that was saved after a sign-out or couldn't be deleted. */
export function loadLibraryCopy(): Promise<LibraryCopy | null> {
  return inOrder(() => inStore<StoredCopy | undefined>(STORES.library, "readonly", (store) => store.get(KEY))).then(
    (copy) => (copy?.mark !== undefined && copy.mark === deviceMark() ? copy : null),
    () => null,
  );
}

export function clearLibraryCopy(): Promise<void> {
  return inOrder(() => inStore(STORES.library, "readwrite", (store) => store.clear())).then(
    () => undefined,
    () => undefined,
  );
}
