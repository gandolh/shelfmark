import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Book, LookupResponse } from "@shelfmark/shared";
import type { ReactElement, ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../../server/src/app";
import { loadConfig } from "../../../server/src/config";
import { databasePath, openDb } from "../../../server/src/db/open";
import { openAccounts, seedOwner } from "../../../server/src/plugins/auth/accounts";
import type { FormFields } from "../add/form";
import type { SheetActions } from "../add/ResultSheet";
import type { Step } from "../add/types";
import type { RecommendationsState } from "../wishlist/useRecommendations";
import type { QueueItem } from "./queueStore";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
vi.mock("../scanner/CameraScanner", () => ({ CameraScanner: "scanner", CameraReadout: "readout" }));
vi.mock("../add/ResultSheet", () => ({ ResultSheet: "sheet" }));
vi.mock("../layout/Page", () => ({ Page: "page" }));
vi.mock("../add/IsbnField", () => ({ IsbnField: "isbn-field" }));

const HOBBIT = "9780547928227";
const ISIDOR = "9786063205583";

const nextTask = () => new Promise<void>((done) => setImmediate(done));
const aMoment = async () => {
  for (let i = 0; i < 20; i++) await nextTask();
};
const until = (seen: () => boolean) => vi.waitFor(() => expect(seen()).toBe(true), { timeout: 20_000, interval: 2 });

function createPhone() {
  const stores = new Map<string, Map<unknown, unknown>>();
  let nextId = 1;
  let turn = Promise.resolve();
  const phone = {
    refusesToDelete: false,
    stopsWorking: false,
    waiting: () => [...(stores.get("queue")?.keys() ?? [])],
    indexedDB: { open },
  };

  function transaction(name: string) {
    const rows = stores.get(name) ?? new Map<unknown, unknown>();
    const requests: (() => void)[] = [];
    const ask = (work: () => unknown) => {
      const request = { result: undefined as unknown, onsuccess: null as (() => void) | null };
      requests.push(() => {
        request.result = work();
        request.onsuccess?.();
      });
      return request;
    };
    const tx = {
      error: null as unknown,
      oncomplete: null as (() => void) | null,
      onabort: null as (() => void) | null,
      objectStore: () => ({
        getAll: () => ask(() => [...rows.values()]),
        get: (key: unknown) => ask(() => rows.get(key)),
        put: (value: unknown, key: unknown) => ask(() => rows.set(key, value)),
        clear: () => ask(() => rows.clear()),
        add: (value: object) =>
          ask(() => {
            const id = nextId++;
            rows.set(id, { ...value, id });
            return id;
          }),
        delete: (key: unknown) =>
          ask(() => {
            if (phone.refusesToDelete) throw new DOMException("The disk is full.", "QuotaExceededError");
            rows.delete(key);
          }),
      }),
    };
    turn = turn.then(async () => {
      await nextTask();
      if (phone.stopsWorking) return;
      try {
        for (let run = requests.shift(); run !== undefined; run = requests.shift()) run();
      } catch (error) {
        tx.error = error;
        tx.onabort?.();
        return;
      }
      tx.oncomplete?.();
    });
    return tx;
  }

  function open() {
    const db = {
      createObjectStore: (name: string) => stores.set(name, new Map()),
      transaction,
      close: () => undefined,
    };
    const request = {
      result: db,
      onupgradeneeded: null as ((event: { oldVersion: number }) => void) | null,
      onsuccess: null as (() => void) | null,
    };
    void nextTask().then(() => {
      if (stores.size === 0) request.onupgradeneeded?.({ oldVersion: 0 });
      request.onsuccess?.();
    });
    return request;
  }

  return phone;
}

type Phone = ReturnType<typeof createPhone>;
type LookupAnswer = "found" | "a source is down" | "is refused";

async function createServer() {
  const dataDir = await mkdtemp(join(tmpdir(), "shelfmark-replay-"));
  const unreachable = () => {
    throw new Error("A replay asks no catalog.");
  };
  const app = await buildApp(loadConfig({ DATA_DIR: dataDir }), { fetch: unreachable, connect: unreachable });
  const account = { username: "owner", password: randomBytes(12).toString("base64url") };
  const db = openDb(databasePath(dataDir));
  await seedOwner(openAccounts(db), account);
  db.close();
  const login = await app.inject({ method: "POST", url: "/auth/login", payload: account });
  const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";

  const server = {
    owner: login.json<{ user: { id: string } }>().user.id,
    network: true,
    answerIsLost: false,
    lookup: "found" as LookupAnswer,
    saves: 0,
    answered: 0,
    lookups: 0,
    /** The statuses the next lookups are refused with, one each. */
    refusals: [] as number[],
    slow: null as Promise<void> | null,
    ask: async (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: string) => {
      const headers = { cookie, ...(body === undefined ? {} : { "content-type": "application/json" }) };
      const reply = await app.inject({ method, url, headers, ...(body === undefined ? {} : { payload: body }) });
      const text = reply.statusCode === 204 ? null : reply.body;
      return new Response(text, { status: reply.statusCode, headers: { "content-type": "application/json" } });
    },
    books: async () => ((await (await server.ask("GET", "/api/books")).json()) as { books: Book[] }).books,
    empty: async () => {
      for (const book of await server.books()) await server.ask("DELETE", `/api/books/${book.id}`);
    },
    close: async () => {
      await app.close();
      await rm(dataDir, { recursive: true, force: true });
    },
    fetch: async (input: string, init: RequestInit = {}) => {
      if (!server.network) throw new TypeError("Failed to fetch");
      const url = input.replace("/shelfmark-api", "");
      if (url === "/api/lookup") return standInLookup();
      const save = url === "/api/books" && init.method === "POST";
      if (!save) return server.ask((init.method ?? "GET") as "GET", url, init.body as string | undefined);
      server.saves += 1;
      const lost = server.answerIsLost;
      await server.slow;
      const reply = await server.ask("POST", url, String(init.body));
      server.answered += 1;
      if (lost) throw new TypeError("Failed to fetch");
      return reply;
    },
  };

  async function standInLookup(): Promise<Response> {
    server.lookups += 1;
    const status = server.refusals.shift();
    // A proxy answers 502 with a page of its own.
    if (status === 502) return new Response("<h1>Bad gateway</h1>", { status });
    if (status !== undefined) return Response.json({ error: { code: "refused", message: "No." } }, { status });
    if (server.lookup === "is refused")
      return Response.json({ error: { code: "unavailable", message: "The server is stopping." } }, { status: 503 });
    const copies = (await server.books()).filter((book) => book.isbn13 === HOBBIT);
    const known = server.lookup === "found";
    const answer: LookupResponse = {
      isbn13: HOBBIT,
      draft: known
        ? {
            isbn13: HOBBIT,
            title: "The Hobbit",
            subtitle: null,
            authors: ["J. R. R. Tolkien"],
            publisher: null,
            publishedYear: null,
            pages: null,
            language: "en",
            description: null,
            subjects: [],
            coverCandidates: [],
            sources: ["openlibrary"],
          }
        : null,
      tried: [{ source: "openlibrary", outcome: known ? "found" : "error" }],
      owned: copies
        .filter((book) => book.collection === "owned")
        .map(({ id, shelf, createdAt }) => ({ id, shelf, createdAt })),
      wishlisted: copies.filter((book) => book.collection === "wishlist").map(({ id }) => ({ id })),
    };
    return Response.json(answer);
  }

  return server;
}

type Server = Awaited<ReturnType<typeof createServer>>;

function createHooks() {
  type Cell = { value: unknown; deps?: readonly unknown[]; cleanup?: (() => void) | void };
  let cells: Cell[] = [];
  let at = 0;
  let after: (() => void)[] = [];
  let draw: () => void = () => undefined;

  const cell = (first: () => unknown): Cell => (cells[at++] ??= { value: first() });
  const changed = (deps: readonly unknown[] | undefined, next: readonly unknown[] | undefined) =>
    deps === undefined || next === undefined || next.some((dep, i) => !Object.is(dep, deps[i]));

  const reducer = (reduce: (s: unknown, e: unknown) => unknown, seed: unknown, first?: (s: unknown) => unknown) => {
    const own = cell(() => (first ? first(seed) : seed));
    const mounted = cells;
    return [
      own.value,
      (event: unknown) => {
        own.value = reduce(own.value, event);
        if (mounted === cells) draw();
      },
    ];
  };
  const memo = (make: () => unknown, deps?: readonly unknown[]) => {
    const own = cell(() => undefined);
    if (changed(own.deps, deps)) Object.assign(own, { value: make(), deps });
    return own.value;
  };
  const effect = (run: () => (() => void) | void, deps?: readonly unknown[]) => {
    const own = cell(() => undefined);
    if (!changed(own.deps, deps)) return;
    own.deps = deps ?? [];
    after.push(() => {
      own.cleanup?.();
      own.cleanup = run();
    });
  };

  const unmount = () => {
    for (const own of cells) own.cleanup?.();
    cells = [];
  };

  return {
    react: {
      useReducer: reducer,
      useMemo: memo,
      useEffect: effect,
      useCallback: (callback: unknown, deps?: readonly unknown[]) => memo(() => callback, deps),
      useRef: (first: unknown) => cell(() => ({ current: first })).value,
      useState: (first: unknown) =>
        reducer(
          (old, next) => (typeof next === "function" ? (next as (s: unknown) => unknown)(old) : next),
          undefined,
          () => (typeof first === "function" ? (first as () => unknown)() : first),
        ),
      useSyncExternalStore: (subscribe: (changed: () => void) => () => void, read: () => unknown) => {
        effect(() => subscribe(() => draw()), [subscribe]);
        return read();
      },
    },
    unmount,
    mount(component: () => ReactNode) {
      unmount();
      const mounted = cells;
      const page = { tree: null as ReactNode };
      draw = () => {
        if (mounted !== cells) return;
        at = 0;
        after = [];
        page.tree = component();
        for (const run of after.splice(0)) run();
      };
      draw();
      return page;
    },
  };
}

type Found = ReactElement<Record<string, unknown>>;

function find(node: unknown, test: (element: Found) => boolean): Found | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, test);
      if (found) return found;
    }
    return null;
  }
  if (typeof node !== "object" || node === null || !("props" in node)) return null;
  const element = node as Found;
  if (test(element)) return element;
  return find(Object.values(element.props), test);
}

