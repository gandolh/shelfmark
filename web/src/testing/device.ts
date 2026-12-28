import { AsyncLocalStorage } from "node:async_hooks";
import * as React from "react";
import { act, createElement } from "react";
import { vi } from "vitest";
import { PERSON_HEADER } from "@shelfmark/shared";
import type { Route } from "../router";
import { createPage } from "./dom";

export const HOBBIT = "9780547928227";
const BASE = "/shelfmark/";

type Weather = "fine" | "no network" | "502" | "no answer";
type Person = "ana" | "bob";

/** One server for the device. A request that it doesn't get, because of the weather, isn't in `heard`. */
function createServer() {
  const server = {
    weather: "fine" as Weather,
    /** Whose cookie the browser has, and how that person signed in. */
    session: null as { person: Person; with: "password" | "Ward" } | null,
    wardIsDown: false,
    /** What the server says of a session that is gone, when it knows. */
    endedBecause: undefined as string | undefined,
    /** The status that every sign-out is refused with. */
    refusesSignOut: null as number | null,
    /** The status that every password is refused with. */
    refusesSignIn: null as number | null,
    /** Whose sessions were ended, by a sign-out or by a sign-in that replaced them. */
    ended: [] as Person[],
    heard: [] as string[],
    /** Who had a book looked up. */
    lookups: [] as string[],
    /** Answers to this request are held back once the server has made them, until `arrives`. */
    held: { request: "", part: "all", until: Promise.resolve(), arrives: () => undefined as void },
    /** With "the body" the browser has the status and the cookie, and waits for the rest. */
    hold(request: string, part: "all" | "the body" = "all"): void {
      let arrives = (): void => undefined;
      const until = new Promise<void>((done) => (arrives = done));
      server.held = { request, part, until, arrives };
    },
  };

  const ward = { enabled: true, linked: false };
  const signedIn = (person: Person) => ({ user: { id: `id of ${person}`, username: person }, session: {}, ward });

  function endSession(): void {
    if (server.session !== null) server.ended.push(server.session.person);
    server.session = null;
  }

  /** Null when the session is good. Ward vouches for the sessions that began there. */
  function refusal(): { reason?: string } | null {
    if (server.session === null) return server.endedBecause === undefined ? {} : { reason: server.endedBecause };
    return server.session.with === "Ward" && server.wardIsDown ? { reason: "ward_unavailable" } : null;
  }

  async function answer(request: string, body: string, headers: Headers): Promise<Response> {
    if (request === "POST /auth/login") {
      if (server.refusesSignIn !== null)
        return Response.json({ error: "invalid_credentials" }, { status: server.refusesSignIn });
      const { username } = JSON.parse(body) as { username: Person };
      endSession();
      server.session = { person: username, with: "password" };
      return Response.json(signedIn(username));
    }
    if (request === "POST /auth/logout") {
      const named = headers.get(PERSON_HEADER);
      if (named !== null && server.session !== null && named !== `id of ${server.session.person}`)
        return Response.json({ error: { code: "conflict", message: "No." } }, { status: 409 });
      if (server.refusesSignOut !== null) return new Response("No.", { status: server.refusesSignOut });
      endSession();
      return new Response(null, { status: 204 });
    }
    if (request === "POST /auth/ward/start")
      return server.wardIsDown
        ? Response.json({ error: "ward_unavailable" }, { status: 503 })
        : Response.json({ url: "https://ward.example.com/" });
    const refused = refusal();
    if (request === "GET /auth/session")
      return Response.json(
        refused === null && server.session !== null
          ? signedIn(server.session.person)
          : { user: null, session: null, ward, ...refused },
      );
    if (refused !== null || server.session === null)
      return Response.json({ error: "unauthorized", ...refused }, { status: 401 });
    if (request === "POST /auth/username") return Response.json(signedIn(server.session.person));
    if (request === "GET /api/books") return Response.json({ books: [BOOK] });
    if (request === "GET /api/views") return Response.json({ views: [VIEW] });
    if (request === "POST /api/lookup") server.lookups.push(server.session.person);
    return Response.json({ error: { code: "internal", message: "No." } }, { status: 500 });
  }

  async function ask(url: string, init: RequestInit, stopped: Promise<never>): Promise<Response> {
    if (server.weather === "no network") throw new TypeError("Failed to fetch");
    if (server.weather === "502") return new Response("<h1>Bad gateway</h1>", { status: 502 });
    if (server.weather === "no answer") return new Promise(() => undefined);
    const request = `${init.method ?? "GET"} ${url.replace("/shelfmark-api", "")}`;
    server.heard.push(request);
    const made = await answer(request, String(init.body), new Headers(init.headers));
    if (request !== server.held.request) return made;
    const { part, until } = server.held;
    if (part === "all") {
      await until;
      return made;
    }
    const text = await made.text();
    const body = new ReadableStream({
      async start(stream) {
        await Promise.race([until, stopped]);
        stream.enqueue(new TextEncoder().encode(text));
        stream.close();
      },
    });
    return new Response(body, { status: made.status });
  }

  return Object.assign(server, { ask });
}

