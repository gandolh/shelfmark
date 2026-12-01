import { cip, parseIsbn } from "@shelfmark/shared";

/**
 * Finding the CIP description in what OCR read off a copyright page, and
 * reading it with the parser the server uses for the national library's
 * monthly lists (`cip.readDescription`). A book prints it like this:
 *
 *     Descrierea CIP a Bibliotecii Naţionale a României
 *     PALEOLOGU, THEODOR
 *         Ce ne facem cu atîţia proşti? / Theodor Paleologu. -
 *     Bucureşti : Editura Trei, 2026
 *         ISBN 978-606-40-3136-5
 *
 *     821.135.1
 *
 * OCR keeps the lines but not the indents, so the description is the lines
 * after the heading up to the ISBN, a note ("Conţine bibliografie") or the
 * end of the imprint, folded into one line the way the list parser expects:
 * the main heading ends with ". ", "Cluj-" and "Napoca" are one word, the rest
 * join with a space.
 */

const HEADING = /descrierea\s+c\s*[il1|]\s*p\b/iu;
const HEADING_TAIL = /^(?:a\s+)?(?:bibliotecii\s+)?(?:na[țţt]ionale\s+)?(?:a\s+)?rom[âa]niei\.?$/iu;
const ISBN_WORD = /(?<![\p{L}\d])[I1l|][ \t]?S[ \t]?B[ \t]?N[ \t]*[:.]?[ \t]*/gu;
const AFTER =
  /^(?:Con[țţt]ine\b|Bibliogr|Index\b|Tit\.\s*orig|Text\s+(?:în|in|paralel)\b|Not[ăa]\b|Glosar\b|Rezumat\b|\d+\s+vol\b|(?:Vol|Cartea|Partea|Tom)\.?\s*\d|ISBN\b)/iu;
const MAIN_HEADING = /^\p{Lu}[\p{Lu}\p{M}'’\- ]*\p{Lu}(?:\s*\([^)]*\))?(?:,\s*[^/:;.]{1,40})?\.?$/u;
const ENDS_ON_YEAR = /\.\s+-\s+.*,\s*\[?[12]\d{3}\]?-?\.?$/u;

export function tidyOcr(text: string): string {
  return cip
    .romanian(text)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+[|_=~—»«]+[ \t]*$/gmu, "")
    .replace(ISBN_WORD, "ISBN ")
    .replace(
      /(ISBN )([\dOIl| -]{10,24})/gu,
      (_, word: string, digits: string) => word + digits.replace(/O/g, "0").replace(/[Il|]/g, "1"),
    )
    .replace(/(ISBN [\d -]*\d-)[ \t]*\n\s*(?=\d)/gu, "$1");
}

function fold(lines: readonly string[]): string {
  let out = "";
  lines.forEach((raw, i) => {
    let line = raw.trim();
    if (i === 0 && MAIN_HEADING.test(line) && lines.length > 1) line = line.replace(/\.?$/u, ".");
    out = out === "" ? line : /\p{L}-$/u.test(out) ? out + line : `${out} ${line}`;
  });
  return out.replace(/\s:\s(?=(?:trad|il|ilustr|ed|coord|pref|postf|cuv|red|sel|ref|note)\b)/giu, " ; ");
}

function isbnOf(written: string): string | null {
  const chars = written.replace(/[^\dXx]/g, "").toUpperCase();
  for (const length of [chars.length, 13, 10]) {
    const parsed = parseIsbn(chars.slice(0, length));
    if (parsed.ok) return parsed.isbn13;
  }
  return null;
}

export interface CipFields {
  title: string | null;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  year: number | null;
  isbn13: string | null;
}

function withoutAuthorTail(text: string | null, authors: readonly string[], description: string): string | null {
  if (text === null || description.includes(" / ")) return text;
  const lower = text.toLocaleLowerCase("ro");
  for (const author of authors) {
    if (lower.endsWith(` ${author.toLocaleLowerCase("ro")}`)) return text.slice(0, -(author.length + 1)).trim() || null;
  }
  return text;
}

export type CipRead =
  | {
      found: true;
      fields: CipFields;
      description: string;
      isbns: string[];
    }
  | { found: false };

export function readCipBlock(ocr: string): CipRead {
  const lines = tidyOcr(ocr)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const at = lines.findIndex((line) => HEADING.test(line));
  if (at < 0) return { found: false };

  let from = at + 1;
  while (from < lines.length && HEADING_TAIL.test(lines[from] ?? "")) from++;

  const taken: string[] = [];
  let to = from;
  for (; to < lines.length; to++) {
    const line = lines[to] ?? "";
    if (taken.length > 0 && AFTER.test(line)) break;
    if (/^ISBN\b/u.test(line)) break;
    taken.push(line);
    if (ENDS_ON_YEAR.test(fold(taken))) {
      to++;
      break;
    }
  }
  const description = fold(taken);
  const read = cip.readDescription(description);

  const found = [...lines.slice(to).join("\n").matchAll(cip.ISBN)].map((match) => isbnOf(match[1] ?? ""));
  const isbns = [...new Set(found.filter((isbn) => isbn !== null))];

  return {
    found: true,
    description,
    isbns,
    fields: {
      title:
        read.subtitle === null ? (withoutAuthorTail(read.title, read.authors, description) ?? read.title) : read.title,
      subtitle: withoutAuthorTail(read.subtitle, read.authors, description),
      authors: read.authors,
      publisher: read.publisher,
      year: read.year,
      isbn13: isbns.length === 1 ? (isbns[0] ?? null) : null,
    },
  };
}
