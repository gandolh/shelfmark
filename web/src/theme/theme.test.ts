import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveTheme } from "./theme";

const KEY = "shelfmark.theme";

type FakeStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

function memory(stored: Record<string, string> = {}): FakeStorage & { stored: Record<string, string> } {
  return {
    stored,
    getItem: (key) => stored[key] ?? null,
    setItem: (key, value) => {
      stored[key] = value;
    },
  };
}

const blocked: FakeStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

async function freshStore(storage: FakeStorage) {
  const html = { dataset: {} as Record<string, string> };
  vi.resetModules();
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", { documentElement: html });
  vi.stubGlobal("localStorage", storage);
  const store = await import("./theme");
  return { ...store, html };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("resolveTheme", () => {
  it("shows light on a first visit even where the system prefers dark", async () => {
    const { getTheme } = await freshStore(memory());
    expect(resolveTheme(getTheme(), true)).toBe("light");
  });

  it("keeps Light and Dark whatever the system says", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("follows the system, in both directions, on System", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("the stored choice", () => {
  it("round-trips each of the three through shelfmark.theme and lands on <html data-theme>", async () => {
    for (const theme of ["light", "dark", "system"] as const) {
      const storage = memory();
      const first = await freshStore(storage);
      first.setTheme(theme);
      expect(storage.stored[KEY]).toBe(theme);
      expect(first.html.dataset.theme).toBe(theme);
      const next = await freshStore(storage);
      expect(next.getTheme()).toBe(theme);
      expect(next.html.dataset.theme).toBe(theme);
    }
  });

  it("reads a corrupt value as light", async () => {
    const { getTheme, html, isTheme } = await freshStore(memory({ [KEY]: "sepia" }));
    expect(getTheme()).toBe("light");
    expect(html.dataset.theme).toBe("light");
    expect(isTheme("sepia")).toBe(false);
  });

  it("gives light when storage throws, and a pick still applies", async () => {
    const { getTheme, setTheme, html } = await freshStore(blocked);
    expect(getTheme()).toBe("light");
    expect(() => setTheme("dark")).not.toThrow();
    expect(getTheme()).toBe("dark");
    expect(html.dataset.theme).toBe("dark");
  });
});
