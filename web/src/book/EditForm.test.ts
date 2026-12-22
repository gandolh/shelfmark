import type { Book, BookPatch } from "@shelfmark/shared";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { book } from "../library/test-books";
import { EditForm } from "./EditForm";
import { refreshBooks } from "../books/store";

// The repo has no DOM for tests, so the form's state is kept here and the component is called again to read it.
const cells: unknown[] = [];
let at = 0;
vi.mock("react", async (original) => ({
  ...(await original<object>()),
  useState: (first: unknown) => {
    const own = at++;
    if (!(own in cells)) cells[own] = typeof first === "function" ? (first as () => unknown)() : first;
    const set = (next: unknown) =>
      (cells[own] = typeof next === "function" ? (next as (old: unknown) => unknown)(cells[own]) : next);
    return [cells[own], set];
  },
  useMemo: (make: () => unknown) => make(),
  useEffect: () => undefined,
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));

type Found = ReactElement<Record<string, unknown>>;

function find(node: unknown, test: (element: Found) => boolean): Found | null {
  if (Array.isArray(node)) return node.map((child) => find(child, test)).find((found) => found !== null) ?? null;
  if (typeof node !== "object" || node === null || !("props" in node)) return null;
  const element = node as Found;
  return test(element) ? element : find(Object.values(element.props), test);
}

let library: Book[] = [];
let reachable = true;

beforeEach(() => {
  cells.length = 0;
  reachable = true;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("fetch", async () => {
    if (!reachable) throw new TypeError("Failed to fetch");
    return Response.json({ books: library });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The form opened on a book tagged "roman", and "semnată" typed into it after the phone added a tag of its own. */
async function saveAfterThePhoneAddedATag(): Promise<BookPatch> {
  const opened = book({ title: "Solenoid", tags: ["roman"] });
  library = [opened];
  await refreshBooks();
  let saved: BookPatch = {};
  const draw = () => {
    at = 0;
    return EditForm({ book: opened, onSave: async (patch) => void (saved = patch), onCancel: () => undefined });
  };
  const tags = find(draw(), (el) => el.props.label === "Tags");
  (tags?.props.onChange as (next: string[]) => void)(["roman", "semnată"]);
  library = [{ ...opened, tags: ["roman", "de împrumutat"] }];
  vi.setSystemTime(Date.now() + 40_000);

  const form = find(draw(), (el) => el.type === "form");
  (form?.props.onSubmit as (event: object) => void)({ preventDefault: () => undefined, currentTarget: {} });
  await vi.waitFor(() => expect(saved).not.toEqual({}));
  return saved;
}

it("loads the list again before saving, so the tag the phone added stays", async () => {
  expect(await saveAfterThePhoneAddedATag()).toEqual({ tags: ["roman", "de împrumutat", "semnată"] });
});

it("saves what was typed when the list can't be loaded", async () => {
  const stillThere = globalThis.fetch;
  vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
    const answer = await stillThere(...args);
    reachable = false;
    return answer;
  });
  expect(await saveAfterThePhoneAddedATag()).toEqual({ tags: ["roman", "semnată"] });
});