interface Sheet {
  step: Step;
  queue: readonly QueueItem[];
  on: SheetActions;
}

const openTabs: { leaveThePage: () => void }[] = [];

async function openTab() {
  vi.resetModules();
  const hooks = createHooks();
  vi.doMock("react", async (original) => ({ ...(await original<object>()), ...hooks.react }));
  const { AddBookPage } = await import("../add/AddBookPage");
  const { refreshBooks } = await import("../books/store");
  let page = hooks.mount(() => AddBookPage());

  const sheet = () => (find(page.tree, (el) => el.type === "sheet")?.props as Sheet | undefined) ?? null;
  const step = () => sheet()?.step.kind ?? "ready";
  const waitingLine = () => {
    const button = find(page.tree, (el) => el.type === "button" && /\(\d+\)$/.test(String(el.props.children)));
    return button === null ? null : { says: String(button.props.children), press: button.props.onClick as () => void };
  };
  const on = () => {
    const shown = sheet();
    if (shown === null) throw new Error("No sheet is open.");
    return shown.on;
  };
  const save = () => {
    const shown = sheet()?.step;
    if (shown?.kind === "found") on().saveProposal(shown.proposal, shown.shelf ?? null, "unread", null);
    else if (shown?.kind === "form")
      on().saveForm(
        { ...FIELDS, isbn13: shown.initial.isbn || null, shelf: shown.initial.shelf ?? null },
        shown.base,
        null,
      );
    else throw new Error(`Nothing to save on the sheet "${step()}".`);
  };

  const tab = {
    sheet,
    step,
    on,
    waits: () => waitingLine()?.says ?? null,
    failure: () => {
      const shown = sheet()?.step;
      return shown && "save" in shown ? (shown.save.failure?.message ?? null) : null;
    },
    scan: async (then: Step["kind"]) => {
      const field = find(page.tree, (el) => el.type === "isbn-field");
      (field?.props.onSubmit as (isbn13: string) => void)(HOBBIT);
      await until(() => step() === then);
    },
    refreshBooks,
    keepForLater: async (shelf: string | null = null) => {
      on().lookLater(HOBBIT, shelf);
      await until(() => step() === "ready");
    },
    openList: async () => {
      waitingLine()?.press();
      await until(() => step() === "queue");
    },
    review: async () => {
      await until(() => tab.waits()?.startsWith("Ready") === true);
      await tab.openList();
      on().openQueued(sheet()?.queue[0]?.id ?? 0);
      await aMoment();
    },
    save,
    saveAndWait: async () => {
      const before = server.answered;
      save();
      await until(() => server.answered > before);
      await until(() => tab.sheet() === null || !JSON.stringify(tab.sheet()?.step).includes('"saving":true'));
      await aMoment();
    },
    leaveThePage: () => hooks.unmount(),
    returnToThePage: () => {
      page = hooks.mount(() => AddBookPage());
    },
  };
  openTabs.push(tab);
  await nextTask();
  return tab;
}

