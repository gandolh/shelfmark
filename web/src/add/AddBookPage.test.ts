import type { Book, LookupResponse } from "@shelfmark/shared";
import { act, createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { book } from "../library/test-books";
import { createPage } from "../testing/dom";

// Base UI, the camera and the pickers need a browser. The page, its ISBN field and its sheets are the real ones.
vi.mock("../layout/Page", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
vi.mock("../components/ui/Tabs", () => ({
  TabsRoot: ({ children }: { children: ReactNode }) => children,
  TabsPanel: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./ModeSwitch", () => ({ ModeSwitch: () => null }));
vi.mock("../scanner/CameraScanner", () => ({ CameraScanner: () => null, CameraReadout: () => null }));
vi.mock("./CoverCapture", () => ({ CoverCapture: () => null }));
vi.mock("./CipReader", () => ({ CipReader: () => null }));
vi.mock("./ShelfPicker", () => ({ ShelfPicker: () => null }));
vi.mock("./StatusPicker", () => ({ StatusPicker: () => null }));
// The scans that wait on the phone. There are none.
vi.mock("../offline/queueStore", () => ({
  startScanQueue: () => () => undefined,
  useScanQueue: () => ({ items: [] }),
  takeScansOf: () => Promise.resolve(),
}));

const HOBBIT = "9780547928227";
const HOBBIT_AS_ISBN_10 = "0-547-92822-X";
const ISIDOR = "9786063205583";
const FIELD = 0;

const NOT_KNOWN: LookupResponse = { isbn13: HOBBIT, owned: [], wishlisted: [], draft: null, tried: [] };
const FOUND: LookupResponse = {
  ...NOT_KNOWN,
  draft: {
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
  },
};
const WISHED: Book = book({ id: 7, isbn13: HOBBIT, title: "The Hobbit", collection: "wishlist" });
const ON_THE_WISHLIST: LookupResponse = { ...NOT_KNOWN, wishlisted: [{ id: WISHED.id }] };

/** The page on a computer, with a server that holds the answer to a lookup until the test gives it. */
async function openPage() {
  let answer = (_answer: Response): void => undefined;
  const lookups: string[] = [];
  const page = createPage();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    switch (`${init.method} ${url}`) {
      case "POST /shelfmark-api/api/lookup":
        lookups.push((JSON.parse(String(init.body)) as { isbn: string }).isbn);
        return new Promise<Response>((resolve) => (answer = resolve));
      case "GET /shelfmark-api/api/books":
        return Response.json({ books: [WISHED] });
      case "POST /shelfmark-api/api/books":
        return Response.json(book({ ...(JSON.parse(String(init.body)) as Partial<Book>), id: 8 }), { status: 201 });
      case `PATCH /shelfmark-api/api/books/${WISHED.id}`:
        return Response.json({ ...WISHED, collection: "owned" });
      default:
        throw new Error(`The test's server doesn't know ${init.method} ${url}.`);
    }
  });
  const window = Object.assign(new EventTarget(), {
    document: page.document,
    location: { protocol: "about:", search: "", pathname: "/add" },
    HTMLIFrameElement: class {},
    matchMedia: () => Object.assign(new EventTarget(), { matches: true }),
  });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", page.document);
  vi.stubGlobal("navigator", { onLine: true, userAgent: "" });
  vi.resetModules();
  const { AddBookPage } = await import("./AddBookPage");
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(page.root as unknown as Element);
  await act(async () => root.render(createElement(AddBookPage)));

  const field = [...page.root.all()].filter((element) => element.nodeName === "INPUT")[FIELD];
  if (field === undefined) throw new Error("The page has no ISBN field.");
  let focused = false;
  field.focus = () => void (focused = true);
  const press = async (button: string) => {
    focused = false;
    await act(async () => page.press(button));
  };
  return {
    page,
    lookups,
    press,
    type: (text: string) => act(async () => page.type(text, FIELD)),
    answers: (lookup: LookupResponse) => act(async () => answer(Response.json(lookup))),
    fails: () =>
      act(async () => answer(Response.json({ error: { code: "internal", message: "No." } }, { status: 500 }))),
    field: () => ({ text: page.typed(FIELD), focused }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

type Opened = Awaited<ReturnType<typeof openPage>>;

/** The ways a sheet closes, from the lookup of The Hobbit on. */
const CLOSES: [string, (opened: Opened) => Promise<void>][] = [
  [
    "the book is saved",
    async (opened) => {
      await opened.answers(FOUND);
      await opened.press("Save and type the next one");
    },
  ],
  [
    "it is bought from the wishlist",
    async (opened) => {
      await opened.answers(ON_THE_WISHLIST);
      await opened.press("I bought it");
    },
  ],
  ["the lookup is cancelled", (opened) => opened.press("Cancel")],
  [
    "a lookup that failed is discarded",
    async (opened) => {
      await opened.fails();
      await opened.press("Discard this ISBN");
    },
  ],
  [
    "the by-hand form of a lookup that failed is discarded",
    async (opened) => {
      await opened.fails();
      await opened.press("Add by hand");
      await opened.press("Discard this ISBN");
    },
  ],
];

describe.each(CLOSES)("the ISBN field once %s", (_how, close) => {
  it.each([ISIDOR, "97860"])("keeps %s, typed during the lookup", async (next) => {
    const opened = await openPage();
    await opened.type(HOBBIT);
    await opened.press("Look up");
    await opened.type(next);
    await close(opened);
    expect(opened.field()).toEqual({ text: next, focused: true });
  });

  it.each([HOBBIT, HOBBIT_AS_ISBN_10])("is empty and has the focus when it still holds %s", async (same) => {
    const opened = await openPage();
    await opened.type(HOBBIT);
    await opened.press("Look up");
    await opened.type(same);
    await close(opened);
    expect(opened.field()).toEqual({ text: "", focused: true });
  });
});

describe("the ISBN field", () => {
  it("goes on saying what is wrong with a number it keeps", async () => {
    const opened = await openPage();
    await opened.type(HOBBIT);
    await opened.press("Look up");
    await opened.type("97860");
    await opened.press("Look up");
    await opened.press("Cancel");
    expect(opened.field().text).toBe("97860");
    expect(opened.page.text()).toContain("this has 5.");
    expect(opened.lookups).toEqual([HOBBIT]);
  });
});
