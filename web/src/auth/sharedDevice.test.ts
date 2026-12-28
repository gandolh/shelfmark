import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY, LOGIN, pathFor } from "../router";
import { createDevice, HOBBIT, type Device } from "../testing/device";

// The dialog sets the theme on a document that these tests don't have.
vi.mock("../account/ThemeDialog", () => ({ openTheme: () => undefined }));

const SIGN_IN = "Sign in to your library.";
const CHECK_A_BOOK = "Check a book without signing in";
const UNREACHABLE = "Shelfmark can't be reached.";
const MARK = "shelfmark.signed-in";

type Tab = Awaited<ReturnType<Device["openTab"]>>;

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

/** Ana's books are loaded, and one of her scans waits because no catalog answers. */
async function anaIsIn(withWhat: "password" | "Ward" = "password") {
  device.server.session = { person: "ana", with: withWhat };
  const tab = await device.openTab();
  await tab.keepsAScan();
  expect(tab.shows()).toContain(`Books: ready The Hobbit. Views: To read. Waiting: ${HOBBIT}.`);
  device.server.heard = [];
  return tab;
}

/** An old list is asked for again, and that is how the page hears that the server refuses the session. */
async function comesBackAfterAMinute(tab: Tab) {
  await device.seconds(60);
  await tab.comesToTheFront();
}

const canCheckABook = async (tab: Tab) => (await tab.in(() => tab.modules.loadLibraryCopy())) !== null;

describe("Ward is out of reach, so the server can't check Ana's session", () => {
  async function wardGoesDown() {
    const tab = await anaIsIn("Ward");
    const mark = device.stored.get(MARK);
    device.server.wardIsDown = true;
    await comesBackAfterAMinute(tab);
    return { tab, mark };
  }

  it("she gets the sign-in page and can check a book on the copy, also after a reload", async () => {
    const { tab, mark } = await wardGoesDown();
    for (const one of [tab, await device.openTab()]) {
      expect(one.shows()).toContain(SIGN_IN);
      device.server.heard = [];
      await one.press(CHECK_A_BOOK);
      expect(one.shows()).toContain("The app. Books: error .");
      expect(await canCheckABook(one)).toBe(true);
      expect(device.server.heard).toEqual([]);
    }
    expect(device.stored.get(MARK)).toBe(mark);
  });

  it("the sign-in page has its own address while the app is open on the copy, and leads back to it", async () => {
    const { tab } = await wardGoesDown();
    await tab.press(CHECK_A_BOOK);
    await tab.goesTo(LOGIN);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(tab.shows()).not.toContain("The app.");
    await tab.press(CHECK_A_BOOK);
    expect(tab.shows()).toContain("The app. Books: error .");

    await tab.goesTo(LOGIN);
    await tab.signsIn("ana");
    expect(tab.shows()).toContain(`The app. Books: ready The Hobbit. Views: To read. Waiting: ${HOBBIT}.`);
    expect(tab.window.location.pathname).toBe(pathFor(LIBRARY, "/shelfmark/"));
    expect(tab.loads).toBe(1);
  });

  it("and has everything back without a sign-in when Ward answers", async () => {
    const { tab, mark } = await wardGoesDown();
    device.server.wardIsDown = false;
    await tab.comesToTheFront();
    expect(tab.shows()).toContain(`Books: ready The Hobbit. Views: To read. Waiting: ${HOBBIT}.`);
    expect(device.stored.get(MARK)).toBe(mark);
  });

  it("Bob signs in with a password: the device is his, and her scan waits for her", async () => {
    const { tab } = await wardGoesDown();
    await tab.signsIn("bob");
    expect(tab.shows()).toContain("Books: ready The Hobbit. Views: To read. Waiting: .");
    expect(device.stored.get(MARK)).toContain("id of bob");
    expect(device.disk.copy()?.mark).toBe(device.stored.get(MARK));
    expect(device.disk.owners()).toEqual(["id of ana"]);
  });

  it("she signs in with a password herself: the mark is of that sign-in, and her scan is there", async () => {
    const { tab, mark } = await wardGoesDown();
    await tab.signsIn("ana");
    expect(tab.shows()).toContain(`Books: ready The Hobbit. Views: To read. Waiting: ${HOBBIT}.`);
    expect(device.stored.get(MARK)).toContain("id of ana");
    expect(device.stored.get(MARK)).not.toBe(mark);
    expect(device.disk.copy()?.mark).toBe(device.stored.get(MARK));
  });
});