/** A page of the app that isn't Add a book, on modules of its own like a tab. */
async function openElsewhere() {
  vi.resetModules();
  const hooks = createHooks();
  vi.doMock("react", async (original) => ({ ...(await original<object>()), ...hooks.react }));
  openTabs.push({ leaveThePage: () => hooks.unmount() });
  return hooks;
}

/** Draws the component of an element that `find` met in a page, with its props. */
function open(hooks: ReturnType<typeof createHooks>, element: Found | null) {
  if (element === null) throw new Error("The page has no such part.");
  return hooks.mount(() => (element.type as (props: object) => ReactNode)(element.props));
}

const FIELDS: Omit<FormFields, "isbn13"> = {
  title: "The Hobbit",
  subtitle: null,
  authors: [],
  publisher: null,
  publishedYear: null,
  shelf: null,
  status: "unread",
};

let server: Server;
let phone: Phone;
const browser = { onLine: true, userAgent: "", platform: "", maxTouchPoints: 0 };
let page: EventTarget;
let shown: EventTarget & { visibilityState: string };

function goOffline(): void {
  server.network = false;
  browser.onLine = false;
}

function goOnline(): void {
  server.network = true;
  browser.onLine = true;
  page.dispatchEvent(new Event("online"));
}

async function keepOneScan(shelf: string | null = null) {
  goOffline();
  const tab = await openTab();
  await tab.scan("failed");
  await tab.keepForLater(shelf);
  return tab;
}

