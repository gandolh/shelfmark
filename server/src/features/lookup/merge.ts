import type { CoverCandidate, Draft, LookupOutcome, LookupResponse, LookupSource } from "@shelfmark/shared";
import type { LookupCache } from "./cache.js";

export type SourceDraft = Omit<Draft, "isbn13" | "sources">;

export interface LookupSourceClient {
  readonly source: LookupSource;
  readonly enabled: boolean;
  readonly cached?: false;
  fetch(isbn13: string): Promise<unknown>;
  read(isbn13: string, response: unknown): SourceDraft | null;
}

export type Tried = LookupResponse["tried"][number];

export interface LookupResult {
  draft: Draft | null;
  tried: Tried[];
}

export interface Lookup {
  lookup(isbn13: string): Promise<LookupResult>;
}

export interface LookupOptions {
  sources: readonly LookupSourceClient[];
  cache: LookupCache;
  onError?: (source: LookupSource, isbn13: string, error: unknown) => void;
}

export const SHORT_TEXT_MAX = 500;
export const LONG_TEXT_MAX = 20_000;
export const LIST_MAX = 100;
const PAGES_MAX = 100_000;
export const SUBJECTS_MAX = 10;

export function emptySourceDraft(): SourceDraft {
  return {
    title: null,
    subtitle: null,
    authors: [],
    publisher: null,
    publishedYear: null,
    pages: null,
    language: null,
    description: null,
    subjects: [],
    coverCandidates: [],
  };
}

export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function text(value: unknown, max = SHORT_TEXT_MAX): string | null {
  if (typeof value !== "string") return null;
  let out = value.normalize("NFC");
  out = max > SHORT_TEXT_MAX ? out.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n") : out.replace(/\s+/g, " ");
  out = out.trim().slice(0, max).trim();
  return out === "" ? null : out;
}

export function texts(values: readonly unknown[], max = LIST_MAX): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const item = text(value);
    if (item === null || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    out.push(item);
    if (out.length === max) break;
  }
  return out;
}

export function yearOf(value: unknown): number | null {
  if (typeof value === "number") return Number.isInteger(value) && value >= 1000 && value <= 2999 ? value : null;
  if (typeof value !== "string") return null;
  const match = /(?<!\d)([12]\d{3})(?!\d)/.exec(value);
  return match ? Number(match[1]) : null;
}

export function pagesOf(value: unknown): number | null {
  const pages = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return typeof pages === "number" && Number.isInteger(pages) && pages > 0 && pages <= PAGES_MAX ? pages : null;
}

type Field = Exclude<keyof SourceDraft, "coverCandidates">;
const FIELDS: readonly Field[] = [
  "title",
  "subtitle",
  "authors",
  "publisher",
  "publishedYear",
  "pages",
  "language",
  "description",
  "subjects",
];

function filled(value: SourceDraft[Field]): boolean {
  return Array.isArray(value) ? value.length > 0 : value !== null;
}

export function mergeDrafts(
  isbn13: string,
  answers: readonly { source: LookupSource; draft: SourceDraft | null }[],
): Draft | null {
  const found = answers.filter(
    (answer): answer is { source: LookupSource; draft: SourceDraft } => answer.draft !== null,
  );
  const [firstFound] = found;
  if (!firstFound) return null;

  const merged: SourceDraft = emptySourceDraft();
  const contributors = new Set<LookupSource>();
  for (const { source, draft } of found) {
    for (const field of FIELDS) {
      if (!filled(merged[field]) && filled(draft[field])) {
        (merged as Record<Field, unknown>)[field] = draft[field];
        contributors.add(source);
      }
    }
    for (const candidate of draft.coverCandidates) {
      if (!merged.coverCandidates.some((known) => known.url === candidate.url)) {
        merged.coverCandidates.push(candidate);
        contributors.add(source);
      }
    }
  }

  const sources = contributors.size > 0 ? [...contributors] : [firstFound.source];
  return { isbn13, ...merged, sources };
}

export function createLookup({ sources, cache, onError }: LookupOptions): Lookup {
  async function ask(
    client: LookupSourceClient,
    isbn13: string,
  ): Promise<{ outcome: LookupOutcome; draft: SourceDraft | null }> {
    const cached = client.cached === false ? undefined : cache.get(isbn13, client.source);
    if (cached) {
      const draft = client.read(isbn13, cached.response);
      return { outcome: draft ? "found" : "not_found", draft };
    }
    if (!client.enabled) return { outcome: "skipped_no_key", draft: null };

    let response: unknown;
    try {
      response = await client.fetch(isbn13);
    } catch (error) {
      onError?.(client.source, isbn13, error);
      return { outcome: "error", draft: null };
    }
    const draft = client.read(isbn13, response);
    const outcome = draft ? "found" : "not_found";
    if (client.cached !== false) cache.put(isbn13, client.source, { outcome, response });
    return { outcome, draft };
  }

  async function run(isbn13: string): Promise<LookupResult> {
    const tried: Tried[] = [];
    const answers: { source: LookupSource; draft: SourceDraft | null }[] = [];
    for (const client of sources) {
      if (mergeDrafts(isbn13, answers)?.title) break;
      const { outcome, draft } = await ask(client, isbn13);
      tried.push({ source: client.source, outcome });
      answers.push({ source: client.source, draft });
    }
    return { draft: mergeDrafts(isbn13, answers), tried };
  }

  const running = new Map<string, Promise<LookupResult>>();
  return {
    lookup(isbn13) {
      let result = running.get(isbn13);
      if (result === undefined) {
        result = run(isbn13).finally(() => running.delete(isbn13));
        running.set(isbn13, result);
      }
      return result;
    },
  };
}

export function httpsCandidate(url: unknown, source: LookupSource): CoverCandidate | null {
  if (typeof url !== "string" || !URL.canParse(url)) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  parsed.protocol = "https:";
  return { url: parsed.href, source };
}
