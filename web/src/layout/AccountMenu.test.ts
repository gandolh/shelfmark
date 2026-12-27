import { createElement, Fragment } from "react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialFlow } from "../add/flow";
import { book } from "../library/test-books";
import { createDevice, type Device } from "../testing/device";
import { createPage } from "../testing/dom";
import type { MenuProps } from "../components/ui/Menu";

// Base UI needs a real DOM to place and focus things. The dialog's wrapper is the real one, the menu is its items.
vi.mock("@base-ui/react/dialog", async () => ({ Dialog: (await import("../testing/popups")).popup() }));
vi.mock("../components/ui/Menu", () => ({
  Menu: ({ sections }: MenuProps) =>
    sections
      .flatMap((section) => section.items)
      .map(({ label, onSelect }) => createElement("button", { key: label, type: "button", onClick: onSelect }, label)),
}));
// The theme is set on a document that these tests don't have.
vi.mock("../theme/theme", () => ({ THEMES: [], useTheme: () => "light", resolveTheme: () => "light" }));
// The pickers and the cover are Base UI and the camera. None of them is what is typed here.
vi.mock("../add/CipReader", () => ({ CipReader: () => null }));
vi.mock("../add/CoverCapture", () => ({ CoverCapture: () => null }));
vi.mock("../add/ShelfPicker", () => ({ ShelfPicker: () => null }));
vi.mock("../add/StatusPicker", () => ({ StatusPicker: () => null }));
vi.mock("../book/RatingField", () => ({ RatingField: () => null }));

const LOGOUT = "POST /auth/logout";
const SIGN_IN = "Sign in to your library.";

let device: Device;
beforeEach(() => {
  vi.useFakeTimers();
  device = createDevice();
});
afterEach(async () => {
  await device.turnOff();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

type FormName = "the edit form" | "the by-hand form";

/** Ana is signed in and has the form open. The menu and the form are drawn beside the app, on a page of their own. */
async function onTheForm(name: FormName, saving = false) {
  const tab = await device.openTab();
  await tab.signsIn("ana");
  const page = createPage();
  const { AccountMenu } = await tab.in(() => import("./AccountMenu"));
  const { EditForm } = await tab.in(() => import("../book/EditForm"));
  const { ManualForm } = await tab.in(() => import("../add/ManualForm"));
  const { step } = initialFlow("manual");
  if (step.kind !== "form") throw new Error("By hand starts on its form.");
  const form =
    name === "the edit form"
      ? createElement(EditForm, {
          book: book({ title: "The Odyssey" }),
          onSave: () => new Promise<void>(() => undefined),
          onCancel: () => undefined,
        })
      : createElement(ManualForm, {
          initial: { ...step.initial, shelf: step.initial.shelf ?? null },
          shelves: [],
          onSubmit: () => undefined,
          submitLabel: "Add",
          saving,
        });
  const root = tab.modules.createRoot(page.root as unknown as Element);
  // At once, because later it would look for its window outside the tab.
  await tab.do(() =>
    flushSync(() => root.render(createElement(Fragment, null, createElement(AccountMenu, { placement: "bar" }), form))),
  );
  device.server.heard = [];
  return {
    tab,
    type: (text: string) => tab.do(() => page.type(text)),
    typed: () => page.typed(),
    press: (label: string) => tab.do(() => page.press(label)),
    asks: () => page.text().includes("Leave without saving?"),
  };
}

const kept = () => ({ copy: device.disk.copy() !== undefined, keys: [...device.stored.keys()] });
const ALL_OF_HERS = { copy: true, keys: ["shelfmark.signed-in"] };

describe.each(["the edit form", "the by-hand form"] as const)("Sign out on %s", (name) => {
  it("asks once the form is changed, and until the answer nothing is sent, closed or cleared", async () => {
    const { tab, type, typed, press, asks } = await onTheForm(name);
    expect(kept()).toEqual(ALL_OF_HERS);
    await type("Ilíada");
    await press("Sign out");
    expect(asks()).toBe(true);
    expect([device.server.heard, kept()]).toEqual([[], ALL_OF_HERS]);

    await press("Keep editing");
    expect([asks(), typed()]).toEqual([false, "Ilíada"]);
    expect([device.server.heard, kept()]).toEqual([[], ALL_OF_HERS]);
    expect(tab.shows()).toContain("The app. Books: ready The Hobbit.");
  });

  it("goes out once on Leave without saving", async () => {
    const { tab, type, press } = await onTheForm(name);
    await type("Ilíada");
    await press("Sign out");
    await press("Leave without saving");
    expect(device.server.heard.filter((request) => request === LOGOUT)).toHaveLength(1);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toEqual({ copy: false, keys: [] });
  });

  it("asks nothing on a form nobody changed", async () => {
    const { tab, press, asks } = await onTheForm(name);
    await press("Sign out");
    expect(asks()).toBe(false);
    expect(device.server.heard).toContain(LOGOUT);
    expect(tab.shows()).toContain(SIGN_IN);
  });

  it("asks nothing while the save is on its way", async () => {
    const { tab, type, press, asks } = await onTheForm(name, true);
    await type("Ilíada");
    if (name === "the edit form") await press("Save");
    await press("Sign out");
    expect(asks()).toBe(false);
    expect(device.server.heard).toContain(LOGOUT);
    expect(tab.shows()).toContain(SIGN_IN);
  });
});