async function saveOnAnotherDevice(where: { shelf: string } | { collection: "wishlist" }) {
  await server.ask("POST", "/api/books", JSON.stringify({ title: "The Hobbit", isbn13: HOBBIT, ...where }));
  expect(await server.books()).toHaveLength(1);
}

beforeAll(async () => {
  server = await createServer();
});

afterAll(() => server.close());

beforeEach(async () => {
  Object.assign(server, {
    network: true,
    answerIsLost: false,
    lookup: "found",
    saves: 0,
    answered: 0,
    slow: null,
    lookups: 0,
    refusals: [],
  });
  await server.empty();
  phone = createPhone();
  browser.onLine = true;
  page = new EventTarget();
  const matchMedia = () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined });
  vi.stubGlobal("window", Object.assign(page, { matchMedia, location: { search: "", pathname: "/shelfmark/add" } }));
  vi.stubGlobal("navigator", browser);
  // Somebody is signed in on the phone: without that it keeps no copy of the library.
  const mark = `2026-12-22T08:00:00.000Z ${server.owner}`;
  vi.stubGlobal("localStorage", { getItem: (key: string) => (key === "shelfmark.signed-in" ? mark : null) });
  shown = Object.assign(new EventTarget(), { activeElement: null, visibilityState: "visible" });
  vi.stubGlobal("document", shown);
  vi.stubGlobal("indexedDB", phone.indexedDB);
  vi.stubGlobal("fetch", server.fetch);
});

