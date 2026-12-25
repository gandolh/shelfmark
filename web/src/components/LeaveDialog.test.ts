import type { Book } from "@shelfmark/shared";
import { act, createElement, lazy, Suspense } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ManualForm } from "../add/ManualForm";
import { initialFlow } from "../add/flow";
import { EditForm } from "../book/EditForm";
import { book } from "../library/test-books";
import { bookRoute, LIBRARY, navigate, startRouter, STATS, usePathname, WISHLIST, type Route } from "../router";
import { ANDROID, COMPUTER, createCloseWatchers } from "../testing/close-watcher";
import { createPage } from "../testing/dom";
import { createTab } from "../testing/tab";

// Base UI needs a real DOM to place and focus things. This stands in for its parts; the wrappers are the real ones.
vi.mock("@base-ui/react/dialog", async () => ({ Dialog: (await import("../testing/popups")).popup() }));
// The pickers and the cover are Base UI and the camera. None of them is what is typed here.
vi.mock("../add/CipReader", () => ({ CipReader: () => null }));
vi.mock("../add/CoverCapture", () => ({ CoverCapture: () => null }));
vi.mock("../add/ShelfPicker", () => ({ ShelfPicker: () => null }));
vi.mock("../add/StatusPicker", () => ({ StatusPicker: () => null }));
vi.mock("../book/RatingField", () => ({ RatingField: () => null }));
vi.mock("../books/store", () => ({ useBooks: () => ({ books: [] }), freshBooks: () => Promise.resolve([]) }));

const THE_ODYSSEY: Book = book({ title: "The Odyssey", authors: ["Homer"] });

/** The pages of the tab before this one: the app's own, then those of other sites. The browser tells apart only these. */
interface Before {
  app: number;
  otherSites: number;
}

async function onAndroid(form: React.ReactNode, before?: Before) {
  const watchers = createCloseWatchers();
  const page = createPage();
  const back = vi.fn();
  const instead: string[] = [];
  let scrolledTo = 300;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", {
    CloseWatcher: watchers.CloseWatcher,
    // React asks once, as it loads, whether the browser tells it about typing.
    document: page.document,
    location: { protocol: "about:" },
    HTMLIFrameElement: class {},
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    scrollTo: (_x: number, y: number) => (scrolledTo = y),
    dispatchEvent: () => true,
    history: {
      back,
      length: before && 1 + before.app + before.otherSites,
      replaceState: (_state: unknown, _title: string, path: string) => instead.push(path),
    },
    navigation: before && { canGoBack: before.app > 0, entries: () => Array.from({ length: 1 + before.app }) },
  });
  vi.stubGlobal("document", page.document);
  vi.stubGlobal("navigator", { userAgent: ANDROID });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(page.root as unknown as Element);
  await act(async () => root.render(form));
  return {
    page,
    left: () => back.mock.calls.length,
    /** The pages that took this one's place in the tab. */
    instead,
    scrolledTo: () => scrolledTo,
    back: () => act(async () => watchers.back()),
    type: (text: string, at = 0) => act(async () => page.type(text, at)),
    fieldNamed: (label: string) =>
      [...page.root.all()]
        .filter((element) => element.nodeName === "INPUT")
        .findIndex((element) => element.attributes.get("aria-label") === label),
    press: (label: string) => act(async () => page.press(label)),
    asks: () => page.text().includes("Leave without saving?"),
  };
}

let close = () => {};
afterEach(async () => {
  await act(async () => close());
  close = () => {};
  vi.unstubAllGlobals();
});

function empty() {
  const { step } = initialFlow("manual");
  if (step.kind !== "form") throw new Error("By hand starts on its form.");
  return { ...step.initial, shelf: step.initial.shelf ?? null };
}

const editForm = (onSave = () => Promise.resolve()) =>
  createElement(EditForm, { book: THE_ODYSSEY, onSave, onCancel: () => undefined });
const byHand = (saving = false) =>
  createElement(ManualForm, {
    initial: empty(),
    shelves: [],
    onSubmit: () => undefined,
    submitLabel: "Add",
    saving,
  });

