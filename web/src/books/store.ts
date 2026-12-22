import type { Book, BookBulk, BookBulkResult, BookPatch, BookSave } from "@shelfmark/shared";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { ApiError, booksApi, isApiError } from "../api";
import { authClient } from "../auth/session";
import { clearLibraryCopy, saveLibraryCopy } from "../offline/library";

export type BooksStatus = "loading" | "ready" | "error";

export interface BooksState {
  readonly books: readonly Book[];
  readonly status: BooksStatus;
  readonly error: ApiError | null;
}

export interface BooksSource {
  list(): Promise<Book[]>;
  create(body: BookSave): Promise<Book>;
  patch(id: number, patch: BookPatch): Promise<Book>;
  remove(id: number): Promise<void>;
  bulk(body: BookBulk): Promise<BookBulkResult>;
}

/** A list older than this is loaded again when the page comes back, and before an edit is saved. */
const STALE_MS = 30_000;

type Update = (books: readonly Book[]) => readonly Book[];

const INITIAL: BooksState = { books: [], status: "loading", error: null };

export interface BooksHooks {
  persist?: (books: readonly Book[]) => void;
  forget?: () => void;
}

export function createBooksStore(source: BooksSource, hooks: BooksHooks = {}) {
  let state = INITIAL;
  let loaded = false;
  let loadedAt = 0;
  let started = false;
  let inFlight: Promise<void> | null = null;
  let pending: Update[] = [];
  let generation = 0;
  const listeners = new Set<() => void>();

  function set(next: Partial<BooksState>): void {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  }

  function apply(update: Update): void {
    if (inFlight) pending.push(update);
    set({ books: update(state.books) });
    if (loaded) hooks.persist?.(state.books);
  }

  function load(quietly = false): Promise<void> {
    if (inFlight) return inFlight;
    started = true;
    pending = [];
    const run = generation;
    const askedAt = Date.now();
    if (!loaded) set({ status: "loading", error: null });
    const request = source.list().then(
      (books) => {
        if (run !== generation) return;
        const replayed = pending.reduce<readonly Book[]>((list, update) => update(list), books);
        loaded = true;
        loadedAt = askedAt;
        set({ books: replayed, status: "ready", error: null });
        hooks.persist?.(replayed);
      },
      (error: unknown) => {
        if (run !== generation || quietly) return;
        set({ status: loaded ? "ready" : "error", error: toApiError(error) });
      },
    );
    const tracked: Promise<void> = request.finally(() => {
      if (inFlight !== tracked) return;
      inFlight = null;
      pending = [];
    });
    inFlight = tracked;
    return tracked;
  }

  return {
    getState: (): BooksState => state,

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    ensureLoaded(): void {
      if (!started) void load();
    },

    refresh: (): Promise<void> => load(),

    /** Another device may have changed the library. The list stays meanwhile, and a failed load says nothing. */
    async refreshIfStale(): Promise<readonly Book[]> {
      if (loaded && navigator.onLine && Date.now() - loadedAt > STALE_MS) await load(true);
      return state.books;
    },

    async reload(): Promise<readonly Book[]> {
      // A list asked for before this call can be from before the change the caller knows about.
      await inFlight;
      await load();
      return state.books;
    },

    async create(body: BookSave): Promise<Book> {
      const book = await source.create(body);
      apply((books) => (books.some((b) => b.id === book.id) ? replace(books, book) : [...books, book]));
      return book;
    },

    async patch(id: number, patch: BookPatch): Promise<Book> {
      const book = await source.patch(id, patch);
      apply((books) => replace(books, book));
      return book;
    },

    async remove(id: number): Promise<void> {
      try {
        await source.remove(id);
      } catch (error) {
        if (!isApiError(error, "not_found")) throw error;
      }
      apply((books) => books.filter((b) => b.id !== id));
    },

    async bulk(body: BookBulk): Promise<BookBulkResult> {
      const result = await source.bulk(body);
      if (result.books.length > 0 || result.deleted.length > 0) apply((books) => applyBulk(books, result));
      return result;
    },

    setCover(id: number, updatedAt: string | null): void {
      const hasCover = updatedAt !== null;
      apply((books) =>
        books.map((b) =>
          b.id === id && (b.hasCover !== hasCover || b.coverUpdatedAt !== updatedAt)
            ? { ...b, hasCover, coverUpdatedAt: updatedAt }
            : b,
        ),
      );
    },

    reset(): void {
      generation += 1;
      loaded = false;
      started = false;
      inFlight = null;
      pending = [];
      set(INITIAL);
      hooks.forget?.();
    },
  };
}

export type BooksStore = ReturnType<typeof createBooksStore>;

export interface SessionSource {
  getState(): { status: string };
  subscribe(listener: () => void): () => void;
}

export function resetWhenSignedOut(store: Pick<BooksStore, "reset">, session: SessionSource): () => void {
  let previous = session.getState().status;
  return session.subscribe(() => {
    const status = session.getState().status;
    if (status === "signed_out" && previous !== "signed_out") store.reset();
    previous = status;
  });
}

function replace(books: readonly Book[], book: Book): readonly Book[] {
  return books.map((b) => (b.id === book.id ? book : b));
}

function applyBulk(books: readonly Book[], result: BookBulkResult): readonly Book[] {
  const changed = new Map(result.books.map((book) => [book.id, book]));
  const deleted = new Set(result.deleted);
  return books.flatMap((book) => (deleted.has(book.id) ? [] : [changed.get(book.id) ?? book]));
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError(0, "bad_response", "The books couldn't be loaded.", { cause: error });
}

const store = createBooksStore(booksApi, {
  persist: (books) => void saveLibraryCopy(books),
  forget: () => void clearLibraryCopy(),
});

resetWhenSignedOut(store, authClient());

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void store.refreshIfStale();
  });
}

export interface BooksView extends BooksState {
  refresh: () => Promise<void>;
}

export function useBooks(): BooksView {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  useEffect(() => store.ensureLoaded(), []);
  return useMemo(() => ({ ...state, refresh: store.refresh }), [state]);
}

export function useBook(id: number): { book: Book | undefined; status: BooksStatus; error: ApiError | null } {
  const { books, status, error } = useBooks();
  const book = useMemo(() => books.find((b) => b.id === id), [books, id]);
  return { book, status, error };
}

export function createBook(body: BookSave): Promise<Book> {
  return store.create(body);
}

export function patchBook(id: number, patch: BookPatch): Promise<Book> {
  return store.patch(id, patch);
}

export function deleteBook(id: number): Promise<void> {
  return store.remove(id);
}

export function bulkChangeBooks(body: BookBulk): Promise<BookBulkResult> {
  return store.bulk(body);
}

export function refreshBooks(): Promise<void> {
  return store.refresh();
}

export function freshBooks(): Promise<readonly Book[]> {
  return store.refreshIfStale();
}

export function reloadBooks(): Promise<readonly Book[]> {
  return store.reload();
}

export function coverChanged(id: number, cover: { updatedAt: string } | null): void {
  store.setCover(id, cover?.updatedAt ?? null);
}
