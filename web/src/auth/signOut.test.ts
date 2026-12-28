import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDevice, HOBBIT, type Device } from "../testing/device";

// The dialog sets the theme on a document that these tests don't have.
vi.mock("../account/ThemeDialog", () => ({ openTheme: () => undefined }));

/** What is said outside the page, which the stand-in for a page can't draw. */
const said = vi.hoisted((): string[] => []);
vi.mock("../components/ui/Toast", () => ({ notify: ({ title }: { title: string }) => said.push(title) }));

const CLOSED = "Your sign-out will be finished when Shelfmark can be reached again.";
const STILL_IN = "The server refused the sign-out. You're still signed in.";
const SIGN_IN = "Sign in to your library.";
const LOGOUT = "POST /auth/logout";
const LOGIN = "POST /auth/login";
const SIGNING_OUT = "shelfmark.signing-out";
const SIGNED_IN = "shelfmark.signed-in";

type Tab = Awaited<ReturnType<Device["openTab"]>>;

let device: Device;

beforeEach(() => {
  said.length = 0;
  vi.useFakeTimers();
  device = createDevice();
});
afterEach(async () => {
  await device.turnOff();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Ana's books are loaded and one of her scans waits, so the device has all that a sign-out clears. */
async function anaIsIn() {
  const tab = await device.openTab();
  await tab.signsIn("ana");
  await tab.keepsAScan();
  expect(tab.shows()).toContain(`Books: ready The Hobbit. Views: To read. Waiting: ${HOBBIT}.`);
  device.server.heard = [];
  return tab;
}

const kept = () => ({
  copy: device.disk.copy() !== undefined,
  covers: device.disk.covers,
  scansOf: device.disk.owners(),
  keys: [...device.stored.keys()],
});
const NOTHING = { copy: false, covers: false, scansOf: [], keys: [] };

const heard = (request: string) => device.server.heard.filter((one) => one === request).length;

describe.each(["no network", "502", "no answer"] as const)(
  "Sign out is pressed, and the server doesn't hear it: %s",
  (weather) => {
    async function anaPressesSignOut() {
      const first = await anaIsIn();
      const second = await device.openTab();
      device.server.heard = [];
      device.server.weather = weather;
      await first.pressesSignOut();
      if (weather === "no answer") expect(first.shows()).toContain("Signing out…");
      await device.seconds(5);
      return { first, second };
    }

    it("every tab closes, says that the sign-out will be finished, and stays so when it is loaded again", async () => {
      const { first, second } = await anaPressesSignOut();
      for (const tab of [first, second, await device.openTab()]) {
        await device.seconds(5);
        expect(tab.shows()).toContain(CLOSED);
        expect(tab.shows()).not.toContain("The app.");
      }
      expect(kept()).toMatchObject({ copy: true, keys: [SIGNING_OUT] });
      expect(device.server.heard).toEqual([]);
    });

    it("the server hears it once when it answers again, and then nothing of hers is left", async () => {
      const { first, second } = await anaPressesSignOut();
      device.server.weather = "fine";
      await first.hears("online");
      await second.comesToTheFront();
      expect(heard(LOGOUT)).toBe(1);
      expect(device.server.session).toBeNull();
      for (const tab of [first, second]) expect(tab.shows()).toContain(SIGN_IN);
      expect(kept()).toEqual(NOTHING);

      await first.signsIn("ana");
      expect(first.shows()).toContain("Books: ready The Hobbit. Views: To read. Waiting: .");
    });

    it("somebody else's sign-in that was already at Ward stays, and gets nothing of hers", async () => {
      const { first } = await anaPressesSignOut();
      device.server.weather = "fine";
      device.server.session = { person: "bob", with: "Ward" };
      const bobs = await device.openTab();
      // The first tab can still wait for an answer that never comes, and the other one waits for it.
      if (weather === "no answer") await device.seconds(30);
      expect(device.server.session).toEqual({ person: "bob", with: "Ward" });
      expect(heard(LOGOUT)).toBe(0);
      for (const tab of [first, bobs])
        expect(tab.shows()).toContain("Books: ready The Hobbit. Views: To read. Waiting: .");
      expect(kept()).toMatchObject({ covers: false, scansOf: [], keys: ["shelfmark.signed-in"] });
      expect(device.disk.copy()?.mark).toContain("id of bob");
    });
  },
);

describe("Sign out is pressed, and the server hears it", () => {
  it("one request, and nothing of hers is left", async () => {
    const tab = await anaIsIn();
    await tab.pressesSignOut();
    expect(device.server.heard).toEqual([LOGOUT, "GET /auth/session"]);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toEqual(NOTHING);
  });

  it("but its answer is lost: the server isn't asked to end anything twice", async () => {
    const tab = await anaIsIn();
    device.server.hold(LOGOUT);
    await tab.pressesSignOut();
    await device.seconds(30);
    expect(heard(LOGOUT)).toBe(1);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toEqual(NOTHING);
  });

  it("and refuses it, but the refusal never ends: the app opens again after 30 seconds", async () => {
    const tab = await anaIsIn();
    device.server.refusesSignOut = 403;
    device.server.hold(LOGOUT, "the body");
    await tab.pressesSignOut();
    await device.seconds(29);
    expect(tab.shows()).toContain(CLOSED);
    await device.seconds(1);
    expect(tab.shows()).toContain("The app. Books: ready The Hobbit.");
    expect(heard(LOGOUT)).toBe(1);
    expect([...device.stored.keys()]).toEqual([SIGNED_IN]);
    expect(said).toEqual([STILL_IN]);
  });

  it.each([400, 403, 429])(
    "and refuses it with a %i: the app opens again and says so, now and after a late one",
    async (status) => {
      const tab = await anaIsIn();
      device.server.refusesSignOut = status;
      await tab.pressesSignOut();
      expect(tab.shows()).toContain("The app.");
      expect([...device.stored.keys()]).toEqual(["shelfmark.signed-in"]);
      expect(said).toEqual([STILL_IN]);

      device.server.weather = "no network";
      await tab.pressesSignOut();
      expect(tab.shows()).toContain(CLOSED);
      device.server.weather = "fine";
      await tab.hears("online");
      expect(tab.shows()).toContain("The app.");
      expect([...device.stored.keys()]).toEqual(["shelfmark.signed-in"]);
      expect(said).toEqual([STILL_IN, STILL_IN]);
    },
  );
});

describe("the request of a press on Sign out that hangs", () => {
  it("is given up after 30 seconds and sent again, also when the page asked for the session meanwhile", async () => {
    const tab = await anaIsIn();
    device.server.weather = "no answer";
    await tab.pressesSignOut();
    await device.seconds(2);
    tab.goesToTheBack();
    await tab.comesToTheFront();
    await device.seconds(8);
    device.server.weather = "fine";
    await tab.press("Try again");
    await device.seconds(19);
    expect(device.server.heard).toEqual([]);
    expect(tab.shows()).toContain(CLOSED);

    await device.seconds(1);
    expect(heard(LOGOUT)).toBe(1);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(tab.loads).toBe(1);
    expect(kept()).toEqual(NOTHING);
  });
});

describe("Sign out is pressed while a password sign-in is on its way in another tab", () => {
  async function bobSignsInMeanwhile(missing: "all" | "the body" = "all"): Promise<{ his: Tab; hers: Tab }> {
    const his = await device.openTab();
    const hers = await anaIsIn();
    device.server.hold(LOGIN, missing);
    await his.signsIn("bob");
    return { his, hers };
  }

  it.each(["all", "the body"] as const)("that session is his and stays, nothing of hers does: %s", async (missing) => {
    const { his, hers } = await bobSignsInMeanwhile(missing);
    await hers.pressesSignOut();
    device.server.held.arrives();
    await device.seconds(0);
    expect(heard(LOGOUT)).toBe(0);
    expect(device.server.session).toEqual({ person: "bob", with: "password" });
    for (const tab of [his, hers]) expect(tab.shows()).toContain("Books: ready The Hobbit. Views: To read. Waiting: .");
    expect(kept()).toMatchObject({ covers: false, scansOf: [], keys: ["shelfmark.signed-in"] });
    expect(device.stored.get("shelfmark.signed-in")).toContain("id of bob");
  });

  it("the session is still hers, and is ended", async () => {
    const { his, hers } = await bobSignsInMeanwhile();
    device.server.session = { person: "ana", with: "password" };
    await hers.pressesSignOut();
    expect(heard(LOGOUT)).toBe(1);
    expect(device.server.session).toBeNull();
    for (const tab of [his, hers]) expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toEqual(NOTHING);
  });

  it("the session is still hers, and the server refuses to end it: the app opens again and says so", async () => {
    const { hers } = await bobSignsInMeanwhile();
    device.server.session = { person: "ana", with: "password" };
    device.server.refusesSignOut = 403;
    await hers.pressesSignOut();
    expect(hers.shows()).toContain(`The app. Books: ready The Hobbit. Views: To read. Waiting: ${HOBBIT}.`);
    expect(hers.loads).toBe(1);
    expect(said).toEqual([STILL_IN]);
  });
});

describe("Sign out is pressed without a network, in a browser whose storage is full", () => {
  it("every tab stays closed, also a new one, and the server hears it later", async () => {
    const first = await anaIsIn();
    const second = await device.openTab();
    device.fillStorage();
    device.server.weather = "no network";
    await first.pressesSignOut();
    first.closes();
    for (const tab of [second, await device.openTab()]) expect(tab.shows()).toContain(CLOSED);

    device.server.weather = "fine";
    device.server.heard = [];
    const next = await device.openTab();
    expect(heard(LOGOUT)).toBe(1);
    expect(device.server.session).toBeNull();
    expect(next.shows()).toContain(SIGN_IN);
    expect(kept()).toEqual(NOTHING);
  });
});

describe("a sign-out that waits while the server can't ask Ward whose session it is", () => {
  /** The session is the one that the browser has when the network returns. */
  async function wardIsDown(person: "ana" | "bob" = "ana"): Promise<Tab> {
    const tab = await anaIsIn();
    device.server.weather = "no network";
    await tab.pressesSignOut();
    expect(tab.shows()).toContain(CLOSED);
    device.server.session = { person, with: "Ward" };
    device.server.wardIsDown = true;
    device.server.weather = "fine";
    await tab.hears("online");
    expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toMatchObject({ copy: true, scansOf: ["id of ana"], keys: [SIGNING_OUT] });
    return tab;
  }

  it.each([
    ["hers, and is ended then", "ana", ["ana"]],
    ["Bob's, and stays", "bob", []],
  ] as const)("the sign-in page is open, and the next question finishes it: %s", async (_, person, ended) => {
    const tab = await wardIsDown(person);
    await tab.do(() => tab.page.type("bo"));
    await tab.comesToTheFront();
    expect(tab.page.typed()).toBe("bo");
    expect(kept()).toMatchObject({ keys: [SIGNING_OUT] });
    expect(heard(LOGOUT)).toBe(0);

    device.server.wardIsDown = false;
    await tab.comesToTheFront();
    expect(device.server.ended).toEqual(ended);
    expect(device.server.session).toEqual(person === "bob" ? { person, with: "Ward" } : null);
    expect(tab.shows()).toContain(person === "bob" ? "Waiting: ." : SIGN_IN);
    expect(kept()).toMatchObject({ scansOf: [], keys: person === "bob" ? [SIGNED_IN] : [] });
  });

  it.each(["bob", "ana"] as const)("a password sign-in ends hers, and the new session stays: %s", async (person) => {
    const tab = await wardIsDown();
    await tab.signsIn(person);
    expect(device.server.ended).toEqual(["ana"]);
    expect(tab.shows()).toContain("Books: ready The Hobbit. Views: To read. Waiting: .");

    device.server.wardIsDown = false;
    await device.seconds(60);
    await tab.comesToTheFront();
    for (const one of [tab, await device.openTab()]) expect(one.shows()).toContain("Books: ready The Hobbit.");
    expect(heard(LOGOUT)).toBe(0);
    expect(device.server.session).toEqual({ person, with: "password" });
    expect(kept()).toMatchObject({ covers: false, scansOf: [], keys: [SIGNED_IN] });
    expect(device.stored.get(SIGNED_IN)).toContain(`id of ${person}`);
    expect(device.disk.copy()?.mark).toBe(device.stored.get(SIGNED_IN));
  });

  describe("a page that had her lists open", () => {
    const HERS = `Waiting: ${HOBBIT}. Search: tolkien.`;
    const NONE_OF_HERS = "The app. Books: ready The Hobbit. Views: To read. Waiting: . Search: .";

    /** The page shows the sign-in page now, and she had looked for something on it. */
    async function sheHadLookedForSomething(): Promise<Tab> {
      const tab = await wardIsDown();
      await tab.do(() => tab.modules.setSearchQuery("tolkien"));
      return tab;
    }

    /** The scan has the ISBN of hers. */
    async function aScanIsHis(tab: Tab): Promise<void> {
      expect(device.disk.owners()).toEqual([]);
      await tab.keepsAScan();
      expect(tab.shows()).toContain(`Waiting: ${HOBBIT}.`);
      expect(device.disk.owners()).toEqual(["id of bob"]);
    }

    it("has none of them for Bob, who signs in with a password in another tab", async () => {
      const first = await sheHadLookedForSomething();
      const second = await device.openTab();
      await second.signsIn("bob");
      expect(first.shows()).toContain(NONE_OF_HERS);
      await aScanIsHis(first);
    });

    it("has none of them for Bob, who came through Ward after another tab had finished it", async () => {
      const first = await sheHadLookedForSomething();
      first.cached = true;
      device.server.wardIsDown = false;
      const second = await device.openTab();
      expect(device.server.ended).toEqual(["ana"]);
      device.server.session = { person: "bob", with: "Ward" };
      await second.load("/shelfmark/");
      await device.seconds(0);
      expect(second.shows()).toContain("The app.");
      first.cached = false;
      await first.comesToTheFront();
      expect(first.shows()).toContain(NONE_OF_HERS);
      await aScanIsHis(first);
    });

    it("has none of them for Bob, who signs in there after it was finished", async () => {
      const tab = await sheHadLookedForSomething();
      device.server.wardIsDown = false;
      await tab.comesToTheFront();
      expect(device.server.ended).toEqual(["ana"]);
      await tab.signsIn("bob");
      expect(tab.shows()).toContain(NONE_OF_HERS);
      await aScanIsHis(tab);
    });

    it("has no scan for her either, once it was finished by her own sign-in in another tab", async () => {
      const first = await sheHadLookedForSomething();
      const second = await device.openTab();
      await second.signsIn("ana");
      expect(first.shows()).toContain("The app. Books: ready The Hobbit. Views: To read. Waiting: .");
      expect(device.disk.owners()).toEqual([]);
    });

    it("has them for her when Ward is back and the server refuses it", async () => {
      const tab = await sheHadLookedForSomething();
      device.server.wardIsDown = false;
      device.server.refusesSignOut = 403;
      await tab.comesToTheFront();
      expect(tab.shows()).toContain(`The app. Books: ready The Hobbit. Views: To read. ${HERS}`);
      expect(device.disk.owners()).toEqual(["id of ana"]);
      expect(said).toEqual([STILL_IN]);
    });

    it("has no scan for her when Ward is back and it was finished", async () => {
      const tab = await sheHadLookedForSomething();
      device.server.wardIsDown = false;
      await tab.comesToTheFront();
      await tab.signsIn("ana");
      expect(tab.shows()).toContain("The app. Books: ready The Hobbit. Views: To read. Waiting: .");
      expect(device.disk.owners()).toEqual([]);
    });
  });

  it("a wrong password leaves it to be finished", async () => {
    const tab = await wardIsDown();
    device.server.refusesSignIn = 401;
    await tab.signsIn("bob");
    expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toMatchObject({ scansOf: ["id of ana"], keys: [SIGNING_OUT] });
    device.server.wardIsDown = false;
    await tab.comesToTheFront();
    expect(device.server.ended).toEqual(["ana"]);
    expect(kept()).toEqual(NOTHING);
  });

  it("the way to Ward stays shut until it is finished", async () => {
    const tab = await wardIsDown();
    device.server.hold("GET /auth/session");
    await tab.press("Sign in with Ward");
    device.server.wardIsDown = false;
    device.server.held.arrives();
    await device.seconds(0);
    expect(tab.shows()).toContain("Ward isn't answering. Sign in with your password instead.");
    expect(tab.leftFor).toBeNull();
    expect(kept()).toMatchObject({ keys: [SIGNING_OUT] });
    await tab.press("Sign in with Ward");
    expect(device.server.ended).toEqual(["ana"]);
    expect(tab.leftFor).toBe("https://ward.example.com/");
  });

  it("Ward comes back right after the server's answer: the app stays closed to her", async () => {
    const tab = await wardIsDown();
    device.server.hold("GET /auth/session");
    await tab.comesToTheFront();
    device.server.wardIsDown = false;
    device.server.held.arrives();
    await device.seconds(0);
    expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toMatchObject({ keys: [SIGNING_OUT] });
    await tab.comesToTheFront();
    expect(device.server.ended).toEqual(["ana"]);
  });

  describe.each(["no network", "502", "no answer"] as const)("and then the server doesn't answer: %s", (weather) => {
    it("the page says so again", async () => {
      const tab = await wardIsDown();
      device.server.weather = weather;
      await tab.comesToTheFront();
      await device.seconds(30);
      expect(tab.shows()).toContain(CLOSED);
    });

    it("a later sign-out opens no sign-in page either", async () => {
      const tab = await wardIsDown();
      device.server.wardIsDown = false;
      await tab.comesToTheFront();
      expect(device.server.ended).toEqual(["ana"]);
      device.server.weather = weather;
      device.stored.set(SIGNING_OUT, "id of ana");
      await tab.comesToTheFront();
      expect(tab.shows()).not.toContain(SIGN_IN);
    });
  });

  it("a press on the copy opens no sign-in page before the server has answered", async () => {
    device.server.session = { person: "ana", with: "Ward" };
    const tab = await device.openTab();
    device.server.wardIsDown = true;
    await device.seconds(60);
    await tab.comesToTheFront();
    await tab.press("Check a book without signing in");
    device.server.weather = "no answer";
    await tab.pressesSignOut();
    expect(tab.shows()).toContain("Signing out…");
    await device.seconds(5);
    expect(tab.shows()).toContain(CLOSED);
  });
});

describe("a sign-out and somebody else's sign-in or sign-out", () => {
  it.each(["has room", "is full"])(
    "a press on a page that hasn't heard of Bob leaves him his: the storage %s",
    async (storage) => {
      const his = await device.openTab();
      const hers = await anaIsIn();
      hers.cached = true;
      await his.signsIn("bob");
      const mark = device.stored.get(SIGNED_IN);
      expect(mark).toContain("id of bob");
      device.server.ended = [];
      if (storage === "is full") device.fillStorage();
      // No list comes after the press, so a copy that is there then was there before.
      device.server.hold("GET /api/books");
      await hers.pressesSignOut();
      expect(heard(LOGOUT)).toBe(0);
      expect(device.server.ended).toEqual([]);
      expect(device.server.session).toEqual({ person: "bob", with: "password" });
      expect(device.stored.get(SIGNED_IN)).toBe(mark);
      expect(device.disk.copy()?.mark).toBe(mark);
      expect(kept()).toMatchObject({ scansOf: [], keys: [SIGNED_IN] });
      expect(his.loads).toBe(1);
      for (const tab of [his, hers]) expect(tab.shows()).toContain("Waiting: .");
    },
  );

  it("a press before the page has heard of Bob, who is heard of before the answer, leaves him his", async () => {
    const his = await device.openTab();
    const hers = await anaIsIn();
    hers.cached = true;
    await his.signsIn("bob");
    const mark = device.stored.get(SIGNED_IN);
    device.server.hold("GET /auth/session");
    await hers.pressesSignOut();
    hers.cached = false;
    await hers.hears("storage");
    const { arrives } = device.server.held;
    // No list comes from now on, so a copy that is there at the end was there before.
    device.server.hold("GET /api/books");
    arrives();
    await device.seconds(0);
    expect(device.server.session).toEqual({ person: "bob", with: "password" });
    expect(device.stored.get(SIGNED_IN)).toBe(mark);
    expect(device.disk.copy()?.mark).toBe(mark);
    expect(kept()).toMatchObject({ scansOf: [], keys: [SIGNED_IN] });
    expect(his.loads).toBe(1);
  });

  it("such a press waits too while the server can't ask Ward whose session it is", async () => {
    const hers = await anaIsIn();
    hers.cached = true;
    device.server.session = { person: "bob", with: "Ward" };
    await device.openTab();
    device.server.wardIsDown = true;
    await hers.pressesSignOut();
    expect(hers.shows()).toContain(SIGN_IN);
    expect(hers.loads).toBe(1);
    expect(device.stored.get(SIGNING_OUT)).toBe("id of ana");
    // The device has his copy, and the app opens on it for nobody meanwhile.
    await hers.comesToTheFront();
    expect(hers.shows()).toContain(SIGN_IN);
    expect(hers.shows()).not.toContain("Check a book without signing in");
    device.server.wardIsDown = false;
    await hers.comesToTheFront();
    expect(hers.shows()).toContain("The app. Books: ready The Hobbit. Views: To read. Waiting: .");
    expect(device.server.ended).toEqual([]);
    expect(device.server.session).toEqual({ person: "bob", with: "Ward" });
  });

  it("Bob's press while another tab finishes hers is kept, and ends his session", async () => {
    const his = await device.openTab();
    await his.signsIn("bob");
    device.stored.set(SIGNING_OUT, "id of ana");
    device.server.ended = [];
    device.server.hold("GET /auth/session");
    const other = await device.openTab();
    other.cached = true;
    await his.pressesSignOut();
    expect(device.stored.get(SIGNING_OUT)).toBe("id of bob");
    device.server.held.arrives();
    await device.seconds(0);
    other.cached = false;
    await other.comesToTheFront();
    expect(device.server.ended).toEqual(["bob"]);
    for (const tab of [his, other]) expect(tab.shows()).toContain(SIGN_IN);
    expect(kept()).toEqual(NOTHING);
  });
});

describe("Sign out is pressed when the browser has Bob's cookie and the device doesn't know of him yet", () => {
  async function bobComesThroughWard(): Promise<{ his: Tab; hers: Tab }> {
    const hers = await anaIsIn();
    device.server.session = { person: "bob", with: "Ward" };
    device.server.hold("GET /auth/session");
    const his = await device.openTab();
    return { his, hers };
  }

  /** With the browser's locks her press waits for his sign-in. */
  async function bobSignsInWithoutLocks(): Promise<{ his: Tab; hers: Tab }> {
    vi.stubGlobal("navigator", { onLine: true, userAgent: "", platform: "", maxTouchPoints: 0 });
    const his = await device.openTab();
    const hers = await anaIsIn();
    device.server.hold(LOGIN, "the body");
    await his.signsIn("bob");
    device.server.ended = [];
    return { his, hers };
  }

  it.each([
    ["he came through Ward", bobComesThroughWard],
    ["he signed in with a password, in a browser without locks", bobSignsInWithoutLocks],
  ])("she is signed out here, he stays, and nothing is said: %s", async (_, meanwhile) => {
    const { his, hers } = await meanwhile();
    expect(device.stored.get(SIGNED_IN)).toContain("id of ana");
    const { session } = device.server;
    await hers.pressesSignOut();
    expect(heard(LOGOUT)).toBe(1);
    expect(device.stored.has(SIGNING_OUT)).toBe(false);
    device.server.held.arrives();
    await device.seconds(0);
    expect(device.server.ended).toEqual([]);
    expect(device.server.session).toEqual(session);
    expect(said).toEqual([]);
    for (const tab of [his, hers])
      expect(tab.shows()).toContain("The app. Books: ready The Hobbit. Views: To read. Waiting: .");
    expect(kept()).toMatchObject({ covers: false, scansOf: [], keys: [SIGNED_IN] });
    expect(device.stored.get(SIGNED_IN)).toContain("id of bob");
    expect(device.disk.copy()?.mark).toBe(device.stored.get(SIGNED_IN));
  });

  it("a sign-out that waited leaves him too, when his cookie comes after the server said that it is hers", async () => {
    const hers = await anaIsIn();
    device.server.weather = "no network";
    await hers.pressesSignOut();
    device.server.weather = "fine";
    device.server.hold("GET /auth/session");
    await hers.hears("online");
    device.server.session = { person: "bob", with: "Ward" };
    device.server.held.request = "";
    device.server.held.arrives();
    await device.seconds(0);
    expect(heard(LOGOUT)).toBe(1);
    expect(device.server.ended).toEqual([]);
    expect(said).toEqual([]);
    expect(hers.shows()).toContain("The app. Books: ready The Hobbit. Views: To read. Waiting: .");
    expect(kept()).toMatchObject({ covers: false, scansOf: [], keys: [SIGNED_IN] });
    expect(device.stored.get(SIGNED_IN)).toContain("id of bob");
  });
});

describe("a sign-out that waits", () => {
  it.each(["with the browser's locks", "without them"])(
    "two tabs that finish it at once end one session: %s",
    async (locks) => {
      if (locks === "without them")
        vi.stubGlobal("navigator", { onLine: true, userAgent: "", platform: "", maxTouchPoints: 0 });
      const first = await anaIsIn();
      const second = await device.openTab();
      device.server.weather = "no network";
      await first.pressesSignOut();
      device.server.weather = "fine";
      device.server.heard = [];
      first.in(() => first.window.dispatchEvent(new Event("online")));
      await second.hears("online");
      expect(heard(LOGOUT)).toBe(locks === "without them" ? 2 : 1);
      for (const tab of [first, second]) expect(tab.shows()).toContain(SIGN_IN);
      expect(kept()).toEqual(NOTHING);
    },
  );

  it("takes a mark of the same person with it that another tab wrote after the press", async () => {
    device.server.session = { person: "ana", with: "password" };
    device.stored.set(SIGNING_OUT, "id of ana");
    device.stored.set(SIGNED_IN, "2026-10-14T09:00:00.000Z id of ana");
    const tab = await device.openTab();
    expect(tab.shows()).toContain(SIGN_IN);
    expect(device.server.ended).toEqual(["ana"]);
    expect([...device.stored.keys()]).toEqual([]);
  });

  it("is settled before a password sign-in, whose session then stays", async () => {
    const tab = await device.openTab();
    device.server.session = { person: "ana", with: "password" };
    device.stored.set(SIGNING_OUT, "id of ana");
    await tab.signsIn("bob");
    expect(device.server.heard.slice(1, 4)).toEqual(["GET /auth/session", LOGOUT, LOGIN]);
    expect(device.server.session).toEqual({ person: "bob", with: "password" });
    expect(tab.shows()).toContain("Books: ready");
    expect(device.stored.has(SIGNING_OUT)).toBe(false);
  });

  it("holds a password sign-in back while the server doesn't answer it", async () => {
    const tab = await device.openTab();
    device.stored.set(SIGNING_OUT, "id of ana");
    device.server.weather = "502";
    await tab.signsIn("bob");
    device.server.weather = "fine";
    expect(heard(LOGIN)).toBe(0);
    expect(tab.shows()).toContain("Shelfmark can't be reached.");
  });

  it("is settled before the way to Ward starts", async () => {
    const tab = await device.openTab();
    device.server.session = { person: "ana", with: "password" };
    device.stored.set(SIGNING_OUT, "id of ana");
    await tab.press("Sign in with Ward");
    expect(device.server.heard.slice(1)).toEqual(["GET /auth/session", LOGOUT, "POST /auth/ward/start"]);
    expect(tab.leftFor).toBe("https://ward.example.com/");
  });

  it("waits for a password sign-in in another tab, and leaves its session alone", async () => {
    const bobs = await device.openTab();
    device.server.session = { person: "ana", with: "password" };
    device.server.hold(LOGIN);
    await bobs.signsIn("bob");
    device.stored.set(SIGNING_OUT, "id of ana");
    device.server.heard = [];
    const second = await device.openTab();
    expect(device.server.heard).toEqual([]);
    device.server.held.arrives();
    await device.seconds(1);
    expect(heard(LOGOUT)).toBe(0);
    expect(device.server.session).toEqual({ person: "bob", with: "password" });
    for (const tab of [bobs, second]) expect(tab.shows()).toContain("The app.");
  });
});

describe("Ana signs out in one tab, and Bob signs in there", () => {
  async function meanwhile() {
    const first = await anaIsIn();
    const second = await device.openTab();
    return { first, second };
  }

  it.each(["pageshow", "visibilitychange"])(
    "a tab that was in the back/forward cache starts over: %s",
    async (event) => {
      const { first, second } = await meanwhile();
      second.cached = true;
      await first.pressesSignOut();
      await first.signsIn("bob");
      expect(second.shows()).toContain(`Waiting: ${HOBBIT}.`);

      second.cached = false;
      if (event === "pageshow") await second.hears("pageshow");
      else await second.comesToTheFront();
      expect(second.loads).toBe(2);
      expect(second.shows()).toContain("Waiting: .");
    },
  );

  it("a session answer from before that, on a page that hasn't heard of it, leaves the device his", async () => {
    device.server.session = { person: "ana", with: "password" };
    device.server.hold("GET /auth/session");
    const second = await device.openTab();
    second.cached = true;
    device.server.held.request = "";
    const first = await device.openTab();
    await first.pressesSignOut();
    await first.signsIn("bob");
    first.closes();
    device.server.held.arrives();
    await device.seconds(0);
    expect(device.stored.get("shelfmark.signed-in")).toContain("id of bob");
    expect(device.disk.copy()?.mark).toBe(device.stored.get("shelfmark.signed-in"));
    expect(second.shows()).toContain("Books: ready The Hobbit.");
  });

  it("the answer to a new username from before that sets no mark", async () => {
    const { first, second } = await meanwhile();
    second.cached = true;
    device.server.hold("POST /auth/username");
    await second.do(() => second.modules.authClient().renameUser("ana maria"));
    await first.pressesSignOut();
    device.server.held.arrives();
    await device.seconds(0);
    expect([...device.stored.keys()]).toEqual([]);
    expect(second.shows()).toContain(SIGN_IN);
  });

  it("a session answer from before that sets no mark, and is asked for again", async () => {
    const first = await anaIsIn();
    device.server.hold("GET /auth/session");
    const second = await device.openTab();
    second.cached = true;
    device.server.held.request = "";
    await first.pressesSignOut();
    device.server.weather = "no network";
    device.server.held.arrives();
    await device.seconds(0);
    expect([...device.stored.keys()]).toEqual([]);
    expect(second.shows()).not.toContain("The app.");
  });
});