describe("the sign-in page's address leads into the app", () => {
  it.each(["fine", "no network"] as const)("for Ana, who is signed in: %s", async (weather) => {
    const tab = await anaIsIn();
    device.server.weather = weather;
    for (const one of [tab, await device.openTab(pathFor(LOGIN, "/shelfmark/"))]) {
      await one.goesTo(LOGIN);
      expect(one.shows()).toContain("The app.");
      expect(one.window.location.pathname).toBe(pathFor(LIBRARY, "/shelfmark/"));
    }
  });
});

describe("the server ended Ana's session", () => {
  it.each([undefined, "ward_session_ended"])("the copy and the mark go, and her scan stays: %s", async (reason) => {
    const tab = await anaIsIn("Ward");
    device.server.session = null;
    device.server.endedBecause = reason;
    await comesBackAfterAMinute(tab);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(tab.shows()).not.toContain(CHECK_A_BOOK);
    expect([...device.stored.keys()]).toEqual([]);
    expect(device.disk.copy()).toBeUndefined();
    expect(device.disk.owners()).toEqual(["id of ana"]);
  });

  it("Bob neither sees nor sends her scan, and his sign-out leaves it for her", async () => {
    const tab = await anaIsIn();
    device.server.session = null;
    await comesBackAfterAMinute(tab);
    device.server.lookups = [];
    await tab.signsIn("bob");
    expect(tab.shows()).toContain("Books: ready The Hobbit. Views: To read. Waiting: .");
    await comesBackAfterAMinute(tab);
    expect(device.server.lookups).toEqual([]);

    await tab.keepsAScan();
    expect(tab.shows()).toContain(`Waiting: ${HOBBIT}.`);
    expect(device.disk.owners()).toEqual(["id of ana", "id of bob"]);
    expect(device.server.lookups).toEqual(["bob"]);
    await tab.pressesSignOut();
    expect(device.disk.owners()).toEqual(["id of ana"]);

    device.server.lookups = [];
    await tab.signsIn("ana");
    expect(tab.shows()).toContain(`Waiting: ${HOBBIT}.`);
    expect(device.server.lookups).toContain("ana");
  });

  it("her page comes out of the back/forward cache after Bob signed in, and sends nothing in his name", async () => {
    const hers = await anaIsIn();
    hers.cached = true;
    device.server.session = null;
    device.stored.delete(MARK);
    const his = await device.openTab();
    await his.signsIn("bob");
    device.server.lookups = [];
    device.server.heard = [];
    hers.cached = false;
    await hers.comesToTheFront();
    expect(device.server.lookups).toEqual([]);
    expect(hers.loads).toBe(2);
    expect(hers.shows()).toContain("Waiting: .");
  });

  it.each([{}, { owner: null }])("a scan that has no owner goes to the first person who lists it: %o", async (scan) => {
    device.disk.queue.set(99, { id: 99, isbn13: HOBBIT, scannedAt: "2026-10-14T09:00:00.000Z", shelf: null, ...scan });
    device.server.session = { person: "ana", with: "password" };
    const tab = await device.openTab();
    expect(tab.shows()).toContain(`Waiting: ${HOBBIT}.`);
    device.server.session = null;
    await comesBackAfterAMinute(tab);
    await tab.signsIn("bob");
    expect(tab.shows()).toContain("Waiting: .");
    expect(device.disk.owners()).toEqual(["id of ana"]);
  });
});

