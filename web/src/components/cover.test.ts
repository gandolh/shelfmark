import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { authorLine, BOOK_PAGE_COVER_SIZES, COVER_TINT_COUNT, coverSizes, coverTint, tintKey } from "./cover";

const tokens = readFileSync(new URL("../styles/index.css", import.meta.url), "utf8");

function coverTokens(): Map<number, { bg?: Pair; ink?: Pair }> {
  const tints = new Map<number, { bg?: Pair; ink?: Pair }>();
  for (const match of tokens.matchAll(
    /--color-cover-(\d+)-(bg|ink):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)\s*;/gi,
  )) {
    const [, n = "", part, light = "", dark = ""] = match;
    const tint = tints.get(Number(n)) ?? {};
    tint[part as "bg" | "ink"] = { light, dark };
    tints.set(Number(n), tint);
  }
  return tints;
}

interface Pair {
  light: string;
  dark: string;
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [value >> 16, (value >> 8) & 0xff, value & 0xff].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe("coverTint", () => {
  it("is one of eight", () => {
    for (const title of ["", "a", "Solenoid", "Întâmplări în irealitatea imediată", "x".repeat(500)]) {
      const tint = coverTint(title);
      expect(Number.isInteger(tint)).toBe(true);
      expect(tint).toBeGreaterThanOrEqual(1);
      expect(tint).toBeLessThanOrEqual(COVER_TINT_COUNT);
    }
  });

  it("is stable: the same title has the same tint on every device and in every release", () => {
    expect(coverTint("Solenoid")).toBe(coverTint("Solenoid"));
    expect(
      ["Solenoid", "O vară cu Isidor", "Paturi oculte", "Inocenții", "The Road", "Sapiens", "Dune", "Orbitor"].map(
        coverTint,
      ),
    ).toEqual([7, 3, 5, 8, 3, 3, 4, 7]);
  });

  it("ignores case, spacing and diacritics, so both Romanian spellings match", () => {
    expect(tintKey("  Inocenții  ")).toBe("inocentii");
    expect(coverTint("Inocenţii")).toBe(coverTint("Inocenții"));
    expect(coverTint("Paturi  oculte")).toBe(coverTint("paturi oculte"));
    expect(coverTint("ÎNTÂMPLĂRI")).toBe(coverTint("intamplari"));
  });

  it("spreads a shelf of titles over every tint", () => {
    const titles = Array.from({ length: 400 }, (_, i) => `Book number ${i}`);
    const counts = new Map<number, number>();
    for (const title of titles) counts.set(coverTint(title), (counts.get(coverTint(title)) ?? 0) + 1);
    expect(counts.size).toBe(COVER_TINT_COUNT);
    for (const count of counts.values()) expect(count).toBeGreaterThan(400 / COVER_TINT_COUNT / 2);
  });
});

describe("the tints in index.css", () => {
  it("defines exactly eight, each with its ink", () => {
    const tints = coverTokens();
    expect([...tints.keys()].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const [n, tint] of tints) {
      expect(tint.bg, `--color-cover-${n}-bg`).toBeDefined();
      expect(tint.ink, `--color-cover-${n}-ink`).toBeDefined();
    }
  });

  it("gives every tint's text at least 4.5:1", () => {
    for (const [n, { bg, ink }] of coverTokens()) {
      for (const theme of ["light", "dark"] as const) {
        const [on, under] = [ink?.[theme] ?? "", bg?.[theme] ?? ""];
        expect(contrast(under, on), `tint ${n}, ${theme}: ${on} on ${under}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("authorLine", () => {
  it("names one or two authors, and counts the rest", () => {
    expect(authorLine([])).toBe("");
    expect(authorLine(["Mircea Cărtărescu"])).toBe("Mircea Cărtărescu");
    expect(authorLine(["Mircea Eliade", " Ioan Petru Culianu "])).toBe("Mircea Eliade and Ioan Petru Culianu");
    expect(authorLine(["A", "B", "C", "D"])).toBe("A, B and 2 more");
    expect(authorLine(["", "  "])).toBe("");
  });
});

describe("coverSizes", () => {
  it("tells the browser the cover's drawn width, so a table cover takes the 160 px file", () => {
    expect(coverSizes(44)).toBe("44px");
    expect(coverSizes(64)).toBe("64px");
    expect(coverSizes(72)).toBe("72px");
  });

  it("gives the book page's cover 320 px from the tablet up and the window's width below", () => {
    expect(coverSizes("100%")).toBe(BOOK_PAGE_COVER_SIZES);
    expect(BOOK_PAGE_COVER_SIZES).toBe("(min-width: 768px) 320px, 100vw");
  });

  it("falls back to the window's width when it knows nothing", () => {
    expect(coverSizes(undefined)).toBe("100vw");
  });
});
