import { act, createElement, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADD_BOOK,
  askBeforeLeaving,
  bookRoute,
  goBack,
  IMPORT_CSV,
  LIBRARY,
  LOGIN,
  matchRoute,
  navigate,
  pathFor,
  placeOf,
  ADD_TO_WISHLIST,
  WISHLIST,
  replaceWithCanonical,
  route,
  ROUTES,
  sameRoute,
  startRouter,
  STATS,
  type Route,
  usePathname,
} from "./router";
import { createTab } from "./testing/tab";

const BASE = "/shelfmark/";

describe("matchRoute", () => {
  it("matches the four routes", () => {
    expect(matchRoute("/shelfmark/", BASE)).toEqual(LIBRARY);
    expect(matchRoute("/shelfmark", BASE)).toEqual(LIBRARY);
    expect(matchRoute("/shelfmark/add", BASE)).toEqual(ADD_BOOK);
    expect(matchRoute("/shelfmark/add/", BASE)).toEqual(ADD_BOOK);
    expect(matchRoute("/shelfmark/wishlist", BASE)).toEqual(WISHLIST);
    expect(matchRoute("/shelfmark/wishlist/add", BASE)).toEqual(ADD_TO_WISHLIST);
    expect(matchRoute("/shelfmark/login", BASE)).toEqual(LOGIN);
    expect(matchRoute("/shelfmark/books/12", BASE)).toEqual({ name: "book", params: { id: "12" } });
    expect(matchRoute("/shelfmark/books/12/", BASE)).toEqual(bookRoute(12));
  });

  it("forgives doubled slashes", () => {
    expect(matchRoute("/shelfmark//books//7", BASE)).toEqual(bookRoute(7));
  });

  it("decodes a parameter", () => {
    expect(matchRoute("/shelfmark/books/a%20b", BASE)).toEqual(bookRoute("a b"));
  });

  it("has no route for unknown paths, paths outside the base, or broken parameters", () => {
    for (const path of [
      "/shelfmark/nope",
      "/shelfmark/books",
      "/shelfmark/books/",
      "/shelfmark/books/1/2",
      "/shelfmark/books/%E0%A4%A",
      "/shelfmark/books/%20",
      "/shelfmark/add/extra",
      "/shelfmarkx/add",
      "/satchel/add",
      "/",
    ]) {
      expect(matchRoute(path, BASE), path).toBeNull();
    }
  });

  it("follows a different base", () => {
    expect(matchRoute("/", "/")).toEqual(LIBRARY);
    expect(matchRoute("/books/3", "/")).toEqual(bookRoute(3));
    expect(matchRoute("/apps/shelfmark/add", "/apps/shelfmark/")).toEqual(ADD_BOOK);
    expect(matchRoute("/apps/shelfmark", "/apps/shelfmark/")).toEqual(LIBRARY);
    expect(matchRoute("/shelfmark/add", "/apps/shelfmark/")).toBeNull();
  });

  it("reads the base from the build when none is given", () => {
    vi.stubEnv("BASE_URL", "/elsewhere/");
    try {
      expect(matchRoute("/elsewhere/add")).toEqual(ADD_BOOK);
      expect(matchRoute("/shelfmark/add")).toBeNull();
      expect(pathFor(bookRoute(5))).toBe("/elsewhere/books/5");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("takes a new route from one table line, parameters and all", () => {
    const table = { ...ROUTES, devExample: "/dev/example", shelf: "/shelves/:room/:shelf" };
    expect(matchRoute("/shelfmark/dev/example", BASE, table)).toEqual({ name: "devExample", params: {} });
    expect(matchRoute("/shelfmark/shelves/Living%20room/A2", BASE, table)).toEqual({
      name: "shelf",
      params: { room: "Living room", shelf: "A2" },
    });
    expect(matchRoute("/shelfmark/dev/example", BASE)).toBeNull();
  });
});

describe("pathFor", () => {
  it("writes the canonical paths", () => {
    expect(pathFor(LIBRARY, BASE)).toBe("/shelfmark/");
    expect(pathFor(ADD_BOOK, BASE)).toBe("/shelfmark/add");
    expect(pathFor(LOGIN, BASE)).toBe("/shelfmark/login");
    expect(pathFor(bookRoute(12), BASE)).toBe("/shelfmark/books/12");
    expect(pathFor(LIBRARY, "/")).toBe("/");
  });

  it("round-trips through matchRoute", () => {
    const routes: Route[] = [
      LIBRARY,
      ADD_BOOK,
      LOGIN,
      bookRoute(1),
      bookRoute("with/slash and space"),
      route("book", { id: "ș" }),
    ];
    for (const each of routes) {
      const path = pathFor(each, BASE);
      expect(path.startsWith(BASE)).toBe(true);
      expect(matchRoute(path, BASE)).toEqual(each);
    }
  });
});

describe("sameRoute and placeOf", () => {
  it("compares names and parameters", () => {
    expect(sameRoute(bookRoute(1), bookRoute("1"))).toBe(true);
    expect(sameRoute(bookRoute(1), bookRoute(2))).toBe(false);
    expect(sameRoute(LIBRARY, ADD_BOOK)).toBe(false);
  });

  it("puts a book inside the Library, and login in no place", () => {
    expect(placeOf(LIBRARY)).toBe("library");
    expect(placeOf(bookRoute(4))).toBe("library");
    expect(placeOf(ADD_BOOK)).toBe("add");
    expect(placeOf(WISHLIST)).toBe("wishlist");
    expect(placeOf(ADD_TO_WISHLIST)).toBe("wishlist");
    expect(placeOf(LOGIN)).toBeNull();
  });
});

describe("navigation", () => {
  function fakeWindow(start: string) {
    const entries: { path: string; state: unknown }[] = [{ path: start, state: null }];
    let index = 0;
    const events: string[] = [];
    const location = { pathname: start, search: "", hash: "" };
    const sync = () => {
      const [path = "", hash = ""] = (entries[index]?.path ?? "").split("#");
      const [pathname = "", search = ""] = path.split("?");
      location.pathname = pathname;
      location.search = search ? `?${search}` : "";
      location.hash = hash ? `#${hash}` : "";
    };
    sync();
    const history = {
      get state() {
        return entries[index]?.state ?? null;
      },
      pushState(state: unknown, _title: string, path: string) {
        entries.splice(index + 1, entries.length, { path, state });
        index += 1;
        sync();
      },
      replaceState(state: unknown, _title: string, path: string) {
        entries[index] = { path, state };
        sync();
      },
      back() {
        index -= 1;
        sync();
        events.push("popstate");
      },
    };
    vi.stubGlobal("window", {
      location,
      history,
      scrollTo: () => events.push("scroll"),
      dispatchEvent: (event: Event) => events.push(event.type),
    });
    return { entries: () => entries.map((entry) => entry.path), index: () => index, events, location };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("pushes a new entry without a reload, and skips a visit to the page you're on", () => {
    vi.stubEnv("BASE_URL", BASE);
    const win = fakeWindow("/shelfmark/");
    navigate(ADD_BOOK);
    expect(win.entries()).toEqual(["/shelfmark/", "/shelfmark/add"]);
    expect(win.events).toEqual(["scroll", "shelfmark:navigate"]);
    navigate(ADD_BOOK);
    expect(win.entries()).toHaveLength(2);
  });

  it("replaces the entry when asked", () => {
    vi.stubEnv("BASE_URL", BASE);
    const win = fakeWindow("/shelfmark/login");
    navigate(LIBRARY, { replace: true });
    expect(win.entries()).toEqual(["/shelfmark/"]);
  });

  it("keeps the query and hash when tidying an address", () => {
    vi.stubEnv("BASE_URL", BASE);
    const win = fakeWindow("/shelfmark/books/3/?from=ward#top");
    replaceWithCanonical(bookRoute(3));
    expect(win.entries()).toEqual(["/shelfmark/books/3?from=ward#top"]);
  });

  it("goes Back when the entry behind is where the link points, and visits it otherwise", () => {
    vi.stubEnv("BASE_URL", BASE);
    const win = fakeWindow("/shelfmark/");
    navigate(bookRoute(1));
    goBack(LIBRARY);
    expect(win.index()).toBe(0);
    expect(win.location.pathname).toBe("/shelfmark/");

    navigate(ADD_BOOK);
    navigate(bookRoute(2));
    goBack(LIBRARY);
    expect(win.entries()).toEqual(["/shelfmark/", "/shelfmark/add", "/shelfmark/books/2", "/shelfmark/"]);

    const deep = fakeWindow("/shelfmark/books/9");
    goBack(LIBRARY);
    expect(deep.entries()).toEqual(["/shelfmark/books/9", "/shelfmark/"]);
  });
});

describe("a page that asks before it is left", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  let close = () => {};
  afterEach(async () => {
    await act(async () => close());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Library, Stats, Wishlist, Add a book, Import, Stats and Wishlist, and back on Add a book with text typed. */
  async function typedForm(browser?: "Chrome" | "Firefox") {
    const tab = createTab("/", browser);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("window", tab.window);
    vi.stubGlobal("document", tab.page.document);
    startRouter();
    const asked: (() => void)[] = [];
    let lift = () => {};
    const Form = () => {
      const [typed, setTyped] = useState("");
      const changed = typed !== "";
      useEffect(() => (changed ? (lift = askBeforeLeaving((leave) => asked.push(leave))) : undefined), [changed]);
      return createElement("input", {
        onChange: (event: { target: { value: string } }) => setTyped(event.target.value),
      });
    };
    const App = () => {
      const path = usePathname();
      return path === "/add" ? createElement(Form) : createElement("p", null, path);
    };
    const { createRoot } = await import("react-dom/client");
    const root = createRoot(tab.page.root as unknown as Element);
    close = () => root.unmount();
    const draw = () => act(async () => root.render(createElement(App)));
    await draw();
    const open = (to: Route) => act(async () => navigate(to));
    for (const to of [STATS, WISHLIST, ADD_BOOK, IMPORT_CSV, STATS, WISHLIST]) await open(to);
    tab.press(-3);
    await tab.settle();
    await act(async () => tab.page.type("Middlemarch"));
    return {
      tab,
      asked,
      open,
      draw,
      lift: () => lift(),
      goBack: (to: Route) => act(async () => goBack(to)),
      press: async (...steps: number[]) => {
        tab.press(...steps);
        await tab.settle();
      },
      /** The time in which no further press comes. */
      quiet: async () => {
        await act(async () => vi.advanceTimersByTime(100));
        await tab.settle();
      },
      leave: async () => {
        await act(async () => asked.at(-1)?.());
        await tab.settle();
      },
      /** What is on the screen, and where the tab stands: its address, the depth in the entry and its place. */
      form: () => [tab.page.typed(), tab.path(), tab.depth(), tab.at(), tab.reloads()],
      shown: () => [tab.page.text(), tab.path(), tab.at()],
    };
  }
  const UNTOUCHED = ["Middlemarch", "/add", 3, 3, 0];

  it("holds a link until the answer, and then follows it", async () => {
    const page = await typedForm();
    await page.open(STATS);
    expect(page.asked).toHaveLength(1);
    expect(page.form()).toEqual(UNTOUCHED);
    expect(page.tab.paths()).toHaveLength(7);
    await page.leave();
    expect(page.shown()).toEqual(["/stats", "/stats", 4]);
  });

  it("doesn't ask about a link to the page it is on", async () => {
    const page = await typedForm();
    await page.open(ADD_BOOK);
    expect(page.asked).toHaveLength(0);
  });

  it("holds the page's own way back before the address changes", async () => {
    const page = await typedForm();
    await page.goBack(WISHLIST);
    expect(page.asked).toHaveLength(1);
    expect(page.form()).toEqual(UNTOUCHED);
    await page.leave();
    expect(page.shown()).toEqual(["/wishlist", "/wishlist", 2]);
  });

  it.each([
    ["one Back", -1, "/wishlist", 2],
    ["three steps back", -3, "/", 0],
    ["a Forward", 1, "/import", 4],
  ])("puts the address back after %s, asks, and then makes the same steps", async (_name, steps, path, at) => {
    const page = await typedForm();
    await page.press(steps);
    expect(page.asked).toHaveLength(1);
    expect(page.form()).toEqual(UNTOUCHED);
    await page.leave();
    expect(page.shown()).toEqual([path, path, at]);
  });

  it("keeps the page and its text while the address is another one", async () => {
    const page = await typedForm();
    const { history } = page.tab.window;
    const go = vi.spyOn(history, "go").mockImplementation(() => undefined);
    await page.press(-1);
    expect(page.tab.path()).toBe("/wishlist");
    await act(async () => page.tab.page.type("Middlemarch, 1871"));
    await page.draw();
    expect(page.tab.page.typed()).toBe("Middlemarch, 1871");
    expect(page.asked).toHaveLength(0);
    go.mockRestore();
    history.go(1);
    await page.tab.settle();
    expect(page.asked).toHaveLength(1);
  });

  it("puts the address back again when Back or Forward is pressed while the question is open", async () => {
    const page = await typedForm();
    await page.press(-1);
    await page.press(-2);
    expect(page.form()).toEqual(UNTOUCHED);
    await page.press(1);
    expect(page.form()).toEqual(UNTOUCHED);
  });

  it("still goes where the first press led after a jump to an earlier visit of the same page", async () => {
    const page = await typedForm();
    page.lift();
    await page.press(1);
    await page.open(ADD_BOOK);
    await act(async () => page.tab.page.type("Middlemarch"));
    expect(page.tab.paths()).toEqual(["/", "/stats", "/wishlist", "/add", "/import", "/add"]);
    await page.press(-1);
    await page.press(-2);
    expect([page.asked.length, ...page.form()]).toEqual([1, "Middlemarch", "/add", 3, 3, 0]);
    await page.leave();
    expect(page.shown()).toEqual(["/import", "/import", 4]);
  });

  it("asks again after a visit to the tab's first page", async () => {
    const page = await typedForm();
    await page.press(-3);
    await page.leave();
    await page.press(3);
    await act(async () => page.tab.page.type("Romola"));
    await page.press(-3);
    expect([page.asked.length, ...page.form()]).toEqual([2, "Romola", "/add", 3, 3, 0]);
  });

  it("leads to the same pages as before once the question is answered with staying", async () => {
    const page = await typedForm();
    await page.press(-2);
    await page.open(LIBRARY);
    await page.press(1);
    expect(page.tab.paths()).toEqual(["/", "/stats", "/wishlist", "/add", "/import", "/stats", "/wishlist"]);
    page.lift();
    await page.press(1);
    expect(page.shown()).toEqual(["/import", "/import", 4]);
    await page.press(-1);
    expect(page.form().slice(1)).toEqual(["/add", 3, 3, 0]);
    page.lift();
    await page.press(-1);
    expect(page.shown()).toEqual(["/wishlist", "/wishlist", 2]);
  });

  it.each(["Chrome", "Firefox"] as const)("comes to rest after quick presses in %s", async (browser) => {
    const page = await typedForm(browser);
    await page.press(-1, -1);
    await page.quiet();
    expect(page.form()).toEqual(UNTOUCHED);
    expect(page.asked).toHaveLength(1);
    await page.leave();
    expect(page.shown()).toEqual(["/wishlist", "/wishlist", 2]);
  });

  it("counts the entry that Skip to content makes, and doesn't ask about it", async () => {
    const page = await typedForm();
    for (const press of [1, 2]) {
      await act(async () => page.tab.pressHash("main"));
      expect([press, page.asked.length, page.tab.paths().at(-1), page.tab.depth()]).toEqual([press, 0, "/add#main", 4]);
    }
    await page.press(-4);
    expect(page.asked).toHaveLength(1);
    expect(page.form()).toEqual(["Middlemarch", "/add#main", 4, 4, 0]);
    await page.leave();
    expect(page.shown()).toEqual(["/", "/", 0]);
  });

  it("lets every move through once the form lets go", async () => {
    const page = await typedForm();
    page.lift();
    await page.press(-1);
    expect(page.shown()).toEqual(["/wishlist", "/wishlist", 2]);
    await page.open(STATS);
    expect([page.shown(), page.asked.length]).toEqual([["/stats", "/stats", 3], 0]);
  });
});