describe("Bob's session is over while Ana's sign-out waits for Ward", () => {
  it.each([undefined, "ward_session_ended"])(
    "nothing opens on this device without a network, and his scan waits for him: %s",
    async (reason) => {
      const hers = await anaIsIn("Ward");
      hers.cached = true;
      device.server.session = { person: "bob", with: "Ward" };
      const his = await device.openTab();
      await his.keepsAScan();
      his.closes();
      device.server.wardIsDown = true;
      await hers.pressesSignOut();
      expect(hers.shows()).toContain(SIGN_IN);
      expect(device.stored.get(MARK)).toContain("id of bob");
      expect(device.disk.copy()?.mark).toBe(device.stored.get(MARK));

      device.server.session = null;
      device.server.endedBecause = reason;
      await hers.comesToTheFront();
      expect(hers.shows()).toContain(SIGN_IN);
      expect([...device.stored.keys()]).toEqual([]);
      expect(device.disk.copy()).toBeUndefined();
      expect(device.disk.owners()).toEqual(["id of bob"]);

      device.server.weather = "no network";
      const next = await device.openTab();
      expect(next.shows()).toContain(UNREACHABLE);
      expect(next.shows()).not.toContain("The app.");
      expect(await canCheckABook(next)).toBe(false);
    },
  );
});

describe("Bob signs in while the answer to Ana's sign-out is on its way", () => {
  it("his mark and his copy are still there when it comes", async () => {
    // With the browser's locks his sign-in waits for that answer.
    vi.stubGlobal("navigator", { onLine: true, userAgent: "", platform: "", maxTouchPoints: 0 });
    const his = await device.openTab();
    const hers = await anaIsIn();
    device.server.hold("POST /auth/logout");
    await hers.pressesSignOut();
    await his.signsIn("bob");
    const mark = device.stored.get(MARK);
    const { loads } = his;
    expect(mark).toContain("id of bob");
    expect(device.disk.copy()?.mark).toBe(mark);

    const { arrives } = device.server.held;
    // No list comes from now on, so a copy that is there at the end was there before.
    device.server.hold("GET /api/books");
    arrives();
    await device.seconds(0);
    expect(device.stored.get(MARK)).toBe(mark);
    expect(device.disk.copy()?.mark).toBe(mark);
    expect(his.loads).toBe(loads);
  });
});

describe("Ana had looked for something on a page whose session is over", () => {
  async function herPage(why: "it has ended" | "Ward can't be asked"): Promise<Tab> {
    const tab = await anaIsIn("Ward");
    await tab.do(() => tab.modules.setSearchQuery("tolkien"));
    if (why === "it has ended") device.server.session = null;
    else device.server.wardIsDown = true;
    await comesBackAfterAMinute(tab);
    expect(tab.shows()).toContain(SIGN_IN);
    return tab;
  }

  it.each(["it has ended", "Ward can't be asked"] as const)(
    "the page starts over for Bob, who signs in there: %s",
    async (why) => {
      const tab = await herPage(why);
      await tab.signsIn("bob");
      expect(tab.shows()).toContain("The app. Books: ready The Hobbit. Views: To read. Waiting: . Search: .");
      expect(tab.loads).toBe(2);
      expect(device.stored.get(MARK)).toContain("id of bob");
      expect(device.disk.owners()).toEqual(["id of ana"]);
    },
  );

  it.each(["it has ended", "Ward can't be asked"] as const)(
    "the page stays as it is for her own sign-in: %s",
    async (why) => {
      const tab = await herPage(why);
      await tab.signsIn("ana");
      expect(tab.shows()).toContain(`Waiting: ${HOBBIT}. Search: tolkien.`);
      expect(tab.loads).toBe(1);
    },
  );
});

describe("the copy says which sign-in it is from", () => {
  it.each([
    ["the sign-in of now", (mark: string): string | undefined => mark, "The app."],
    ["an earlier one of the same person", () => "2026-10-01T09:00:00.000Z id of ana", UNREACHABLE],
    ["no sign-in", () => undefined, UNREACHABLE],
  ])("opened without a network, with a copy from %s", async (_, from, shown) => {
    await anaIsIn();
    device.disk.library.set("copy", { ...device.disk.copy(), mark: from(device.stored.get(MARK) ?? "") });
    device.server.weather = "no network";
    const tab = await device.openTab();
    expect(tab.shows()).toContain(shown);
    expect(await canCheckABook(tab)).toBe(shown === "The app.");
  });
});
