import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ManualForm } from "../add/ManualForm";
import { initialFlow } from "../add/flow";
import { EditForm } from "../book/EditForm";
import { book } from "../library/test-books";
import { ADD_BOOK, navigate, startRouter, usePathname } from "../router";
import { COMPUTER } from "../testing/close-watcher";
import { createTab } from "../testing/tab";
import { SearchField } from "./SearchField";
import { getSearchQuery, setSearchQuery } from "./search";

// Base UI needs a real DOM to place and focus things. This stands in for its parts; the wrappers are the real ones.
vi.mock("@base-ui/react/dialog", async () => ({ Dialog: (await import("../testing/popups")).popup() }));
// The pickers and the cover are Base UI and the camera. None of them is what is typed here.
vi.mock("../add/CipReader", () => ({ CipReader: () => null }));
vi.mock("../add/CoverCapture", () => ({ CoverCapture: () => null }));
vi.mock("../add/ShelfPicker", () => ({ ShelfPicker: () => null }));
vi.mock("../add/StatusPicker", () => ({ StatusPicker: () => null }));
vi.mock("../book/RatingField", () => ({ RatingField: () => null }));
vi.mock("../books/store", () => ({ useBooks: () => ({ books: [] }), freshBooks: () => Promise.resolve([]) }));

const editForm = () =>
  createElement(EditForm, {
    book: book({ title: "The Odyssey", authors: ["Homer"] }),
    onSave: () => Promise.resolve(),
    onCancel: () => undefined,
  });

const byHand = () => {
  const { step } = initialFlow("manual");
  if (step.kind !== "form") throw new Error("By hand starts on its form.");
  return createElement(ManualForm, {
    initial: { ...step.initial, shelf: step.initial.shelf ?? null },
    shelves: [],
    onSubmit: () => undefined,
    submitLabel: "Add",
    saving: false,
  });
};

/** The fields in the order they are drawn: the search in the bar, then the form's title. */
const SEARCH = 0;
const TITLE = 1;

let close = () => {};
afterEach(async () => {
  await act(async () => close());
  close = () => {};
  setSearchQuery("");
  vi.unstubAllGlobals();
});

/** The Library, then the page with the form, with the search in the bar over both. */
async function onTheForm(form: React.ReactNode) {
  const tab = createTab("/");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", tab.window);
  vi.stubGlobal("document", tab.page.document);
  vi.stubGlobal("navigator", { userAgent: COMPUTER });
  startRouter();
  const App = () => {
    const path = usePathname();
    const page = path === "/add" ? form : createElement("p", null, `The page ${path}`);
    return createElement("div", null, createElement(SearchField, { placement: "bar" }), page);
  };
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(tab.page.root as unknown as Element);
  close = () => root.unmount();
  await act(async () => root.render(createElement(App)));
  await act(async () => navigate(ADD_BOOK));
  return {
    press: (label: string) => act(async () => tab.page.press(label)),
    search: (text: string) => act(async () => tab.page.type(text, SEARCH)),
    title: (text: string) => act(async () => tab.page.type(text, TITLE)),
    asks: () => tab.page.text().includes("Leave without saving?"),
    /** What the field shows, and what the Library is filtered by. */
    searched: () => [tab.page.typed(SEARCH), getSearchQuery()],
    typed: () => tab.page.typed(TITLE),
    text: () => tab.page.text(),
    history: () => tab.paths(),
  };
}

describe.each([
  ["the edit form", editForm],
  ["the by-hand form", byHand],
])("A letter typed in the search on %s", (_name, form) => {
  it("asks once the form is changed, and Keep editing leaves the search empty and the form as it was", async () => {
    const page = await onTheForm(form());
    await page.title("Ilíada");
    await page.search("t");
    expect([page.asks(), ...page.searched()]).toEqual([true, "", ""]);
    await page.press("Keep editing");
    expect([page.asks(), ...page.searched()]).toEqual([false, "", ""]);
    expect([page.typed(), page.history()]).toEqual(["Ilíada", ["/", "/add"]]);
    await page.search("t");
    expect(page.asks()).toBe(true);
  });

  it("opens the Library with the letter on Leave without saving", async () => {
    const page = await onTheForm(form());
    await page.title("Ilíada");
    await page.search("t");
    await page.press("Leave without saving");
    expect([page.asks(), ...page.searched()]).toEqual([false, "t", "t"]);
    expect(page.text()).toContain("The page /");
    expect(page.history()).toEqual(["/", "/add", "/"]);
  });

  it("opens the Library at once when nothing was typed in the form", async () => {
    const page = await onTheForm(form());
    await page.search("t");
    expect([page.asks(), ...page.searched()]).toEqual([false, "t", "t"]);
    expect(page.history()).toEqual(["/", "/add", "/"]);
  });
});

describe("On a changed form, a search that is there already", () => {
  async function withASearch() {
    const page = await onTheForm(editForm());
    await act(async () => setSearchQuery("tol"));
    await page.title("Ilíada");
    return page;
  }

  it("keeps its text on Keep editing", async () => {
    const page = await withASearch();
    await page.search("tolk");
    await page.press("Keep editing");
    expect(page.searched()).toEqual(["tol", "tol"]);
  });

  it.each(["", "  "])("is changed to %j at once, and the form stays without a question", async (text) => {
    const page = await withASearch();
    await page.search(text);
    expect([page.asks(), ...page.searched()]).toEqual([false, text, text]);
    expect([page.typed(), page.history()]).toEqual(["Ilíada", ["/", "/add"]]);
  });
});

it("In the Library every letter is written at once, and no page is added", async () => {
  const page = await onTheForm(byHand());
  await page.search("t");
  await page.search("to");
  expect(page.searched()).toEqual(["to", "to"]);
  expect(page.history()).toEqual(["/", "/add", "/"]);
});