afterEach(() => {
  for (const tab of openTabs.splice(0)) tab.leaveThePage();
  vi.doUnmock("react");
  vi.unstubAllGlobals();
});

describe("a scan that waits", () => {
  it("outlives a closed page, and a save that fails", async () => {
    await keepOneScan();
    const tab = await openTab();
    await until(() => tab.waits() === "Waiting to look up (1)");
    goOnline();
    await tab.review();
    goOffline();
    tab.save();
    await until(() => tab.failure() !== null);
    expect(phone.waiting()).toHaveLength(1);
    expect(await server.books()).toEqual([]);
  });
});

describe("a save is stored and its answer is lost", () => {
  let said = "";
  let copies = 0;

  it("the page says that it failed, and Save is pressed again", async () => {
    const tab = await openTab();
    await tab.scan("found");
    server.answerIsLost = true;
    await tab.saveAndWait();
    expect(await server.books()).toHaveLength(1);
    said = tab.failure() ?? "";
    expect(said).not.toBe("");

    server.answerIsLost = false;
    await tab.saveAndWait();
    expect(server.saves).toBe(2);
    copies = (await server.books()).length;
  });

  it("the library has one copy", () => {
    expect(copies).toBe(1);
  });

  it("the page doesn't say that a stored book is not saved", () => {
    expect(said).not.toMatch(/^Not saved/);
  });
});

describe("two tabs have the same waiting scan", () => {
  let copies = 0;
  let offeredAgain = "";

  it("one tab saves it, and the other one reviews and saves it", async () => {
    const one = await keepOneScan();
    const other = await openTab();
    goOnline();
    await until(() => one.waits() === "Ready to confirm (1)" && other.waits() === "Ready to confirm (1)");
    await one.review();
    await one.saveAndWait();
    expect(await server.books()).toHaveLength(1);
    expect(phone.waiting()).toEqual([]);

    await other.review();
    offeredAgain = other.step();
    if (offeredAgain === "found") await other.saveAndWait();
    copies = (await server.books()).length;
  });

  it("the library has one copy", () => {
    expect(copies).toBe(1);
  });

  it("a scan that one tab finished isn't offered as new in the other", () => {
    expect(offeredAgain).not.toBe("found");
  });
});

