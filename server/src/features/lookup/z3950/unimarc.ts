import { to10 } from "@shelfmark/shared";
import {
  emptySourceDraft,
  LONG_TEXT_MAX,
  pagesOf,
  SUBJECTS_MAX,
  text,
  texts,
  yearOf,
  type SourceDraft,
} from "../merge.js";
import { languageOf } from "../openlibrary.js";

const FIELD_END = 0x1e;
const SUBFIELD = 0x1f;
const RECORD_END = 0x1d;

export interface Field {
  tag: string;
  data?: string;
  indicators?: string;
  subfields?: [code: string, value: string][];
}

export function parseRecord(record: Buffer): Field[] | null {
  if (record.length < 25) return null;
  const leader = record.subarray(0, 24).toString("latin1");
  const base = Number(leader.slice(12, 17));
  if (!/^\d{5}$/.test(leader.slice(12, 17)) || base < 25 || base > record.length) return null;

  const fields: Field[] = [];
  for (let at = 24; at + 12 <= base - 1 && record[at] !== FIELD_END; at += 12) {
    const entry = record.subarray(at, at + 12).toString("latin1");
    if (!/^[0-9A-Za-z]{3}\d{9}$/.test(entry)) return null;
    const tag = entry.slice(0, 3);
    const length = Number(entry.slice(3, 7));
    const start = base + Number(entry.slice(7, 12));
    let bytes = record.subarray(start, Math.min(start + length, record.length));
    while (bytes.length > 0 && (bytes.at(-1) === FIELD_END || bytes.at(-1) === RECORD_END))
      bytes = bytes.subarray(0, -1);

    if (/^00\d$/.test(tag)) {
      fields.push({ tag, data: bytes.toString("utf8") });
      continue;
    }
    const indicators = bytes.subarray(0, 2).toString("utf8");
    const subfields: [string, string][] = [];
    for (const part of split(bytes.subarray(2), SUBFIELD).slice(1)) {
      const code = part[0];
      if (code === undefined) continue;
      subfields.push([String.fromCharCode(code), part.subarray(1).toString("utf8")]);
    }
    fields.push({ tag, indicators, subfields });
  }
  return fields;
}

function split(bytes: Buffer, separator: number): Buffer[] {
  const parts: Buffer[] = [];
  let from = 0;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === separator) {
      parts.push(bytes.subarray(from, i));
      from = i + 1;
    }
  }
  parts.push(bytes.subarray(from));
  return parts;
}

function all(fields: readonly Field[], tag: string): Field[] {
  return fields.filter((field) => field.tag === tag);
}

function sub(field: Field | undefined, code: string): string | undefined {
  return field?.subfields?.find(([c]) => c === code)?.[1];
}

function subs(field: Field, code: string): string[] {
  return (field.subfields ?? []).filter(([c]) => c === code).map(([, value]) => value);
}

export function clean(value: string | undefined, romanian: boolean): string | undefined {
  if (value === undefined) return undefined;
  let out = value.replace(/<<|>>|[\u0088\u0089\u0098\u009c]/g, "").replace(/[\s/:;,=]+$/u, "");
  if (/[^.]\.$/u.test(out) && !/(^|[\s.])\p{L}\.$/u.test(out)) out = out.slice(0, -1);
  if (romanian) out = out.replace(/ş/g, "ș").replace(/Ş/g, "Ș").replace(/ţ/g, "ț").replace(/Ţ/g, "Ț");
  return out.trim();
}

function pagesIn(extent: string | undefined): number | null {
  const match = extent ? /(\d+)\s*(?:,\s*\[\d+\]\s*)?p\b/.exec(extent) : null;
  return match ? pagesOf(match[1]) : null;
}

function personName(field: Field, romanian: boolean): string | undefined {
  const surname = clean(sub(field, "a"), romanian);
  const forename = clean(sub(field, "b"), romanian);
  if (!surname) return undefined;
  return forename ? `${forename} ${surname}` : surname;
}

function isbnsOf(fields: readonly Field[]): string[] {
  return all(fields, "010")
    .flatMap((field) => subs(field, "a"))
    .map((value) => value.replace(/[^0-9Xx]/g, "").toUpperCase());
}

export function recordFor(isbn13: string, records: readonly Buffer[]): Field[] | undefined {
  const parsed = records.map(parseRecord).filter((fields): fields is Field[] => fields !== null);
  const isbn10 = to10(isbn13);
  return parsed.find((fields) => isbnsOf(fields).some((id) => id === isbn13 || id === isbn10)) ?? parsed[0];
}

export function readUnimarc(fields: readonly Field[]): SourceDraft {
  const language = languageOf(sub(all(fields, "101")[0], "a"));
  const romanian = language === "ro" || language === null;
  const c = (value: string | undefined) => clean(value, romanian);

  const title = all(fields, "200")[0];
  const draft = emptySourceDraft();
  draft.title = text(c(sub(title, "i")) ?? c(sub(title, "a")));
  draft.subtitle = text(c(sub(title, "e")));

  const people = ["700", "701", "710", "711"].flatMap((tag) => all(fields, tag));
  draft.authors = texts(people.map((field) => personName(field, romanian)));
  if (draft.authors.length === 0 && title) draft.authors = texts([c(sub(title, "f"))]);

  const imprint = all(fields, "210")[0] ?? all(fields, "214")[0];
  draft.publisher = text(c(sub(imprint, "c")));
  const coded = all(fields, "100")[0];
  draft.publishedYear = yearOf(sub(imprint, "d")) ?? yearOf(sub(coded, "a")?.slice(9, 13)) ?? yearOf(sub(imprint, "e"));

  draft.pages = pagesIn(sub(all(fields, "215")[0], "a"));
  draft.language = language;
  draft.description = text(c(sub(all(fields, "330")[0], "a")), LONG_TEXT_MAX);
  draft.subjects = texts(
    all(fields, "606").map((field) => c(sub(field, "a"))),
    SUBJECTS_MAX,
  );
  return draft;
}
