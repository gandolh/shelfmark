import type { Book, BookBulk, BookCreate, BookPatch } from "@shelfmark/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { createBooksStore, resetWhenSignedOut, type BooksSource } from "./store";

function makeBook(id: number, title: string, extra: Partial<Book> = {}): Book {
  return {
    id,
    isbn13: null,
    barcode: null,
    title,
    subtitle: null,
    authors: [],
    authorSort: null,
    publisher: null,
    publishedYear: null,
    pages: null,
    language: null,
    series: null,
    seriesNumber: null,
    description: null,
    subjects: [],
    collection: "owned",
    format: null,
    condition: null,
    shelf: null,
    signed: false,
    status: "unread",
    rating: null,
    notes: null,
    acquiredOn: null,
    acquiredFrom: null,
    priceMinor: null,
    currency: "RON",
    metadataSource: "manual",
    tags: [],
    readers: [],
    hasCover: false,
    coverUpdatedAt: null,
    createdAt: "2026-10-14T09:00:00.000Z",
    updatedAt: "2026-10-14T09:00:00.000Z",
    ...extra,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeSource(initial: Book[] = []) {
  let rows = [...initial];
  let nextId = Math.max(0, ...initial.map((b) => b.id)) + 1;
  const lists: ReturnType<typeof deferred<Book[]>>[] = [];
  const source = {
    list: vi.fn(() => {
      const answer = deferred<Book[]>();
      lists.push(answer);
      return answer.promise;
    }),
    create: vi.fn(async (body: BookCreate) => {
      const book = makeBook(nextId++, body.title);
      rows.push(book);
      return book;
    }),
    patch: vi.fn(async (id: number, patch: BookPatch) => {
      const found = rows.find((b) => b.id === id);
      if (!found) throw new ApiError(404, "not_found", "There is no such book.");
      const book = { ...found, ...(patch as Partial<Book>) };
      rows = rows.map((b) => (b.id === id ? book : b));
      return book;
    }),
    remove: vi.fn(async (id: number) => {
      if (!rows.some((b) => b.id === id)) throw new ApiError(404, "not_found", "There is no such book.");
      rows = rows.filter((b) => b.id !== id);
    }),
    bulk: vi.fn(async ({ ids, change }: BookBulk) => {
      const named = ids.map((id) => rows.find((b) => b.id === id));
      if (named.some((b) => b === undefined))
        throw new ApiError(400, "validation", "ids: There is no book 9, so nothing was changed.");
      const found = named as Book[];
      if (change.kind === "delete") {
        rows = rows.filter((b) => !ids.includes(b.id));
        return { books: [], deleted: [...ids], skipped: [] };
      }
      const skipped = change.kind === "shelf" ? found.filter((b) => b.collection !== "owned").map((b) => b.id) : [];
      const books = found
        .filter((b) => !skipped.includes(b.id))
        .map((b) =>
          change.kind === "shelf"
            ? { ...b, shelf: change.shelf }
            : change.kind === "status"
              ? { ...b, status: change.status }
              : b,
        );
      rows = rows.map((b) => books.find((x) => x.id === b.id) ?? b);
      return { books, deleted: [], skipped };
    }),
  } satisfies BooksSource;
  return {
    source,
    answerList: async (books: Book[] = rows) => {
      lists.shift()?.resolve([...books]);
      await flush();
    },
    failList: async (error: unknown) => {
      lists.shift()?.reject(error);
      await flush();
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const titles = (books: readonly Book[]) => books.map((b) => b.title);

describe("loading", () => {
  it("fetches once per session, however often it is asked", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    expect(store.getState().status).toBe("loading");

    store.ensureLoaded();
    store.ensureLoaded();
    await server.answerList();
    store.ensureLoaded();

    expect(server.source.list).toHaveBeenCalledTimes(1);
    expect(store.getState()).toMatchObject({ status: "ready", error: null });
    expect(titles(store.getState().books)).toEqual(["Solenoid"]);
  });

  it("fetches again on refresh, sharing one request between callers", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.answerList();

    const first = store.refresh();
    const second = store.refresh();
    expect(first).toBe(second);
    expect(store.getState().status).toBe("ready");
    await server.answerList([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);
    await first;

    expect(server.source.list).toHaveBeenCalledTimes(2);
    expect(titles(store.getState().books)).toEqual(["Solenoid", "Orbitor"]);
  });

  it("reloads with a list asked for after the call, not one already on its way", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();

    const reloaded = store.reload();
    await server.answerList([makeBook(1, "Solenoid")]);
    await flush();
    await server.answerList([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);

    expect(titles(await reloaded)).toEqual(["Solenoid", "Orbitor"]);
  });

  it("reports a failed first load, and a retry recovers", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.failList(new ApiError(0, "network", "Shelfmark can't be reached."));

    expect(store.getState()).toMatchObject({ status: "error", books: [] });
    expect(store.getState().error?.code).toBe("network");

    const retry = store.refresh();
    expect(store.getState()).toMatchObject({ status: "loading", error: null });
    await server.answerList();
    await retry;
    expect(store.getState().status).toBe("ready");
  });

  it("keeps the list when a refresh fails, and says why", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.answerList();

    void store.refresh();
    await server.failList(new ApiError(500, "internal", "Something broke."));
    expect(store.getState().status).toBe("ready");
    expect(titles(store.getState().books)).toEqual(["Solenoid"]);
    expect(store.getState().error?.code).toBe("internal");
  });

  it("turns a stray failure into an ApiError", async () => {
    const server = fakeSource();
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.failList(new Error("boom"));
    expect(store.getState().error).toBeInstanceOf(ApiError);
  });

  it("tells subscribers about each change until they leave", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    const heard = vi.fn();
    const leave = store.subscribe(heard);
    store.ensureLoaded();
    await server.answerList();
    expect(heard).toHaveBeenCalled();
    heard.mockClear();
    leave();
    await store.create({ title: "Orbitor" });
    expect(heard).not.toHaveBeenCalled();
  });
});

describe("changes", () => {
  async function loadedStore(books: Book[]) {
    const server = fakeSource(books);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.answerList();
    return { server, store };
  }

  it("adds a new book at the end, without fetching the list again", async () => {
    const { server, store } = await loadedStore([makeBook(1, "Solenoid")]);
    const created = await store.create({ title: "Orbitor" });
    expect(created.id).toBe(2);
    expect(titles(store.getState().books)).toEqual(["Solenoid", "Orbitor"]);
    expect(server.source.list).toHaveBeenCalledTimes(1);
  });

  it("replaces a patched book in place", async () => {
    const { store } = await loadedStore([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);
    const before = store.getState().books;
    await store.patch(1, { status: "reading" });
    const after = store.getState().books;
    expect(after.map((b) => [b.id, b.status])).toEqual([
      [1, "reading"],
      [2, "unread"],
    ]);
    expect(after[1]).toBe(before[1]);
  });

  it("takes a deleted book out, and counts one already gone as deleted", async () => {
    const { server, store } = await loadedStore([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);
    await store.remove(1);
    expect(titles(store.getState().books)).toEqual(["Orbitor"]);

    await server.source.remove(2);
    await expect(store.remove(2)).resolves.toBeUndefined();
    expect(store.getState().books).toEqual([]);
  });

  it("updates a book's cover in place: stored, replaced, removed", async () => {
    const { server, store } = await loadedStore([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);
    const before = store.getState().books;
    const cover = (b: Book | undefined) => [b?.hasCover, b?.coverUpdatedAt];

    store.setCover(1, "2026-10-15T08:00:00.000Z");
    expect(store.getState().books.map(cover)).toEqual([
      [true, "2026-10-15T08:00:00.000Z"],
      [false, null],
    ]);
    expect(store.getState().books[1]).toBe(before[1]);

    store.setCover(1, "2026-10-15T08:05:00.000Z");
    expect(cover(store.getState().books[0])).toEqual([true, "2026-10-15T08:05:00.000Z"]);

    store.setCover(1, null);
    expect(cover(store.getState().books[0])).toEqual([false, null]);
    expect(server.source.list).toHaveBeenCalledTimes(1);
  });

  it("replays a cover change made while the list was loading onto the answer", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    store.setCover(1, "2026-10-15T08:00:00.000Z");
    await server.answerList([makeBook(1, "Solenoid")]);
    expect(store.getState().books[0]).toMatchObject({ hasCover: true, coverUpdatedAt: "2026-10-15T08:00:00.000Z" });
  });

  it("leaves the list alone when a change fails", async () => {
    const { store } = await loadedStore([makeBook(1, "Solenoid")]);
    await expect(store.patch(9, { status: "read" })).rejects.toMatchObject({ code: "not_found" });
    expect(titles(store.getState().books)).toEqual(["Solenoid"]);
  });

  it("replays a change saved while the list was loading onto the answer", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    const stale = [makeBook(1, "Solenoid")];

    await store.create({ title: "Orbitor" });
    await store.patch(1, { status: "read" });
    await server.answerList(stale);

    const books = store.getState().books;
    expect(books.map((b) => [b.title, b.status])).toEqual([
      ["Solenoid", "read"],
      ["Orbitor", "unread"],
    ]);
  });

  it("applies a bulk change in place: changed books replaced, the rest untouched", async () => {
    const { store } = await loadedStore([
      makeBook(1, "Solenoid", { shelf: "Living room · A1" }),
      makeBook(2, "Orbitor", { collection: "wishlist" }),
      makeBook(3, "Nostalgia", { shelf: "Living room · A1" }),
    ]);
    const before = store.getState().books;
    const result = await store.bulk({ ids: [1, 2], change: { kind: "shelf", shelf: "Bedroom · B1" } });
    expect(result.skipped).toEqual([2]);
    const after = store.getState().books;
    expect(after.map((b) => [b.id, b.shelf])).toEqual([
      [1, "Bedroom · B1"],
      [2, null],
      [3, "Living room · A1"],
    ]);
    expect(after[1]).toBe(before[1]);
    expect(after[2]).toBe(before[2]);
  });

  it("takes the books a bulk delete answers out of the list", async () => {
    const { server, store } = await loadedStore([
      makeBook(1, "Solenoid"),
      makeBook(2, "Orbitor"),
      makeBook(3, "Nostalgia"),
    ]);
    await store.bulk({ ids: [3, 1], change: { kind: "delete" } });
    expect(titles(store.getState().books)).toEqual(["Orbitor"]);
    expect(server.source.list).toHaveBeenCalledTimes(1);
  });

  it("leaves the list alone when a bulk change fails", async () => {
    const { store } = await loadedStore([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);
    const before = store.getState().books;
    await expect(store.bulk({ ids: [1, 9], change: { kind: "delete" } })).rejects.toMatchObject({ code: "validation" });
    expect(store.getState().books).toBe(before);
  });

  it("replays a bulk change saved while the list was loading onto the answer", async () => {
    const server = fakeSource([makeBook(1, "Solenoid"), makeBook(2, "Orbitor")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    const stale = [makeBook(1, "Solenoid"), makeBook(2, "Orbitor")];
    await store.bulk({ ids: [1, 2], change: { kind: "status", status: "read" } });
    await store.bulk({ ids: [2], change: { kind: "delete" } });
    await server.answerList(stale);
    expect(store.getState().books.map((b) => [b.title, b.status])).toEqual([["Solenoid", "read"]]);
  });

  it("doesn't add a book twice when the answer already has it", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await store.create({ title: "Orbitor" });
    await server.answerList();
    expect(titles(store.getState().books)).toEqual(["Solenoid", "Orbitor"]);
  });
});

describe("reset (signed out)", () => {
  it("forgets the list, drops a fetch still in flight, and fetches afresh next time", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    store.reset();
    await server.answerList();
    expect(store.getState()).toMatchObject({ status: "loading", books: [] });

    store.ensureLoaded();
    expect(server.source.list).toHaveBeenCalledTimes(2);
    await server.answerList();
    expect(store.getState().status).toBe("ready");
  });
});

describe("resetWhenSignedOut", () => {
  function fakeSession(status: string) {
    const listeners = new Set<() => void>();
    return {
      getState: () => ({ status }),
      subscribe(listener: () => void) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      move(next: string) {
        status = next;
        for (const listener of listeners) listener();
      },
    };
  }

  it("keeps the list through a 401 the session survives", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    const session = fakeSession("signed_in");
    resetWhenSignedOut(store, session);
    store.ensureLoaded();
    await server.answerList();

    session.move("signed_in");
    expect(store.getState()).toMatchObject({ status: "ready" });
    expect(titles(store.getState().books)).toEqual(["Solenoid"]);
  });

  it("forgets the list once the session ends, and the next session fetches its own", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    const session = fakeSession("signed_in");
    const stop = resetWhenSignedOut(store, session);
    store.ensureLoaded();
    await server.answerList();

    session.move("signed_out");
    expect(store.getState()).toMatchObject({ status: "loading", books: [] });

    session.move("signed_in");
    store.ensureLoaded();
    await server.answerList();
    expect(store.getState().status).toBe("ready");
    expect(server.source.list).toHaveBeenCalledTimes(2);

    stop();
    session.move("signed_out");
    expect(store.getState().status).toBe("ready");
  });

  it("resets once per sign-out, not on every word from a signed-out session", () => {
    const server = fakeSource();
    const store = createBooksStore(server.source);
    const session = fakeSession("loading");
    resetWhenSignedOut(store, session);
    const heard = vi.fn();
    store.subscribe(heard);
    session.move("signed_out");
    session.move("signed_out");
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe("the offline copy hooks", () => {
  it("persists the list after a fetch and after each change, never before the first fetch", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const persist = vi.fn();
    const store = createBooksStore(server.source, { persist });

    store.ensureLoaded();
    expect(persist).not.toHaveBeenCalled();
    await server.answerList();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(titles(persist.mock.calls[0]![0])).toEqual(["Solenoid"]);

    await store.create({ title: "Orbitor", shelf: null, status: "unread" });
    expect(persist).toHaveBeenCalledTimes(2);
    expect(titles(persist.mock.calls[1]![0])).toEqual(["Solenoid", "Orbitor"]);
  });
});

describe("coming back to a list loaded a while ago", () => {
  const LOADED = new Date("2026-10-14T09:00:00.000Z").getTime();
  const later = (seconds: number) => vi.setSystemTime(LOADED + seconds * 1000);
  const phone = { onLine: true };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    later(0);
    phone.onLine = true;
    vi.stubGlobal("navigator", phone);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function loadedStore() {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.answerList();
    return { server, store };
  }

  const both = () => [makeBook(1, "Solenoid"), makeBook(2, "Orbitor")];

  it("doesn't ask after 10 seconds", async () => {
    const { server, store } = await loadedStore();
    later(10);
    await store.refreshIfStale();
    expect(server.source.list).toHaveBeenCalledTimes(1);
  });

  it("asks after 40 seconds, with the old list on screen until the answer", async () => {
    const { server, store } = await loadedStore();
    later(40);
    const fresh = store.refreshIfStale();
    expect(store.getState()).toMatchObject({ status: "ready" });
    expect(titles(store.getState().books)).toEqual(["Solenoid"]);

    await server.answerList(both());
    expect(titles(await fresh)).toEqual(["Solenoid", "Orbitor"]);
  });

  it("doesn't ask without a network", async () => {
    const { server, store } = await loadedStore();
    later(40);
    phone.onLine = false;
    await store.refreshIfStale();
    expect(server.source.list).toHaveBeenCalledTimes(1);
  });

  it("changes nothing when the load fails, and asks again the next time", async () => {
    const { server, store } = await loadedStore();
    later(40);
    const before = store.getState();
    const fresh = store.refreshIfStale();
    await server.failList(new ApiError(500, "internal", "Something broke."));
    await fresh;
    expect(store.getState()).toBe(before);

    void store.refreshIfStale();
    expect(server.source.list).toHaveBeenCalledTimes(3);
  });

  it("leaves a first load alone while it runs", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    later(40);
    await store.refreshIfStale();
    expect(server.source.list).toHaveBeenCalledTimes(1);
    expect(store.getState().status).toBe("loading");
  });

  it("tries a first load that failed again, whatever its age", async () => {
    const server = fakeSource([makeBook(1, "Solenoid")]);
    const store = createBooksStore(server.source);
    store.ensureLoaded();
    await server.failList(new ApiError(502, "bad_response", "Shelfmark isn't answering right now."));

    const again = store.refreshIfStale();
    await server.answerList();
    expect(titles(await again)).toEqual(["Solenoid"]);
    expect(store.getState()).toMatchObject({ status: "ready", error: null });
  });

  it("is what a page that becomes visible does", async () => {
    let requests = 0;
    vi.stubGlobal("fetch", async () => {
      requests += 1;
      return Response.json({ books: [] });
    });
    const page = Object.assign(new EventTarget(), { visibilityState: "hidden" });
    vi.stubGlobal("document", page);
    vi.resetModules();
    const { refreshBooks } = await import("./store");
    await refreshBooks();
    later(40);

    page.dispatchEvent(new Event("visibilitychange"));
    expect(requests).toBe(1);
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(requests).toBe(2);
  });
});