describe("a book that waits is scanned again with a network", () => {
  it("the save of the new scan ends the one that waited", async () => {
    const tab = await keepOneScan();
    goOnline();
    await until(() => tab.waits() === "Ready to confirm (1)");
    await tab.scan("found");
    await tab.saveAndWait();
    expect(await server.books()).toHaveLength(1);
    expect(tab.waits()).toBeNull();
    expect(phone.waiting()).toEqual([]);
  });

  it("the save ends the scan that another tab kept, too", async () => {
    goOffline();
    const tab = await openTab();
    await keepOneScan();
    goOnline();
    expect(phone.waiting()).toHaveLength(1);
    await tab.scan("found");
    await tab.saveAndWait();
    expect(phone.waiting()).toEqual([]);
  });

  it("“I bought it” ends the one that waited", async () => {
    const tab = await keepOneScan();
    goOnline();
    await until(() => tab.waits() === "Ready to confirm (1)");
    await saveOnAnotherDevice({ collection: "wishlist" });
    await tab.scan("wishlisted");
    tab.on().buy((await server.books())[0]?.id ?? 0, "Study");
    await until(() => tab.step() === "ready");
    expect(await server.books()).toMatchObject([{ collection: "owned", shelf: "Study" }]);
    expect(tab.waits()).toBeNull();
    expect(phone.waiting()).toEqual([]);
  });

  it("“I bought it” on the book's page ends the one that waited", async () => {
    await keepOneScan();
    goOnline();
    await saveOnAnotherDevice({ collection: "wishlist" });
    const id = String((await server.books())[0]?.id);
    const hooks = await openElsewhere();
    const { BookPage } = await import("../book/BookPage");
    const book = hooks.mount(() => BookPage({ params: { id } }));
    await until(() => find(book.tree, (el) => "book" in el.props) !== null);
    const view = open(
      hooks,
      find(book.tree, (el) => "book" in el.props),
    );
    (find(view.tree, (el) => el.props.id === "book-buy")?.props.onClick as () => void)();
    const buy = find(view.tree, (el) => "onBuy" in el.props)?.props.onBuy as (shelf: string) => Promise<void>;
    await buy("Study");
    expect(await server.books()).toMatchObject([{ collection: "owned", shelf: "Study" }]);
    expect(phone.waiting()).toEqual([]);
  });

  it("adding it to the wishlist from a recommendation ends the one that waited", async () => {
    await keepOneScan();
    goOnline();
    const hooks = await openElsewhere();
    const { Recommendations } = await import("../wishlist/Recommendations");
    const item = { key: "hobbit", source: "similar", title: "The Hobbit", authors: [], isbn13: HOBBIT };
    const recs = { items: [{ ...item, closeTo: null, language: null }], status: "ready", reload: async () => {} };
    const list = hooks.mount(() => Recommendations({ recs: recs as unknown as RecommendationsState }));
    const source = open(
      hooks,
      find(list.tree, (el) => el.props.source === "similar"),
    );
    const row = open(
      hooks,
      find(source.tree, (el) => "item" in el.props),
    );
    (find(row.tree, (el) => "icon" in el.props && "onClick" in el.props)?.props.onClick as () => void)();
    await until(() => phone.waiting().length === 0);
    expect(await server.books()).toMatchObject([{ collection: "wishlist", isbn13: HOBBIT }]);
  });

  it("a scan the browser won't delete stays, and says that you have the book", async () => {
    const tab = await keepOneScan();
    goOnline();
    await until(() => tab.waits() === "Ready to confirm (1)");
    await tab.scan("found");
    phone.refusesToDelete = true;
    await tab.saveAndWait();
    expect(phone.waiting()).toHaveLength(1);
    await tab.review();
    expect(tab.step()).toBe("owned");
  });

  it("the scans of other books stay", async () => {
    goOffline();
    await openTab();
    const queue = await import("./queueStore");
    await queue.queueScan(HOBBIT, null);
    await queue.queueScan(ISIDOR, null);
    const [, isidor] = phone.waiting();
    await queue.takeScansOf(HOBBIT, null);
    expect(phone.waiting()).toEqual([isidor]);
  });
});

describe("a waiting book is saved on another device", () => {
  it("the scan says that you have it, and on which shelf, once the book list is loaded", async () => {
    const tab = await keepOneScan();
    goOnline();
    await until(() => tab.waits() === "Ready to confirm (1)");
    await saveOnAnotherDevice({ shelf: "Study" });
    await tab.refreshBooks();
    await tab.review();
    const step = tab.sheet()?.step;
    expect(step?.kind === "owned" && step.lookup.owned.map((copy) => copy.shelf)).toEqual(["Study"]);
  });

  it("without a network the phone's copy says it, and the scan stays", async () => {
    const tab = await keepOneScan();
    goOnline();
    await until(() => tab.waits() === "Ready to confirm (1)");
    await saveOnAnotherDevice({ shelf: "Study" });
    await openTab();
    await aMoment();
    goOffline();
    await tab.review();
    const step = tab.sheet()?.step;
    expect(step?.kind === "offline" && step.answer).toMatchObject({ kind: "owned", copies: [{ shelf: "Study" }] });
    tab.on().discard();
    await aMoment();
    expect(phone.waiting()).toHaveLength(1);
  });
});

describe("the page is left while it saves", () => {
  let copies = 0;

  it("the scan is reviewed and saved again before the first answer", async () => {
    const tab = await keepOneScan();
    goOnline();
    await tab.review();
    let answer: () => void = () => undefined;
    server.slow = new Promise((done) => (answer = done));
    tab.save();
    tab.leaveThePage();
    tab.returnToThePage();
    await tab.review();
    tab.save();
    expect(server.saves).toBe(2);

    answer();
    await until(() => server.answered === 2);
    copies = (await server.books()).length;
  });

  it("the library has one copy", () => {
    expect(copies).toBe(1);
  });
});

