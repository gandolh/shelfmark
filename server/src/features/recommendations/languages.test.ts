import { FRENCH_MAX } from "@shelfmark/shared";
import { describe, expect, it } from "vitest";
import { allowedLanguage, capFrench } from "./languages.js";

const titled = (title: string, language: string | null, languages: string[] = language === null ? [] : [language]) => ({
  title,
  language,
  languages,
});

describe("the recommendation languages", () => {
  it("keep a work whose first language is Romanian, English or French", () => {
    expect(allowedLanguage(titled("Baltagul", "ro"))).toBe(true);
    expect(allowedLanguage(titled("Villette", "en"))).toBe(true);
    expect(allowedLanguage(titled("Madame Bovary", "fr"))).toBe(true);
  });

  it("drop every other first language, even when an allowed one follows", () => {
    for (const language of ["de", "it", "ru", "es"]) {
      expect(allowedLanguage(titled("Some Title", language))).toBe(false);
    }
    expect(allowedLanguage(titled("Cien años de soledad", "es", ["es", "en"]))).toBe(false);
    expect(allowedLanguage(titled("The Lord of the Rings", "en", ["en", "de"]))).toBe(true);
  });

  it("keep a work with no language at all only when its title is in the Latin script", () => {
    expect(allowedLanguage(titled("Omoo", null))).toBe(true);
    expect(allowedLanguage(titled("Ispovedʹ", null))).toBe(true);
    expect(allowedLanguage(titled("1984", null))).toBe(true);
    expect(allowedLanguage(titled("Война и мир", null))).toBe(false);
    expect(allowedLanguage(titled("Ὀδύσσεια", null))).toBe(false);
    expect(allowedLanguage(titled("吾輩は猫である", null))).toBe(false);
  });

  it("drop a work whose first language Open Library names but the catalog can't map", () => {
    expect(allowedLanguage(titled("Some Title", null, ["en"]))).toBe(false);
  });

  it("read a stored row, which keeps only its first language", () => {
    expect(allowedLanguage({ title: "Omoo", language: null })).toBe(true);
    expect(allowedLanguage({ title: "Der Process", language: "de" })).toBe(false);
  });

  it("move French after the rest and keep at most the cap", () => {
    const rows = [
      { id: 1, language: "fr" },
      { id: 2, language: "en" },
      { id: 3, language: "fr" },
      { id: 4, language: "ro" },
      { id: 5, language: "fr" },
      { id: 6, language: null },
      { id: 7, language: "fr" },
    ];
    expect(capFrench(rows, FRENCH_MAX).map((row) => row.id)).toEqual([2, 4, 6, 1, 3, 5]);
    expect(capFrench(rows, 0).map((row) => row.id)).toEqual([2, 4, 6]);
  });
});
