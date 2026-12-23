import { act, createElement, Fragment, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Panel } from "../../library/ui/Panel";
import { ANDROID, COMPUTER, createCloseWatchers } from "../../testing/close-watcher";
import { createPage } from "../../testing/dom";
import { Dialog } from "./Dialog";
import { Menu } from "./Menu";

// Base UI needs a real DOM to place and focus things. These stand in for its parts; the wrappers are the real ones.
vi.mock("@base-ui/react/dialog", async () => ({ Dialog: (await import("../../testing/popups")).popup() }));
vi.mock("@base-ui/react/popover", async () => ({ Popover: (await import("../../testing/popups")).popup() }));
vi.mock("@base-ui/react/menu", async () => ({ Menu: (await import("../../testing/popups")).popup() }));

async function browser(userAgent: string, desktop = false) {
  const watchers = createCloseWatchers();
  const page = createPage();
  const window = Object.assign(new EventTarget(), {
    CloseWatcher: watchers.CloseWatcher,
    HTMLIFrameElement: class {},
    matchMedia: () => Object.assign(new EventTarget(), { matches: desktop }),
  });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", page.document);
  vi.stubGlobal("navigator", { userAgent });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(page.root as unknown as Element);
  return {
    ...watchers,
    page,
    show: (...children: ReactNode[]) => act(async () => root.render(createElement(Fragment, null, ...children))),
    back: () => act(async () => watchers.back()),
    insist: () => act(async () => watchers.insist()),
    press: (label: string) => act(async () => page.press(label)),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const dialog = (onClose: () => void, pending = false) =>
  createElement(Dialog, { key: "dialog", title: "Move", onClose, pending, children: "Fields" });
const panel = (onClose: () => void) =>
  createElement(Panel, { key: "panel", anchor: {} as HTMLElement, desktop: false, onClose, children: "Filters" });
const menu = () =>
  createElement(Menu, {
    key: "menu",
    label: "Views",
    trigger: "Views",
    sections: [{ items: [{ label: "Save this view", onSelect: () => undefined }] }],
  });

describe("Back on Android", () => {
  it.each([
    ["a dialog", dialog],
    ["a panel", panel],
  ])("closes %s once", async (_name, element) => {
    const device = await browser(ANDROID);
    const closed = vi.fn();
    await device.show(element(closed));
    await device.back();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it("closes an open menu, and the next one leaves the page", async () => {
    const device = await browser(ANDROID);
    await device.show(menu());
    expect(await device.back()).toBe("page left");
    await device.press("Views");
    expect(device.page.has("Save this view")).toBe(true);
    expect(await device.back()).toBe("taken");
    expect(device.page.has("Save this view")).toBe(false);
    expect(await device.back()).toBe("page left");
  });

  it("closes what is on top, one at a time", async () => {
    const device = await browser(ANDROID);
    const closed: string[] = [];
    const under = dialog(() => closed.push("dialog"));
    const over = panel(() => closed.push("panel"));
    await device.show(under);
    await device.show(under, over);
    await device.show(under, over, menu());
    await device.press("Views");
    await device.back();
    expect([closed, device.page.has("Save this view")]).toEqual([[], false]);
    await device.back();
    expect(closed).toEqual(["panel"]);
    await device.show(under);
    await device.back();
    expect(closed).toEqual(["panel", "dialog"]);
  });

  it.each([
    ["can be refused", "back"],
    ["can't be refused", "insist"],
  ] as const)("keeps a dialog that is saving, when Back %s, and closes it once the save is done", async (_how, how) => {
    const device = await browser(ANDROID);
    const closed = vi.fn();
    await device.show(dialog(closed, true));
    expect(await device[how]()).toBe("taken");
    expect(await device[how]()).toBe("taken");
    expect(closed).not.toHaveBeenCalled();
    await device.show(dialog(closed));
    await device.back();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it("leaves nothing behind once the popup is gone", async () => {
    const device = await browser(ANDROID);
    await device.show(dialog(() => undefined));
    await device.show();
    expect(await device.back()).toBe("page left");
  });

  it("makes no watcher on a computer", async () => {
    const device = await browser(COMPUTER, true);
    await device.show(
      dialog(() => undefined),
      panel(() => undefined),
      menu(),
    );
    await device.press("Views");
    expect(device.made()).toBe(0);
  });
});