/** IndexedDB for the two stores of the app, shared by the tabs. */
function createDisk() {
  const library = new Map<unknown, unknown>();
  const queue = new Map<unknown, unknown>();
  const disk = {
    refusesToDelete: false,
    covers: true,
    library,
    queue,
    copy: () => library.get("copy") as { books: { title: string }[]; mark?: string } | undefined,
    /** Whose scans wait on the device. */
    owners: () => [...queue.values()].map((scan) => (scan as { owner?: string }).owner),
    open,
  };
  let nextId = 1;

  function transaction(name: "library" | "queue") {
    const rows = disk[name];
    const work: (() => void)[] = [];
    const tx = {
      oncomplete: () => undefined,
      onabort: () => undefined,
      error: null as unknown,
      objectStore: () => store,
    };
    const ask = (run: () => unknown) => {
      const request = { result: undefined as unknown, onsuccess: () => undefined };
      work.push(() => {
        request.result = run();
        request.onsuccess();
      });
      return request;
    };
    const remove = (run: () => unknown) =>
      ask(() => {
        if (disk.refusesToDelete) throw new DOMException("The disk is full.", "QuotaExceededError");
        run();
      });
    const store = {
      get: (key: unknown) => ask(() => rows.get(key)),
      getAll: () => ask(() => [...rows.values()]),
      put: (value: { id?: number }, key: unknown = value.id) => ask(() => rows.set(key, value)),
      add: (value: object) => {
        const id = nextId++;
        return ask(() => (rows.set(id, { ...value, id }), id));
      },
      delete: (key: unknown) => remove(() => rows.delete(key)),
      clear: () => remove(() => rows.clear()),
    };
    queueMicrotask(() => {
      try {
        for (let next = work.shift(); next !== undefined; next = work.shift()) next();
        tx.oncomplete();
      } catch (error) {
        tx.error = error;
        tx.onabort();
      }
    });
    return tx;
  }

  function open() {
    const request = { result: { transaction, close: () => undefined }, onsuccess: () => undefined };
    queueMicrotask(() => request.onsuccess());
    return request;
  }
  return disk;
}

class HTMLIFrameElement {}

/** Every tab has its own of these. Code that a tab started finds that tab's, also after an `await`. */
const OWN = ["document", "location", "history"] as const;

/**
 * React is shared by the tabs, and draws one while another is at work. So what it calls for a component runs in the
 * tab of that component.
 */
