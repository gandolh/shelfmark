import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDevice, type Device } from "../testing/device";

// The dialog sets the theme on a document that these tests don't have.
vi.mock("../account/ThemeDialog", () => ({ openTheme: () => undefined }));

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

describe.each(["no network", "502", "no answer"] as const)("a page opened on the copy: %s", (weather) => {
  it("keeps a half-typed ISBN when the session answers, and loads the books and the saved views", async () => {
    device.server.session = { person: "ana", with: "password" };
    await device.openTab();
    device.server.weather = weather;
    const tab = await device.openTab();
    await device.seconds(5);
    expect(tab.shows()).toContain("The app. Books: error . Views: .");
    await tab.do(() => tab.page.type("978054"));

    device.server.weather = "fine";
    await tab.hears("online");
    expect(tab.shows()).toContain("The app. Books: ready The Hobbit. Views: To read.");
    expect(tab.page.typed()).toBe("978054");
    expect(tab.loads).toBe(1);
  });
});

describe("a session request that nobody answers", () => {
  it("is given up after 30 seconds on a hidden page, which asks again only when it comes to the front", async () => {
    device.server.weather = "no answer";
    const tab = await device.openTab();
    tab.goesToTheBack();
    await device.seconds(29);
    expect(tab.shows()).toContain("Loading…");
    await device.seconds(1);
    expect(tab.shows()).toContain("Shelfmark can't be reached.");

    device.server.weather = "fine";
    await device.seconds(120);
    expect(device.server.heard).toEqual([]);
    await tab.comesToTheFront();
    expect(device.server.heard).toEqual(["GET /auth/session"]);
    expect(tab.shows()).toContain("Sign in to your library.");
  });
});