describe("the lookup of a book the library has is refused", () => {
  let copies = 0;

  it("the book is added by hand", async () => {
    const tab = await openTab();
    await tab.scan("found");
    await tab.saveAndWait();
    expect(await server.books()).toHaveLength(1);

    server.lookup = "is refused";
    await tab.scan("failed");
    tab.on().byHand();
    expect(tab.step()).toBe("form");
    await tab.saveAndWait();
    copies = (await server.books()).length;
  });

  it("the library has one copy", () => {
    expect(copies).toBe(1);
  });
});

describe("one book is kept for later twice", () => {
  let afterTwoPresses = 0;
  let afterTwoTabs = 0;

  it('"Look it up later" is pressed twice, before the scan is stored', async () => {
    goOffline();
    const tab = await openTab();
    await tab.scan("failed");
    tab.on().lookLater(HOBBIT, null);
    tab.on().lookLater(HOBBIT, null);
    await until(() => tab.step() === "ready");
    await aMoment();
    expect(phone.waiting()).not.toEqual([]);
    afterTwoPresses = phone.waiting().length;
  });

  it("each of two tabs keeps it", async () => {
    goOffline();
    const one = await openTab();
    const other = await openTab();
    await one.scan("failed");
    await one.keepForLater();
    await other.scan("failed");
    await other.keepForLater();
    expect(phone.waiting()).not.toEqual([]);
    afterTwoTabs = phone.waiting().length;
  });

  it("two presses keep it once", () => {
    expect(afterTwoPresses).toBe(1);
  });

  it("two tabs keep it once", () => {
    expect(afterTwoTabs).toBe(1);
  });
});

describe('"Look up again" finds the book of a scan that waits', () => {
  let stillWaits: string | null = null;

  it("the book is saved", async () => {
    const tab = await keepOneScan();
    server.lookup = "a source is down";
    goOnline();
    await tab.review();
    expect(tab.step()).toBe("form");
    server.lookup = "found";
    tab.on().retry();
    await until(() => tab.step() === "found");
    await tab.saveAndWait();
    expect(await server.books()).toHaveLength(1);
    expect(tab.step()).toBe("ready");
    stillWaits = tab.waits();
  });

  it("the scan doesn't wait any more", () => {
    expect(stillWaits).toBeNull();
  });
});

describe('a scan kept with a shelf is saved after "Look up again"', () => {
  it("the book is on that shelf and the list is empty", async () => {
    const tab = await keepOneScan("Study");
    server.lookup = "a source is down";
    goOnline();
    await tab.review();
    server.lookup = "found";
    tab.on().retry();
    await until(() => tab.step() === "found");
    await tab.saveAndWait();
    expect((await server.books()).map((book) => book.shelf)).toEqual(["Study"]);
    expect(tab.waits()).toBeNull();
    expect(phone.waiting()).toEqual([]);
  });
});

describe("a removed scan is still in the store", () => {
  const shown: Record<string, string | null> = {};
  const shownNextTime: Record<string, string | null> = {};

  async function removeItWhile(trouble: "refusesToDelete" | "stopsWorking") {
    const tab = await keepOneScan();
    await tab.openList();
    phone[trouble] = true;
    tab.on().removeQueued(tab.sheet()?.queue[0]?.id ?? 0);
    await aMoment();
    tab.on().discard();
    shown[trouble] = tab.waits();
    phone[trouble] = false;
    const next = await openTab();
    await aMoment();
    shownNextTime[trouble] = next.waits();
  }

  it("because the browser refused to delete it, and the next page shows it", async () => {
    await removeItWhile("refusesToDelete");
    expect(shownNextTime.refusesToDelete).toBe("Waiting to look up (1)");
  });

  it("because the page was closed first, and the next page shows it", async () => {
    await removeItWhile("stopsWorking");
    expect(shownNextTime.stopsWorking).toBe("Waiting to look up (1)");
  });

  it("the page said so when the browser refused", () => {
    expect(shown.refusesToDelete).toBe(shownNextTime.refusesToDelete);
  });

  it("the page still showed it when it was closed", () => {
    expect(shown.stopsWorking).toBe(shownNextTime.stopsWorking);
  });
});

