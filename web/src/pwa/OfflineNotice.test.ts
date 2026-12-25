import { createElement } from "react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY, LOGIN, pathFor, WISHLIST } from "../router";
import { createDevice, type Device } from "../testing/device";
import { createPage } from "../testing/dom";
import { noticeFor } from "./OfflineNotice";

// The dialog sets the theme on a document that these tests don't have.
vi.mock("../account/ThemeDialog", () => ({ openTheme: () => undefined }));

describe("which notice shows", () => {
  const STATUSES = ["loading", "error", "signed_out", "signed_in"] as const;
  const SCREENS = ["loading", "unreachable", "login", "app"] as const;
  const PAIRS = STATUSES.flatMap((status) => SCREENS.map((screen) => ({ status, screen })));

  const shown = (place: { online: boolean; atLogin: boolean }) =>
    PAIRS.flatMap((pair) => {
      const notice = noticeFor({ ...pair, ...place });
      return notice === null ? [] : [`${pair.status}, ${pair.screen}: ${notice}`];
    });

  it("online, only somebody signed out in the open app is told so", () => {
    expect(shown({ online: true, atLogin: false })).toEqual(["signed_out, app: not signed in"]);
  });

  it("online at /login there is none", () => {
    expect(shown({ online: true, atLogin: true })).toEqual([]);
  });

  it.each([true, false])("without a network it is the offline one on every pair, at /login: %s", (atLogin) => {
    const notices = shown({ online: false, atLogin });
    expect(notices).toHaveLength(16);
    expect(notices.filter((notice) => !notice.endsWith(": offline"))).toEqual([]);
  });
});

describe("the notice on the copy, while Ward can't be asked", () => {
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

  /** Ana is on her Wishlist page, signed out on the copy. The notice is drawn beside the app, on a page of its own. */
  async function onTheCopy() {
    device.server.session = { person: "ana", with: "Ward" };
    const before = await device.openTab();
    device.server.wardIsDown = true;
    before.closes();
    const tab = await device.openTab();
    const top = createPage();
    const { OfflineNotice } = await tab.in(() => import("./OfflineNotice"));
    const root = tab.modules.createRoot(top.root as unknown as Element);
    // At once, because later it would look for its window outside the tab.
    await tab.do(() => flushSync(() => root.render(createElement(OfflineNotice))));
    expect(top.text()).toBe("");
    await tab.press("Check a book without signing in");
    await tab.goesTo(WISHLIST);
    const status = () => [...top.root.all()].find((element) => element.attributes.get("role") === "status");
    return {
      tab,
      top,
      status: () => status()?.textContent,
      pressesSignIn: () => tab.do(() => top.press("Sign in")),
      path: () => tab.window.location.pathname,
    };
  }

  it("leads to the sign-in page, and a sign-in ends on the page where it was pressed", async () => {
    const { tab, top, status, pressesSignIn, path } = await onTheCopy();
    expect(status()).toBe("You’re not signed in.");
    await pressesSignIn();
    expect(path()).toBe(pathFor(LOGIN, "/shelfmark/"));
    expect(tab.shows()).toContain("Sign in to your library.");
    expect(top.text()).toBe("");

    await tab.signsIn("ana");
    expect(path()).toBe(pathFor(WISHLIST, "/shelfmark/"));
    expect(tab.shows()).toContain("The app. Books: ready The Hobbit.");
    expect(top.text()).toBe("");
  });

  it("asks the page first, and goes nowhere until the answer is yes", async () => {
    const { tab, pressesSignIn, path } = await onTheCopy();
    let leave = (): void => undefined;
    const { askBeforeLeaving } = await tab.in(() => import("../router"));
    askBeforeLeaving((yes) => (leave = yes));
    await pressesSignIn();
    expect(path()).toBe(pathFor(WISHLIST, "/shelfmark/"));

    await tab.do(() => leave());
    expect(path()).toBe(pathFor(LOGIN, "/shelfmark/"));
    await tab.signsIn("ana");
    expect(path()).toBe(pathFor(WISHLIST, "/shelfmark/"));
  });

  it("gives way to the offline one when the network goes, and comes back with it", async () => {
    const { tab, top, status } = await onTheCopy();
    await tab.goesTo(LIBRARY);
    device.server.weather = "no network";
    await tab.do(() => tab.window.dispatchEvent(new Event("offline")));
    expect(top.text()).toBe("You’re offline. Your library will be back when you are.");
    expect(top.has("Sign in")).toBe(false);

    device.server.weather = "fine";
    await tab.hears("online");
    expect(status()).toBe("You’re not signed in.");
  });
});