function reactIn(inThisTab: <T>(work: () => T) => T): typeof React {
  const useEffect: typeof React.useEffect = (effect, deps) => {
    const run = () =>
      inThisTab(() => {
        const stop = effect();
        return typeof stop === "function" ? () => inThisTab(stop) : undefined;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the app's own effect, with the app's own list
    React.useEffect(run, deps);
  };
  const useSyncExternalStore: typeof React.useSyncExternalStore = (subscribe, read, readOnServer) =>
    React.useSyncExternalStore(subscribe, () => inThisTab(read), readOnServer);
  return { ...React, useEffect, useSyncExternalStore };
}

/** A browser on one device, with its tabs. Needs fake timers. */
export function createDevice() {
  const server = createServer();
  const disk = createDisk();
  const stored = new Map<string, string>();
  const tabs = new Set<Tab>();
  const atWork = new AsyncLocalStorage<Tab>();
  const setLater = globalThis.setTimeout;
  /** The tabs that have yet to hear that another one changed the storage. */
  const toTell = new Set<Tab>();

  function change(work: () => void): void {
    work();
    for (const tab of tabs) if (tab !== atWork.getStore() && !tab.cached) toTell.add(tab);
  }
  /** How many characters `localStorage` takes, keys and values together. */
  let room = Infinity;
  const taken = () => [...stored].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  const localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const before = stored.has(key) ? key.length + (stored.get(key) ?? "").length : 0;
      if (taken() - before + key.length + value.length > room)
        throw new DOMException("The storage is full.", "QuotaExceededError");
      change(() => stored.set(key, value));
    },
    removeItem: (key: string) => {
      if (stored.has(key)) change(() => stored.delete(key));
    },
  };

  class Tab {
    /** In the back/forward cache: it hears nothing. */
    cached = false;
    /** Where the page is to be loaded again. */
    next: string | null = null;
    loads = 0;
    leftFor: string | null = null;
    page = createPage();
    modules!: Awaited<ReturnType<typeof loadModules>>;
    window!: EventTarget & { document: object; location: { pathname: string }; history: object };
    private readonly leaving: (() => void)[] = [];

    /** Runs this in the tab, with all that comes of it later. */
    in = <T>(work: () => T): T => atWork.run(this, work);

    /** A page that goes away takes its requests with it. */
    fetch(url: string, init: RequestInit = {}): Promise<Response> {
      const stopped = new Promise<never>((_, reject) => {
        const stop = () => reject(new DOMException("Aborted", "AbortError"));
        init.signal?.addEventListener("abort", stop);
        this.leaving.push(stop);
      });
      return Promise.race([server.ask(url, init, stopped), stopped]);
    }

    /** Its requests end, and with them the locks it has. */
    stops(): void {
      for (const stop of this.leaving.splice(0)) stop();
    }

    closes(): void {
      this.stops();
      tabs.delete(this);
    }

    async load(path: string): Promise<void> {
      toTell.delete(this);
      this.stops();
      this.loads += 1;
      this.next = null;
      this.page = createPage();
      const location = {
        pathname: path,
        search: "",
        hash: "",
        get href() {
          return `https://example.com${location.pathname}`;
        },
        reload: () => (this.next = location.pathname),
        replace: (url: string) => (this.next = url),
        assign: (url: string) => (this.leftFor = url),
      };
      const history = {
        state: null as unknown,
        replaceState: (state: unknown, _: string, url: string = location.href) => {
          history.state = state;
          location.pathname = new URL(url, location.href).pathname;
        },
        pushState: (state: unknown, _: string, url: string) => history.replaceState(state, _, url),
      };
      const matchMedia = () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      });
      const { document } = this.page;
      this.window = Object.assign(new EventTarget(), {
        document,
        location,
        history,
        matchMedia,
        HTMLIFrameElement,
        scrollTo: () => undefined,
      });
      this.modules = await this.in(() => loadModules(this.in));
      const { AuthGate, Rooms, createRoot } = this.modules;
      const root = this.page.root as unknown as Element;
      await this.in(() =>
        act(async () => createRoot(root).render(createElement(AuthGate, null, createElement(Rooms)))),
      );
    }

    /** Does something in this tab, then lets the device come to rest. */
    async do(work: () => unknown): Promise<void> {
      await this.in(() => act(async () => void work()));
      await rest();
    }

    shows = () => this.page.text();
    comesToTheFront = () =>
      this.do(() => {
        this.page.document.visibilityState = "visible";
        this.page.document.dispatchEvent(new Event("visibilitychange"));
      });
    goesToTheBack = () => {
      this.page.document.visibilityState = "hidden";
    };
    hears = (event: "online" | "pageshow" | "storage") => this.do(() => this.window.dispatchEvent(new Event(event)));
    press = (button: string) => this.do(() => this.page.press(button));
    goesTo = (route: Route) => this.do(() => this.modules.navigate(route));
    pressesSignOut = () => this.do(() => this.modules.signOut().catch(() => undefined));
    keepsAScan = (isbn13 = HOBBIT) => this.do(() => this.modules.queueScan(isbn13, null));
    async signsIn(person: Person): Promise<void> {
      await this.do(() => this.page.type(person, 0));
      await this.do(() => this.page.type("a password", 1));
      await this.press("Sign in");
    }
  }

  /** The browser's locks answer in their own time, so once isn't enough. */
  async function calm(): Promise<void> {
    for (let i = 0; i < 15; i++) await act(() => vi.advanceTimersByTimeAsync(0));
  }

  /** Until no tab has anything to do: requests are answered, tabs hear of each other, and pages load again. */
  async function rest(ms = 0): Promise<void> {
    await act(() => vi.advanceTimersByTimeAsync(ms));
    await calm();
    for (let turns = 0; turns < 30; turns++) {
      const tab = [...tabs].find((one) => one.next !== null || toTell.has(one));
      if (tab === undefined) return;
      if (tab.next !== null) await tab.load(tab.next);
      else {
        toTell.delete(tab);
        await tab.in(() => act(async () => void tab.window.dispatchEvent(new Event("storage"))));
      }
      await calm();
    }
    throw new Error("The tabs never come to rest.");
  }

  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubEnv("BASE_URL", BASE);
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("indexedDB", disk);
  // Node's has the locks, and doesn't say whether there is a network.
  vi.stubGlobal("navigator", {
    locks: navigator.locks,
    get onLine() {
      return server.weather !== "no network";
    },
    userAgent: "",
    platform: "",
    maxTouchPoints: 0,
  });
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => atWork.getStore()?.fetch(url, init));
  // The clock calls it later from nowhere, so it takes its tab with it.
  vi.stubGlobal("setTimeout", (run: () => void, ms?: number) => setLater(AsyncLocalStorage.bind(run), ms));
  // React draws between two tabs too, and asks the window for these.
  const noTab = { event: undefined, HTMLIFrameElement };
  Object.defineProperty(globalThis, "window", { configurable: true, get: () => atWork.getStore()?.window ?? noTab });
  for (const name of OWN)
    Object.defineProperty(globalThis, name, { configurable: true, get: () => atWork.getStore()?.window[name] });
  vi.stubGlobal("caches", { delete: async () => (disk.covers = false) });

  return {
    server,
    disk,
    stored,
    /** From now on `localStorage` takes nothing more than it has. */
    fillStorage: () => (room = taken()),
    seconds: (n: number) => rest(n * 1000),
    async openTab(path = BASE): Promise<Tab> {
      const tab = new Tab();
      tabs.add(tab);
      await tab.load(path);
      await rest();
      return tab;
    },
    /** For the end of a test: the browser's locks are real, and shared with the next one. */
    async turnOff(): Promise<void> {
      server.weather = "no network";
      for (const tab of tabs) tab.stops();
      await rest();
      for (const name of ["window", ...OWN]) Reflect.deleteProperty(globalThis, name);
    },
  };
}