/** Two books kept without a network, which is back afterwards, with no "online" event to say so. */
async function keepTwoScans() {
  const queue = await import("./queueStore");
  await queue.queueScan(HOBBIT, null);
  await queue.queueScan(ISIDOR, null);
  server.network = true;
  browser.onLine = true;
}

async function statesOf(tab: Awaited<ReturnType<typeof openTab>>) {
  await tab.openList();
  const states = tab.sheet()?.queue.map((item) => item.state);
  tab.on().discard();
  return states;
}

async function twoWaitAndOneIsRefused(status: number) {
  goOffline();
  const tab = await openTab();
  await keepTwoScans();
  server.refusals = [status];
  tab.leaveThePage();
  tab.returnToThePage();
  await until(() => server.lookups > 0);
  await aMoment();
  return tab;
}

describe("a lookup is refused for now", () => {
  it.each([401, 429, 502])("after a %i both scans wait, and opening Add a book again looks both up", async (status) => {
    const tab = await twoWaitAndOneIsRefused(status);
    expect(server.lookups).toBe(1);
    expect(await statesOf(tab)).toEqual(["waiting", "waiting"]);

    tab.leaveThePage();
    tab.returnToThePage();
    await until(() => tab.waits() === "Ready to confirm (2)");
    expect(server.lookups).toBe(3);
  });

  it("a page that comes back to the front looks them up, and one that is hidden doesn't", async () => {
    const tab = await twoWaitAndOneIsRefused(503);
    shown.visibilityState = "hidden";
    shown.dispatchEvent(new Event("visibilitychange"));
    await aMoment();
    expect(server.lookups).toBe(1);

    shown.visibilityState = "visible";
    shown.dispatchEvent(new Event("visibilitychange"));
    await until(() => tab.waits() === "Ready to confirm (2)");
  });

  it("after a 400 that scan has failed, and the next one is looked up", async () => {
    const tab = await twoWaitAndOneIsRefused(400);
    await until(() => server.lookups === 2);
    await aMoment();
    expect(await statesOf(tab)).toEqual(["failed", "answered"]);
    expect(server.lookups).toBe(2);
  });
});

describe("the sign-in gate and the waiting scans", () => {
  it("looks them up once somebody is signed in, and not after they are signed out", async () => {
    goOffline();
    const hooks = await openElsewhere();
    const ward = "../../vendor/ward/ward-auth-react.js";
    vi.doMock(ward, async (original) => ({
      ...(await original<object>()),
      useSession: () => ({ status: "signed_in" }),
    }));
    const { AuthGate } = await import("../auth/AuthGate");
    await keepTwoScans();
    await aMoment();
    expect(server.lookups).toBe(0);

    server.refusals = [503];
    const gate = hooks.mount(() => AuthGate({ children: null }));
    open(
      hooks,
      find(gate.tree, (el) => "children" in el.props),
    );
    await until(() => server.lookups === 1);
    await aMoment();

    hooks.unmount();
    goOnline();
    await aMoment();
    expect(server.lookups).toBe(1);
    vi.doUnmock(ward);
  });
});

describe("a page that opened before the session answered", () => {
  /** The phone says it is online, and the server can't be reached. */
  async function openUnanswered() {
    await keepOneScan();
    browser.onLine = true;
    const tab = await openTab();
    const { askSession } = await import("../auth/session");
    await askSession();
    return tab;
  }

  it("shows the waiting scans and keeps a new one, and looks nothing up", async () => {
    const tab = await openUnanswered();
    await until(() => tab.waits() === "Waiting to look up (1)");
    server.network = true;
    tab.leaveThePage();
    tab.returnToThePage();
    await tab.scan("failed");
    await tab.keepForLater("Study");
    await aMoment();
    expect(tab.waits()).toBe("Waiting to look up (1)");
    expect(server.lookups).toBe(0);
  });

  it("asks who is signed in first when Try again is pressed, and then looks the book up", async () => {
    const tab = await openUnanswered();
    await tab.scan("failed");
    tab.on().retry();
    await until(() => tab.step() === "failed");
    expect(server.lookups).toBe(0);

    server.network = true;
    tab.on().retry();
    await until(() => tab.step() === "found");
  });
});