describe.each([
  ["the edit form", editForm, "The Odyssey", "Your changes to this book aren't saved."],
  ["the by-hand form", byHand, "", "This book isn't saved yet."],
] as const)("Back on %s", (_name, form, title, text) => {
  it("leaves an untouched form alone", async () => {
    const device = await onAndroid(form());
    expect(await device.back()).toBe("page left");
  });

  it("asks once something is typed, and keeps it on Keep editing", async () => {
    const device = await onAndroid(form());
    await device.type("Ilíada");
    expect(await device.back()).toBe("taken");
    expect(device.page.text()).toContain(text);
    await device.press("Keep editing");
    expect([device.asks(), device.page.typed(), device.left()]).toEqual([false, "Ilíada", 0]);
  });

  it("takes a Back on the question as Keep editing, and asks again after it", async () => {
    const device = await onAndroid(form());
    await device.type("Ilíada");
    await device.back();
    await device.back();
    expect([device.asks(), device.page.typed(), device.left()]).toEqual([false, "Ilíada", 0]);
    await device.back();
    expect(device.asks()).toBe(true);
  });

  it("goes back on Leave without saving, and is out of the way after it", async () => {
    const device = await onAndroid(form());
    await device.type("Ilíada");
    await device.back();
    await device.press("Leave without saving");
    expect(device.left()).toBe(1);
    expect(await device.back()).toBe("page left");
  });

  it("asks nothing when the text is changed back", async () => {
    const device = await onAndroid(form());
    await device.type("Ilíada");
    await device.type(title);
    expect(await device.back()).toBe("page left");
  });
});

describe.each([
  ["Subjects", "Add to subjects"],
  ["Tags", "Add to tags"],
])("Back with a word typed in %s and not entered", (_field, label) => {
  it("asks, and keeps the word on Keep editing", async () => {
    const device = await onAndroid(editForm());
    const at = device.fieldNamed(label);
    await device.type("myth", at);
    expect(await device.back()).toBe("taken");
    expect(device.asks()).toBe(true);
    await device.press("Keep editing");
    expect([device.asks(), device.page.typed(at), device.left()]).toEqual([false, "myth", 0]);
  });

  it.each(["   ", ""])("asks nothing once only %j is left of it", async (left) => {
    const device = await onAndroid(editForm());
    const at = device.fieldNamed(label);
    await device.type("myth", at);
    await device.type(left, at);
    expect(await device.back()).toBe("page left");
  });

  it("asks nothing once a comma has entered a word the book has already", async () => {
    const tagged: Book = { ...THE_ODYSSEY, subjects: ["Epic"], tags: ["epic"] };
    const device = await onAndroid(
      createElement(EditForm, { book: tagged, onSave: () => Promise.resolve(), onCancel: () => undefined }),
    );
    const at = device.fieldNamed(label);
    await device.type("epic", at);
    await device.type("epic,", at);
    expect(device.page.typed(at)).toBe("");
    expect(await device.back()).toBe("page left");
  });
});

describe("Leave without saving", () => {
  const leave = async (before: Before) => {
    const device = await onAndroid(byHand(), before);
    await device.type("Ilíada");
    await device.back();
    await device.press("Leave without saving");
    return device;
  };

  it("puts the Library in the form's place when the tab has no page before it", async () => {
    const device = await leave({ app: 0, otherSites: 0 });
    expect([device.asks(), device.instead, device.left()]).toEqual([false, ["/"], 0]);
    expect(device.scrolledTo()).toBe(0);
    expect(await device.back()).toBe("page left");
  });

  it.each([
    ["the app's page before the form", { app: 1, otherSites: 0 }],
    ["the site the tab came from", { app: 0, otherSites: 1 }],
  ])("goes back to %s", async (_name, before) => {
    const device = await leave(before);
    expect([device.instead, device.left()]).toEqual([[], 1]);
  });
});

describe("Back on a form that is saving", () => {
  it("waits for the answer, without a question", async () => {
    const device = await onAndroid(byHand(true));
    expect(await device.back()).toBe("taken");
    expect(device.asks()).toBe(false);
    expect(await device.back()).toBe("taken");
    expect(device.asks()).toBe(false);
  });
});