export type Device = ReturnType<typeof createDevice>;

/** A page is a fresh copy of the app's modules. Its rooms show what the app's pages would, one line for each list. */
async function loadModules(inThisTab: <T>(work: () => T) => T) {
  vi.resetModules();
  const react = reactIn(inThisTab);
  vi.doMock("react", () => react);
  const { createRoot } = await import("react-dom/client");
  const { AuthGate } = await import("../auth/AuthGate");
  const { authClient } = await import("../auth/session");
  const { signOut } = await import("../account/actions");
  const { navigate } = await import("../router");
  const { IsbnField } = await import("../add/IsbnField");
  const { useBooks } = await import("../books/store");
  const { useSavedViews } = await import("../library/savedViewsStore");
  const { queueScan, startScanQueue, useScanQueue } = await import("../offline/queueStore");
  const { lookupIsbn } = await import("../add/api");
  const { loadLibraryCopy } = await import("../offline/library");
  const { setSearchQuery, useSearchQuery } = await import("../layout/search");

  function Rooms() {
    const { books, status } = useBooks();
    const { views } = useSavedViews();
    const { items } = useScanQueue();
    const query = useSearchQuery();
    react.useEffect(() => startScanQueue(lookupIsbn), []);
    return createElement(
      "div",
      null,
      `The app. Books: ${status} ${books.map((book) => book.title).join()}. `,
      `Views: ${views.map((view) => view.name).join()}. Waiting: ${items.map((item) => item.isbn13).join()}. `,
      `Search: ${query}. `,
      createElement(IsbnField, { onSubmit: () => undefined, keepFocus: false }),
    );
  }

  return { createRoot, authClient, AuthGate, signOut, navigate, queueScan, loadLibraryCopy, setSearchQuery, Rooms };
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

const VIEW = {
  id: 1,
  name: "To read",
  state: { collection: "owned", filters: {}, sorting: [{ id: "added", desc: true }], columns: ["publisher"] },
  position: 0,
  createdAt: "2026-10-14T09:00:00.000Z",
  updatedAt: "2026-10-14T09:00:00.000Z",
};
