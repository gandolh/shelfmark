import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screenFor } from "./AuthGate";
import type { DeviceFacts } from "./session";

// The dialog sets the theme on a document that these tests don't have.
vi.mock("../account/ThemeDialog", () => ({ openTheme: () => undefined }));

const HOBBIT = "9780547928227";
const SESSION = "/shelfmark-api/auth/session";
const LOGOUT = "/shelfmark-api/auth/logout";
const BOOKS = "/shelfmark-api/api/books";

describe("screenFor", () => {
  const facts = (some: Partial<DeviceFacts> = {}): DeviceFacts => ({
    waited: false,
    mark: "2026-10-14",
    signingOut: null,
    keptForWard: false,
    hasCopy: true,
    open: false,
    usingCopy: false,
    ...some,
  });

  it("follows the session's answer, whatever the device has", () => {
    for (const some of [facts(), facts({ mark: null, hasCopy: false }), facts({ waited: true, open: true })]) {
      expect(screenFor("signed_in", some)).toBe("app");
      expect(screenFor("signed_out", some)).toBe("login");
    }
  });

  it("opens the app on a copy and a mark once the session failed or took five seconds", () => {
    expect(screenFor("error", facts())).toBe("app");
    expect(screenFor("loading", facts({ waited: true }))).toBe("app");
    expect(screenFor("loading", facts())).toBe("loading");
  });

  it("keeps the closed screens without a mark, also with a copy and on a page that was open", () => {
    expect(screenFor("error", facts({ mark: null }))).toBe("unreachable");
    expect(screenFor("error", facts({ mark: null, open: true }))).toBe("unreachable");
    expect(screenFor("loading", facts({ mark: null, waited: true }))).toBe("loading");
  });

  it("keeps the closed screens without a copy, and waits while it is looked for", () => {
    expect(screenFor("error", facts({ hasCopy: false }))).toBe("unreachable");
    expect(screenFor("loading", facts({ hasCopy: false, waited: true }))).toBe("loading");
    expect(screenFor("error", facts({ hasCopy: undefined }))).toBe("loading");
  });

  it("leaves a page that is open as it is when a later check fails, before the copy was looked for", () => {
    expect(screenFor("error", facts({ open: true, hasCopy: undefined }))).toBe("app");
    expect(screenFor("error", facts({ open: true, hasCopy: false }))).toBe("app");
  });
});

/** IndexedDB for one record, shared by the tabs of a device. */
function createDisk() {
  const disk = { copy: undefined as { books: { title: string }[] } | undefined, refusesToDelete: false, open };
  function open() {
    const store = {
      get: () => ({ result: disk.copy }),
      put: (value: typeof disk.copy) => {
        disk.copy = value;
        return { result: undefined };
      },
      clear: () => {
        if (disk.refusesToDelete) throw new DOMException("The disk is full.", "QuotaExceededError");
        disk.copy = undefined;
        return { result: undefined };
      },
    };
    const transaction = () => {
      const tx = { objectStore: () => store, oncomplete: () => undefined };
      queueMicrotask(() => tx.oncomplete());
      return tx;
    };
    const request = { result: { transaction, close: () => undefined }, onsuccess: () => undefined };
    queueMicrotask(() => request.onsuccess());
    return request;
  }
  return disk;
}

function createStorage() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

type Weather = "fine" | "no network" | "502" | "no answer";

function createServer() {
  const server = {
    weather: "fine" as Weather,
    signedIn: true,
    asked: [] as string[],
    /** Runs when a request reaches the server, before it is answered. */
    onRequest: (_url: string) => undefined as unknown,
    /** Holds the answers to this path back, once the server has made them. */
    slow: { url: "", until: Promise.resolve() },
    fetch: async (url: string, init: RequestInit = {}): Promise<Response> => {
      server.asked.push(url);
      server.onRequest(url);
      const answer = reply(url);
      const stopped = new Promise<never>((_, reject) =>
        init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))),
      );
      if (server.slow.url === url) await Promise.race([server.slow.until, stopped]);
      return Promise.race([answer, stopped]);
    },
    count: (url: string) => server.asked.filter((asked) => asked === url).length,
  };

  async function reply(url: string): Promise<Response> {
    if (server.weather === "no network") throw new TypeError("Failed to fetch");
    if (server.weather === "502") return new Response("<h1>Bad gateway</h1>", { status: 502 });
    if (server.weather === "no answer") return new Promise(() => undefined);
    const ward = { enabled: false, linked: false };
    if (url === LOGOUT) {
      server.signedIn = false;
      return new Response(null, { status: 204 });
    }
    if (url === SESSION) {
      return Response.json(
        server.signedIn
          ? { user: { id: "1", username: "ana" }, session: { method: "password" }, ward }
          : { user: null, session: null, ward },
      );
    }
    if (!server.signedIn) return Response.json({ error: "unauthorized" }, { status: 401 });
    return Response.json({ books: [BOOK] });
  }

  return server;
}

