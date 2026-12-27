import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { askBeforeLeaving, bookRoute, navigate, startRouter } from "../router";
import { createTab } from "../testing/tab";
import { AppShell } from "./AppShell";

// The pages and the bar have tests of their own. Here is only what is around them.
vi.mock("../library/LibraryPage", () => ({ LibraryPage: () => "The Library" }));
vi.mock("../book/BookPage", () => ({ BookPage: () => "A book" }));
vi.mock("./TopBar", () => ({ TopBar: () => null }));

type Tab = ReturnType<typeof createTab>;
let tab: Tab;
let close = () => {};

/** Somebody opened a book from the Library. */
beforeEach(async () => {
  tab = createTab("/");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", tab.window);
  vi.stubGlobal("document", tab.page.document);
  startRouter();
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(tab.page.root as unknown as Element);
  close = () => root.unmount();
  await act(async () => root.render(createElement(AppShell)));
  await act(async () => navigate(bookRoute(1)));
  await vi.waitFor(() => expect(tab.page.text()).toContain("A book"));
});
afterEach(async () => {
  await act(async () => close());
  vi.unstubAllGlobals();
});

function element(name: string) {
  const found = [...tab.page.root.all()].find((one) => one.nodeName === name);
  if (found === undefined) throw new Error(`The page has no ${name}.`);
  return found;
}

/** A press on "Skip to content". The browser follows the link unless the page stops it, in this tab without a key. */
async function skip(keys: { ctrlKey?: true; metaKey?: true; shiftKey?: true; altKey?: true } = {}) {
  const link = element("A");
  const place = { focused: false, inView: false };
  Object.assign(element("MAIN"), {
    focus: () => (place.focused = true),
    scrollIntoView: () => (place.inView = true),
  });
  const press = Object.assign(new Event("click", { bubbles: true, cancelable: true }), { button: 0, ...keys });
  Object.defineProperty(press, "target", { value: link });
  await act(async () => void tab.page.root.dispatchEvent(press));
  const followed = !press.defaultPrevented;
  if (followed && Object.keys(keys).length === 0) await act(async () => tab.pressHash("main"));
  return { ...place, followed };
}

const back = async () => {
  tab.press(-1);
  await tab.settle();
};

describe("Skip to content", () => {
  it("moves the focus to the content, and leaves the address and the history alone", async () => {
    expect(await skip()).toEqual({ focused: true, inView: true, followed: false });
    expect([tab.path(), tab.paths(), tab.at()]).toEqual(["/books/1", ["/", "/books/1"], 1]);
  });

  it("is no step of its own: Back leads to the page before, also after two presses", async () => {
    await skip();
    await skip();
    await back();
    expect([tab.path(), tab.page.text()]).toEqual(["/", "Skip to contentThe Library"]);
  });

  it("asks nothing on a page that asks before it is left, and Back asks once", async () => {
    let asked = 0;
    onTestFinished(askBeforeLeaving(() => (asked += 1)));
    await skip();
    expect(asked).toBe(0);
    await back();
    expect([asked, tab.path()]).toEqual([1, "/books/1"]);
  });

  it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }] as const)(
    "is left to the browser with %o, and has an address for it",
    async (keys) => {
      expect(await skip(keys)).toEqual({ focused: false, inView: false, followed: true });
      expect(element("A").attributes.get("href")).toBe("#main");
      expect(element("MAIN").attributes.get("id")).toBe("main");
    },
  );
});
