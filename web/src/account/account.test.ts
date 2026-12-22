import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountActionError, linkWard, signOut, unlinkWard, usernameOf, wardLinkOf } from "./actions";
import { checkPasswords } from "./ChangePassword";
import { checkUsername } from "./ChangeUsername";

const SIGNED_IN = {
  status: "signed_in",
  user: { id: "u1", username: "owner", role: "owner", hasPassword: true },
  session: { origin: "local", expiresAt: 0 },
} as const;

describe("the menu's Ward row", () => {
  it("is offered only when signed in to a server that has Ward, and says whether it is linked", () => {
    expect(wardLinkOf({ ...SIGNED_IN, ward: { enabled: true, linked: true } })).toEqual({
      available: true,
      linked: true,
    });
    expect(wardLinkOf({ ...SIGNED_IN, ward: { enabled: false, linked: false } })).toEqual({
      available: false,
      linked: false,
    });
    expect(wardLinkOf({ status: "signed_out", ward: { enabled: true, linked: false } })).toEqual({
      available: false,
      linked: false,
    });
    expect(wardLinkOf({ status: "loading" })).toEqual({ available: false, linked: false });
  });
});

describe("the menu's username", () => {
  it("is the signed-in user's, and empty otherwise", () => {
    expect(usernameOf({ ...SIGNED_IN, ward: { enabled: false, linked: false } })).toBe("owner");
    expect(usernameOf({ status: "signed_out", ward: { enabled: false, linked: false } })).toBe("");
    expect(usernameOf({ status: "loading" })).toBe("");
  });
});

describe("checkUsername", () => {
  it("wants a name, and a different one", () => {
    expect(checkUsername("   ", "owner")).toBe("Enter a username.");
    expect(checkUsername(" owner ", "owner")).toBe("That's already your username.");
  });

  it("leaves a new case of the same name, and the rest of the rules, to be sent", () => {
    expect(checkUsername("Owner", "owner")).toBeUndefined();
    expect(checkUsername("two  spaces", "owner")).toBeUndefined();
  });
});

describe("checkPasswords", () => {
  it("wants the current password, then 8 characters, then the same new one twice", () => {
    expect(checkPasswords({ current: "", next: "long enough", repeat: "long enough" }, true)).toEqual({
      current: "Enter your current password.",
    });
    expect(checkPasswords({ current: "old", next: "short", repeat: "short" }, true)).toEqual({
      next: "Use at least 8 characters.",
    });
    expect(checkPasswords({ current: "old", next: "long enough", repeat: "long enouhg" }, true)).toEqual({
      repeat: "The new passwords don't match.",
    });
    expect(checkPasswords({ current: "old", next: "long enough", repeat: "long enough" }, true)).toEqual({});
  });

  it("doesn't ask for a current password the account doesn't have", () => {
    expect(checkPasswords({ current: "", next: "long enough", repeat: "long enough" }, false)).toEqual({});
  });
});

describe("the account actions", () => {
  beforeEach(() => {
    vi.stubEnv("BASE_URL", "/shelfmark/");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const bodies: unknown[] = [];

  function serve(status: number, body?: unknown) {
    const calls: { url: string; method: string | undefined }[] = [];
    bodies.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method });
        if (typeof init?.body === "string") bodies.push(JSON.parse(init.body));
        return body === undefined ? new Response(null, { status }) : Response.json(body, { status });
      }),
    );
    return calls;
  }

  it("signs out, then loads the login page afresh", async () => {
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { replace } });
    const calls = serve(204);
    await signOut();
    expect(calls).toEqual([{ url: "/shelfmark-api/auth/logout", method: "POST" }]);
    expect(replace).toHaveBeenCalledWith("/shelfmark/login");
  });

  it("says why it couldn't sign out, and stays", async () => {
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { replace } });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    );
    await expect(signOut()).rejects.toThrow("Shelfmark can't be reached.");
    expect(replace).not.toHaveBeenCalled();
  });

  it("says when Ward can't be reached to link", async () => {
    serve(503, { error: "ward_unavailable" });
    await expect(linkWard("pw")).rejects.toThrow("Ward isn't answering right now. Try again later.");
  });

  it("unlinks, and when this session began with Ward and ends with it, loads the login page afresh", async () => {
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { replace } });
    serve(200, { signedOut: true });
    await unlinkWard("pw");
    expect(replace).toHaveBeenCalledWith("/shelfmark/login");
  });

  it("sends the typed password with the link and the unlink", async () => {
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { replace, assign: vi.fn() } });
    const calls = serve(200, { signedOut: false, user: null, session: null });
    await unlinkWard("hunter2 hunter2");
    expect(calls[0]).toEqual({ url: "/shelfmark-api/auth/ward/unlink", method: "POST" });
    expect(bodies[0]).toEqual({ currentPassword: "hunter2 hunter2" });
    serve(503, { error: "ward_unavailable" });
    await linkWard("hunter2 hunter2").catch(() => undefined);
    expect(bodies[0]).toEqual({ currentPassword: "hunter2 hunter2" });
  });

  it("says a wrong password is not the current one, with the library's code kept for the dialog", async () => {
    serve(401, { error: "invalid_credentials" });
    const error = await unlinkWard("wrong").catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(AccountActionError);
    expect(error).toMatchObject({
      message: "That isn't your current password.",
      error: { code: "invalid_credentials" },
    });
    serve(429, { error: "too_many_attempts", retryAfterSeconds: 45 });
    await expect(linkWard("wrong")).rejects.toThrow("Too many tries. Wait 45 seconds, then try again.");
  });

  it("says a password must come before unlinking", async () => {
    serve(409, { error: "no_local_password" });
    await expect(unlinkWard("pw")).rejects.toThrow("Set your Shelfmark password first");
  });
});
