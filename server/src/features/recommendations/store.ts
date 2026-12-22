import {
  closeToSchema,
  FRENCH_MAX,
  recommendationSchema,
  type CloseTo,
  type Recommendation,
  type RecommendationSource,
} from "@shelfmark/shared";
import type { Db } from "../../db/open.js";
import type { Known } from "./dedup.js";
import { array, record } from "../lookup/index.js";
import { titleKey, workKeyOf } from "./keys.js";
import { allowedLanguage, capFrench } from "./languages.js";

export interface StoredRecommendation {
  key: string;
  workKey: string | null;
  title: string;
  authors: readonly string[];
  year: number | null;
  language: string | null;
  coverUrl: string | null;
  isbns: readonly string[];
  reasons: readonly string[];
  closeTo?: CloseTo | null;
  source: RecommendationSource;
  score: number;
}

export interface LibraryBook {
  id: number;
  title: string;
  subtitle: string | null;
  authors: readonly string[];
  subjects: readonly string[];
  tags: readonly string[];
  language: string | null;
  collection: "owned" | "wishlist";
  bestRating: number | null;
  statuses: readonly string[];
}

export interface RecommendationStore {
  known(): Known;
  library(): LibraryBook[];
  listedSources(): Map<string, RecommendationSource>;
  list(limit: number): Recommendation[];
  append(picks: readonly StoredRecommendation[]): void;
  replaceSource(source: RecommendationSource, picks: readonly StoredRecommendation[]): void;
  dismiss(key: string): boolean;
  coverUrl(key: string): string | null;
}

interface Row {
  key: string;
  title: string;
  authors: string;
  year: number | null;
  language: string | null;
  cover_url: string | null;
  isbns: string;
  title_key: string;
  reasons: string;
  close_to: string | null;
  source: RecommendationSource;
  score: number;
}

const strings = (json: string): string[] =>
  (JSON.parse(json) as unknown[]).filter((v): v is string => typeof v === "string");