/** The Library, a book and that book's page once more with a form on it, as somebody on a computer opened them. */
async function onComputer(form: React.ReactNode) {
  const tab = createTab("/");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", tab.window);
  vi.stubGlobal("document", tab.page.document);
  vi.stubGlobal("navigator", { userAgent: COMPUTER });
  startRouter();
  const Loading = lazy(() => new Promise<never>(() => undefined));
  const App = () => {
    const path = usePathname();
    if (path === "/books/2") return createElement(Suspense, null, form);
    if (path === "/stats") return createElement(Suspense, null, createElement(Loading));
    return createElement("p", null, `The page ${path}`);
  };
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(tab.page.root as unknown as Element);
  close = () => root.unmount();
  await act(async () => root.render(createElement(App)));
  const link = (to: Route) => act(async () => navigate(to));
  await link(bookRoute(1));
  await link(bookRoute(2));
  const press = async (label: string) => {
    await act(async () => tab.page.press(label));
    await tab.settle();
  };
  return {
    tab,
    link,
    press,
    browser: async (steps: number) => {
      tab.press(steps);
      await tab.settle();
    },
    type: (text: string) => act(async () => tab.page.type(text)),
    asks: () => tab.page.text().includes("Leave without saving?"),
    form: () => [tab.page.typed(), tab.path(), tab.at()],
  };
}

describe.each([
  ["the edit form", editForm, "Your changes to this book aren't saved."],
  ["the by-hand form", byHand, "This book isn't saved yet."],
] as const)("On a computer, %s", (_name, form, text) => {
  const LINK = ["a link", (page: Awaited<ReturnType<typeof onComputer>>) => page.link(WISHLIST), "/wishlist"] as const;
  const BACK = ["Back", (page: Awaited<ReturnType<typeof onComputer>>) => page.browser(-1), "/books/1"] as const;
  const TWO = ["two steps", (page: Awaited<ReturnType<typeof onComputer>>) => page.browser(-2), "/"] as const;

  it.each([LINK, BACK, TWO])("asks about %s once something is typed, and stays on Keep editing", async (_, go) => {
    const page = await onComputer(form());
    await page.type("Ilíada");
    await go(page);
    expect(page.tab.page.text()).toContain(text);
    await page.press("Keep editing");
    expect([page.asks(), ...page.form()]).toEqual([false, "Ilíada", "/books/2", 2]);
    await go(page);
    expect(page.asks()).toBe(true);
  });

  it.each([LINK, BACK, TWO])("follows %s on Leave without saving", async (_, go, path) => {
    const page = await onComputer(form());
    await page.type("Ilíada");
    await go(page);
    await page.press("Leave without saving");
    expect([page.tab.page.text(), page.tab.path()]).toEqual([`The page ${path}`, path]);
  });

  it.each([LINK, BACK])("lets %s go at once when nothing was typed", async (_, go, path) => {
    const page = await onComputer(form());
    await go(page);
    expect([page.tab.page.text(), page.tab.path()]).toEqual([`The page ${path}`, path]);
  });

  it("takes the question away before the next page has loaded", async () => {
    const page = await onComputer(form());
    await page.type("Ilíada");
    await page.link(STATS);
    await page.press("Leave without saving");
    expect([page.asks(), page.tab.path()]).toEqual([false, "/stats"]);
  });

  it("keeps the first question while it is open, whatever is pressed then", async () => {
    const page = await onComputer(form());
    await page.type("Ilíada");
    await page.link(WISHLIST);
    await page.browser(-2);
    await page.link(LIBRARY);
    expect([page.asks(), ...page.form()]).toEqual([true, "Ilíada", "/books/2", 2]);
    await page.press("Leave without saving");
    expect(page.tab.path()).toBe("/wishlist");
  });

  it.each([LINK, BACK])("lets %s go while the save is on its way", async (_, go, path) => {
    const page = await onComputer(form === byHand ? byHand(true) : editForm(() => new Promise(() => undefined)));
    await page.type("Ilíada");
    if (form !== byHand) await page.press("Save");
    expect(page.tab.page.text()).toContain("Saving…");
    await go(page);
    expect([page.asks(), page.tab.path()]).toEqual([false, path]);
  });
});
