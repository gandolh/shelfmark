/**
 * Reading a CIP description, the ISBD-style text the national library writes
 * for every Romanian book before it is printed:
 *
 *     PALEOLOGU, THEODOR. Ce ne facem cu atîţia proşti? / Theodor Paleologu. -
 *     Bucureşti : Editura Trei, 2026
 *
 * The server reads it from the monthly CIP lists (`server/src/cip/parse.ts`,
 * which also uses the helpers below for a volume's own part), and the web app
 * from OCR of the block a book prints on its copyright page. Moved
 * here from the server unchanged on 2026-10-23, so both read it with the same
 * tested code. No imports, so it runs anywhere.
 *
 * Exported from the package as one namespace, `cip`, since the helpers carry
 * generic names (`tidy`, `squash`, `AREA`, `ISBN`).
 */

export const ISBN = /ISBN[ \t]+((?:97[89][- ]?)?\d[\d -]{8,16}[\dXx])/g;

export function romanian(text: string): string {
  return text.replace(/ş/g, "ș").replace(/Ş/g, "Ș").replace(/ţ/g, "ț").replace(/Ţ/g, "Ț").normalize("NFC");
}

export const squash = (text: string) => text.replace(/\s+/g, " ").trim();

export function tidy(text: string | undefined): string | null {
  if (text === undefined) return null;
  const out = squash(text)
    .replace(/[\s/:;,=]+$/u, "")
    .replace(/(?<![.\s]\p{L})\.$/u, "");
  return out === "" ? null : out;
}

const ROLE =
  /^\[?(trad|il|ilustr|ed|coord|pref|postf|cuv|red|sel|antol|adapt|prez|note|introd|ref|tr|transl|comp|îngr|ingr|cop|foto|desene|lb|vol)\b/iu;
const HONORIFICS =
  /(^|,\s+|\s(?:și|şi|cu)\s+)(?:(?:prof|conf|lect|asist|univ|dr|ing|ec|pr|arhim|assoc|phd|eng|acad|av|col|gen|ș\.l|sl)\.?\s+)+/giu;

function namesIn(statement: string): string[] {
  let first = squash((statement.split(" ; ")[0] ?? "").replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(HONORIFICS, "$1"));
  if (ROLE.test(first)) return [];
  if (/^\p{Ll}/u.test(first)) {
    const after = /\bde\s+(\p{Lu}.*)$/u.exec(first);
    if (!after) return [];
    first = after[1] ?? "";
  }
  return first
    .split(/,\s+|\s+&\s+|\s+(?:și|şi|cu|and)\s+/u)
    .map((name) => squash(name.replace(/(?:\.\.\.|…)$/u, "")))
    .filter((name) => name.length > 1 && /^\p{Lu}/u.test(name) && !ROLE.test(name));
}

function fromHeading(heading: string): string {
  const cased = (part: string) =>
    part
      .trim()
      .toLowerCase()
      .replace(/(^|[\s\-'’])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
  const [surname = "", forename] = heading.split(/,\s*/);
  return squash(forename ? `${cased(forename)} ${cased(surname)}` : cased(surname));
}

export interface Description {
  title: string | null;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  city: string | null;
  year: number | null;
}

export const AREA = /\.\s+-\s+|(?<=\d)\s+-\s+(?=\p{Lu}[^:]{0,60}\s:\s)/u;

export function readImprint(area: string): Pick<Description, "publisher" | "city" | "year"> {
  const parts = area.split(/\s:\s/u);
  const [place, publisher] = parts.length > 1 ? parts : [undefined, parts[0]];
  const years = [...area.matchAll(/(?<!\d)([12]\d{3})(?!\d)/gu)].map((m) => Number(m[1]));
  return {
    city: tidy(place),
    publisher: tidy(publisher?.split(" ; ")[0]?.replace(/,\s*\[?\d{4}.*$/u, "")),
    year: years.at(-1) ?? null,
  };
}

export const isImprint = (area: string) =>
  /^\[?\p{Lu}[^:]{0,60}\s:\s\S/u.test(area.trim()) || /^\p{Lu}[^:]{1,80},\s*\[?[12]\d{3}\]?-?$/u.test(area.trim());

export function readDescription(text: string): Description {
  let rest = squash(text);
  const heading = /^([\p{Lu}][\p{Lu}\p{M}'’\- ]*(?:\s*\([^)]*\))?(?:,\s*[^.,]{1,40})?)\.\s+(.*)$/u.exec(rest);
  const headingText = heading?.[1];
  const headingName = headingText && /^\p{Lu}[\p{Lu}\p{M}'’\- ]*\p{Lu}/u.test(headingText) ? headingText : null;
  if (headingName) rest = heading?.[2] ?? rest;

  const areas = rest.split(AREA);
  const [titleArea = "", ...others] = areas;
  const imprint = others.find(isImprint);

  const slash = titleArea.indexOf(" / ");
  const titlePart = slash >= 0 ? titleArea.slice(0, slash) : titleArea;
  const statement = slash >= 0 ? titleArea.slice(slash + 3) : "";
  const colon = titlePart.indexOf(" : ");
  const title = tidy(colon >= 0 ? titlePart.slice(0, colon) : titlePart);
  const subtitle = colon >= 0 ? tidy(titlePart.slice(colon + 3)) : null;

  let authors = namesIn(statement);
  if (authors.length === 0 && headingName && (headingName.includes(",") || !/\s/.test(headingName.trim()))) {
    authors = [fromHeading(headingName.replace(/\s*\([^)]*\)/, ""))];
  }

  const where = imprint ? readImprint(imprint) : { publisher: null, city: null, year: null };
  return { title, subtitle, authors, ...where };
}