function parseCloseTo(json: string | null): CloseTo | null {
  if (json === null) return null;
  try {
    const parsed = closeToSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function cachedWorkKey(response: string): string | null {
  try {
    const details = record(record(JSON.parse(response))?.details);
    for (const edition of Object.values(details ?? {})) {
      const work = record(array(record(record(edition)?.details)?.works)[0])?.key;
      const key = workKeyOf(work);
      if (key !== null) return key;
    }
  } catch {
    // Not JSON: no work key.
  }
  return null;
}

export function createRecommendationStore(db: Db, now: () => Date = () => new Date()): RecommendationStore {
  const books = db.prepare<[], { isbn13: string | null; title: string; authors: string }>(
    "SELECT isbn13, title, authors FROM books",
  );
  const cached = db.prepare<[], { isbn13: string; response: string }>(
    `SELECT c.isbn13, c.response FROM lookup_cache c JOIN books b ON b.isbn13 = c.isbn13
     WHERE c.source = 'openlibrary' AND c.outcome = 'found'`,
  );
  const dismissals = db.prepare<[], { key: string; kind: "work" | "title" }>(
    "SELECT key, kind FROM recommendation_dismissals",
  );
  const rows = db.prepare<[], Row>("SELECT * FROM recommendations ORDER BY score DESC, rowid");
  const byKey = db.prepare<[string], Row>("SELECT * FROM recommendations WHERE key = ?");
  const coverOf = db.prepare<[string], { coverUrl: string | null }>(
    "SELECT cover_url AS coverUrl FROM recommendations WHERE key = ?",
  );
  const insert = db.prepare(`
    INSERT INTO recommendations (key, title, authors, year, language, cover_url, isbn13, isbns, title_key, reasons, close_to, source, score, refreshed_at)
    VALUES (@key, @title, @authors, @year, @language, @coverUrl, @isbn13, @isbns, @titleKey, @reasons, @closeTo, @source, @score, @at)
    ON CONFLICT (key) DO UPDATE SET
      reasons = excluded.reasons, close_to = excluded.close_to, source = excluded.source, score = excluded.score,
      refreshed_at = excluded.refreshed_at`);
  const sources = db.prepare<[], { key: string; title_key: string; source: RecommendationSource }>(
    "SELECT key, title_key, source FROM recommendations",
  );
  const library = db.prepare<
    [],
    {
      id: number;
      title: string;
      subtitle: string | null;
      authors: string;
      subjects: string;
      tags: string;
      language: string | null;
      collection: "owned" | "wishlist";
      best_rating: number | null;
      statuses: string;
    }
  >(`
    SELECT b.id, b.title, b.subtitle, b.authors, b.subjects, b.language, b.collection,
      (SELECT json_group_array(t.name) FROM book_tags bt JOIN tags t ON t.id = bt.tag_id WHERE bt.book_id = b.id) AS tags,
      (SELECT max(r.rating) FROM readings r WHERE r.book_id = b.id) AS best_rating,
      (SELECT json_group_array(r.status) FROM readings r WHERE r.book_id = b.id AND r.status <> 'unread') AS statuses
    FROM books b ORDER BY b.id`);
  const remove = db.prepare<[string]>("DELETE FROM recommendations WHERE key = ?");
  const removeSource = db.prepare<[string]>("DELETE FROM recommendations WHERE source = ?");
  const dismiss = db.prepare<[string, string, string]>(
    "INSERT OR IGNORE INTO recommendation_dismissals (key, kind, dismissed_at) VALUES (?, ?, ?)",
  );

  function known(): Known {
    const isbns = new Set<string>();
    const titleKeys = new Set<string>();
    for (const book of books.all()) {
      if (book.isbn13) isbns.add(book.isbn13);
      titleKeys.add(titleKey(book.title, strings(book.authors)));
    }
    const workKeys = new Set<string>();
    for (const { response } of cached.all()) {
      const key = cachedWorkKey(response);
      if (key !== null) workKeys.add(key);
    }
    const dismissedWorks = new Set<string>();
    const dismissedTitles = new Set<string>();
    for (const { key, kind } of dismissals.all()) (kind === "work" ? dismissedWorks : dismissedTitles).add(key);
    return { isbns, workKeys, titleKeys, dismissedWorks, dismissedTitles };
  }

  const toRow = (pick: StoredRecommendation, at: string) => ({
    key: pick.key,
    title: pick.title,
    authors: JSON.stringify(pick.authors),
    year: pick.year,
    language: pick.language,
    coverUrl: pick.coverUrl,
    isbn13: pick.isbns[0] ?? null,
    isbns: JSON.stringify(pick.isbns),
    titleKey: titleKey(pick.title, pick.authors),
    reasons: JSON.stringify(pick.reasons),
    closeTo: pick.closeTo ? JSON.stringify(pick.closeTo) : null,
    source: pick.source,
    score: pick.score,
    at,
  });

  return {
    known,
    library: () =>
      library.all().map((row) => ({
        id: row.id,
        title: row.title,
        subtitle: row.subtitle,
        authors: strings(row.authors),
        subjects: strings(row.subjects),
        tags: strings(row.tags),
        language: row.language,
        collection: row.collection,
        bestRating: row.best_rating,
        statuses: strings(row.statuses),
      })),
    listedSources() {
      const out = new Map<string, RecommendationSource>();
      for (const row of sources.all()) {
        out.set(row.key, row.source);
        out.set(`t:${row.title_key}`, row.source);
      }
      return out;
    },
    list(limit) {
      const have = known();
      const bySource = new Map<RecommendationSource, Recommendation[]>();
      for (const row of rows.all()) {
        if (!allowedLanguage(row)) continue;
        const isbns = strings(row.isbns);
        const workKey = row.key.startsWith("t:") ? null : row.key;
        if (
          isbns.some((isbn) => have.isbns.has(isbn)) ||
          (workKey !== null && (have.workKeys.has(workKey) || have.dismissedWorks.has(workKey))) ||
          have.titleKeys.has(row.title_key) ||
          have.dismissedTitles.has(row.title_key)
        ) {
          continue;
        }
        const listed = bySource.get(row.source) ?? [];
        listed.push(
          recommendationSchema.parse({
            key: row.key,
            title: row.title,
            authors: strings(row.authors),
            year: row.year,
            language: row.language,
            coverUrl: row.cover_url,
            isbn13: isbns[0] ?? null,
            reasons: strings(row.reasons),
            closeTo: parseCloseTo(row.close_to),
            source: row.source,
            openLibraryUrl: workKey === null ? null : `https://openlibrary.org/works/${workKey}`,
          }),
        );
        bySource.set(row.source, listed);
      }
      return [...bySource.values()].flatMap((listed) => capFrench(listed, FRENCH_MAX).slice(0, limit));
    },
    append(picks) {
      const at = now().toISOString();
      db.transaction(() => {
        for (const pick of picks) insert.run(toRow(pick, at));
      })();
    },
    replaceSource(source, picks) {
      const at = now().toISOString();
      db.transaction(() => {
        removeSource.run(source);
        for (const pick of picks) insert.run(toRow(pick, at));
      })();
    },
    dismiss(key) {
      const row = byKey.get(key);
      if (!row) return false;
      const at = now().toISOString();
      db.transaction(() => {
        dismiss.run(row.title_key, "title", at);
        if (!key.startsWith("t:")) dismiss.run(key, "work", at);
        remove.run(key);
      })();
      return true;
    },
    coverUrl: (key) => coverOf.get(key)?.coverUrl ?? null,
  };
}