const BOOK = {
  id: 1,
  isbn13: HOBBIT,
  barcode: null,
  title: "The Hobbit",
  subtitle: null,
  authors: ["J. R. R. Tolkien"],
  authorSort: null,
  publisher: null,
  publishedYear: null,
  pages: null,
  language: "en",
  series: null,
  seriesNumber: null,
  description: null,
  subjects: [],
  collection: "owned",
  format: null,
  condition: null,
  shelf: "Study",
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
};

describe("a page and the session", () => {
  let server: ReturnType<typeof createServer>;
  let disk: ReturnType<typeof createDisk>;

  beforeEach(() => {
    vi.useFakeTimers();
    server = createServer();
    disk = createDisk();
    vi.stubGlobal("fetch", server.fetch);
    vi.stubGlobal("indexedDB", disk);
    vi.stubGlobal("localStorage", createStorage());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const settle = () => vi.advanceTimersByTimeAsync(0);
  const seconds = (n: number) => vi.advanceTimersByTimeAsync(n * 1000);

  /** A tab is a fresh copy of the modules with a window of its own. The device's storage is shared. */
  async function openTab() {
    vi.resetModules();
    const reload = vi.fn();
    const window = Object.assign(new EventTarget(), { location: { reload, replace: () => undefined } });
    const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("window", window);
    vi.stubGlobal("document", document);
    const session = await import("./session");
    const gate = await import("./AuthGate");
    const { refreshBooks } = await import("../books/store");
    const { signOut } = await import("../account/actions");
    const { apiRequest } = await import("../api");
    session.authClient().ensureLoaded();
    await settle();
    return {
      screen: () => gate.screenFor(session.authClient().getState().status, session.deviceFacts()),
      askSession: session.askSession,
      loadBooks: refreshBooks,
      signOut,
      apiRequest,
      reload,
      comeBack: async () => {
        document.dispatchEvent(new Event("visibilitychange"));
        await settle();
      },
      networkReturns: async () => {
        window.dispatchEvent(new Event("online"));
        await settle();
      },
      hearAnotherTab: () => {
        vi.stubGlobal("window", window);
        window.dispatchEvent(new Event("storage"));
      },
    };
  }

  async function visitWithBooks() {
    const tab = await openTab();
    await tab.loadBooks();
    await settle();
    expect(disk.copy?.books.map((book) => book.title)).toEqual(["The Hobbit"]);
    return tab;
  }

  async function openedIn(weather: Weather) {
    server.weather = weather;
    const tab = await openTab();
    await seconds(weather === "no answer" ? 5 : 0);
    return tab;
  }

  describe("that doesn't answer", () => {
    it.each(["no network", "502", "no answer"] as const)("opens on this person's copy: %s", async (weather) => {
      await visitWithBooks();
      expect((await openedIn(weather)).screen()).toBe("app");
    });

    it("waits five seconds, and still uses the answer that comes later", async () => {
      await visitWithBooks();
      let answer: () => void = () => undefined;
      server.slow = { url: SESSION, until: new Promise((done) => (answer = done)) };
      const tab = await openTab();
      await seconds(4.9);
      expect(tab.screen()).toBe("loading");
      await seconds(0.1);
      expect(tab.screen()).toBe("app");
      await expect(tab.apiRequest("/api/books")).rejects.toMatchObject({ code: "network" });

      await seconds(7);
      answer();
      await settle();
      await expect(tab.apiRequest("/api/books")).resolves.toBeUndefined();
      expect(server.count(SESSION)).toBe(2);
    });

    it("shows the login page when the late answer is that nobody is signed in, and takes the copy away", async () => {
      await visitWithBooks();
      const tab = await openedIn("no network");
      server.weather = "fine";
      server.signedIn = false;
      await tab.networkReturns();
      expect(tab.screen()).toBe("login");
      expect(disk.copy).toBeUndefined();
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });

    it("stays closed on a device where nobody signed in", async () => {
      expect((await openedIn("no network")).screen()).toBe("unreachable");
      expect((await openedIn("no answer")).screen()).toBe("loading");
    });

    it("stays closed when the browser keeps no local storage", async () => {
      vi.stubGlobal("localStorage", undefined);
      await (await openTab()).loadBooks();
      await settle();
      expect(disk.copy).toBeUndefined();
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });
  });

  describe("asked again", () => {
    it.each(["no network", "502", "no answer"] as const)(
      "loads the books without a press when the page comes back: %s",
      async (weather) => {
        await visitWithBooks();
        const tab = await openedIn(weather);
        const load = tab.loadBooks();
        await seconds(6);
        await load;
        disk.copy = undefined;

        server.weather = "fine";
        await tab.comeBack();
        expect(tab.screen()).toBe("app");
        expect(disk.copy).toMatchObject({ books: [{ title: "The Hobbit" }] });
      },
    );

    it("asks when the network returns, also on the closed screen", async () => {
      const tab = await openedIn("no network");
      expect(tab.screen()).toBe("unreachable");
      server.weather = "fine";
      await tab.networkReturns();
      expect(tab.screen()).toBe("app");
    });

    it("leaves a young request alone, and gives up one that hangs by itself", async () => {
      server.weather = "no answer";
      const tab = await openTab();
      await seconds(3);
      await tab.comeBack();
      expect(server.count(SESSION)).toBe(1);

      server.weather = "fine";
      await seconds(26);
      expect(tab.screen()).toBe("loading");
      await seconds(1);
      expect(tab.screen()).toBe("app");
      expect(server.count(SESSION)).toBe(2);
    });

    it("comes first when somebody presses Try again for the books", async () => {
      await visitWithBooks();
      const tab = await openedIn("502");
      await tab.loadBooks();
      disk.copy = undefined;
      server.weather = "fine";
      await tab.loadBooks();
      await settle();
      expect(disk.copy).toMatchObject({ books: [{ title: "The Hobbit" }] });
    });
  });

  describe("and the other calls", () => {
    it("fail as without a network, unsent, until the session has answered once", async () => {
      await visitWithBooks();
      const tab = await openedIn("502");
      const before = server.asked.length;
      await expect(tab.apiRequest("/api/lookup")).rejects.toMatchObject({ code: "network" });
      expect(server.asked).toHaveLength(before);
    });

    it("go out once it has answered, also when a later check fails, and the page stays open", async () => {
      const tab = await visitWithBooks();
      server.weather = "502";
      await tab.askSession();
      expect(tab.screen()).toBe("app");
      await expect(tab.apiRequest("/api/books")).rejects.toMatchObject({ status: 502, code: "bad_response" });
    });
  });

  describe("after Sign out", () => {
    it("one tab: the device is let go before the request, and stays so when its answer is lost", async () => {
      const tab = await visitWithBooks();
      let atRequest: string | null = "not asked";
      server.onRequest = (url) => {
        if (url === LOGOUT) atRequest = localStorage.getItem("shelfmark.signed-in");
      };
      server.weather = "no network";
      await expect(tab.signOut()).rejects.toThrow();
      expect(atRequest).toBeNull();
      await settle();
      expect(tab.screen()).toBe("unreachable");
      expect(disk.copy).toBeDefined();
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });

    it("a second tab on the Library starts over, so it shows no books until it knows who is signed in", async () => {
      const second = await visitWithBooks();
      const first = await openTab();
      second.hearAnotherTab();
      expect(second.reload).not.toHaveBeenCalled();
      await first.signOut();
      second.hearAnotherTab();
      expect(second.reload).toHaveBeenCalledTimes(1);
      expect((await openTab()).screen()).toBe("login");
    });

    it("a second tab on Add a book: its list that arrives late is not saved again", async () => {
      const first = await visitWithBooks();
      let arrive: () => void = () => undefined;
      server.slow = { url: BOOKS, until: new Promise((done) => (arrive = done)) };
      const second = await openTab();
      const loading = second.loadBooks();
      await settle();
      await first.signOut();
      expect(disk.copy).toBeUndefined();

      arrive();
      await loading;
      await settle();
      expect(disk.copy).toBeUndefined();
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });

    it("a late list is not saved for the next person who signed in either", async () => {
      const first = await visitWithBooks();
      let arrive: () => void = () => undefined;
      server.slow = { url: BOOKS, until: new Promise((done) => (arrive = done)) };
      const second = await openTab();
      const loading = second.loadBooks();
      await settle();
      await first.signOut();
      await seconds(1);
      server.signedIn = true;
      await openTab();

      arrive();
      await loading;
      await settle();
      expect(disk.copy).toBeUndefined();
    });

    it("a browser that refuses to delete: the copy is there, and the app stays closed", async () => {
      const tab = await visitWithBooks();
      disk.refusesToDelete = true;
      await tab.signOut().catch(() => undefined);
      await settle();
      expect(disk.copy).toBeDefined();
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });

    it("a session answer asked for before the press doesn't open the device again", async () => {
      await visitWithBooks();
      let answer: () => void = () => undefined;
      server.slow = { url: SESSION, until: new Promise((done) => (answer = done)) };
      const tab = await openTab();
      await seconds(5);
      expect(tab.screen()).toBe("app");
      server.onRequest = (url) => {
        if (url === LOGOUT) server.weather = "no network";
      };
      await expect(tab.signOut()).rejects.toThrow();
      answer();
      await settle();
      expect(tab.screen()).toBe("unreachable");
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });

    it("the server hears it before the next answer, and the device stays closed", async () => {
      const tab = await visitWithBooks();
      server.weather = "502";
      await expect(tab.signOut()).rejects.toThrow();
      server.weather = "fine";
      expect((await openTab()).screen()).toBe("login");
      expect(server.signedIn).toBe(false);
      expect((await openedIn("no network")).screen()).toBe("unreachable");
    });
  });
});
