import { FRENCH_MAX, type ImportJob, type RecommendationImport } from "@shelfmark/shared";
import type { Catalog, CatalogWork } from "./openlibrary.js";
import { matchPick } from "./openlibrary.js";
import { mergeEditions, withoutKnown } from "./dedup.js";
import { titleKey } from "./keys.js";
import { allowedLanguage, capFrench } from "./languages.js";
import type { RecommendationStore, StoredRecommendation } from "./store.js";

export interface ImportJobRunner {
  start(picks: RecommendationImport): void;
  state(): ImportJob;
  settled(): Promise<void>;
}

const IDLE: ImportJob = { state: "idle", total: 0, checked: 0, notFound: [], unchecked: [], dropped: 0, added: 0 };

export class ImportBusy extends Error {
  constructor() {
    super("An import is still being checked.");
  }
}

async function resolve(catalog: Catalog, pick: RecommendationImport[number]): Promise<CatalogWork | null> {
  if (pick.isbn13) {
    const [first] = await catalog.byIsbn(pick.isbn13);
    if (first) return first;
  }
  return matchPick(pick, await catalog.byTitle(pick.title, pick.authors[0]));
}

export function createImportJob(catalog: Catalog, store: RecommendationStore): ImportJobRunner {
  let current: ImportJob = IDLE;
  let running: Promise<void> = Promise.resolve();

  async function run(picks: RecommendationImport): Promise<void> {
    const found: StoredRecommendation[] = [];
    let offLanguage = 0;
    for (const pick of picks) {
      let work: CatalogWork | null;
      try {
        work = await resolve(catalog, pick);
      } catch {
        current = {
          ...current,
          checked: current.checked + 1,
          unchecked: [...current.unchecked, { title: pick.title, authors: pick.authors }],
        };
        continue;
      }
      if (work === null) {
        current = {
          ...current,
          checked: current.checked + 1,
          notFound: [...current.notFound, { title: pick.title, authors: pick.authors }],
        };
        continue;
      }
      if (!allowedLanguage(work)) {
        offLanguage += 1;
        current = { ...current, checked: current.checked + 1 };
        continue;
      }
      found.push({
        key: work.workKey,
        workKey: work.workKey,
        title: work.title,
        authors: work.authors,
        year: work.year,
        language: work.language,
        coverUrl: work.coverUrl,
        isbns: work.isbns,
        reasons: [pick.reason],
        source: "claude",
        score: 0,
      });
      current = { ...current, checked: current.checked + 1 };
    }
    const { kept, dropped } = withoutKnown(mergeEditions(found), store.known());
    const picked = capFrench(kept, FRENCH_MAX);
    const listed = new Set(store.list(Number.MAX_SAFE_INTEGER).map((r) => r.key));
    const fresh = picked.filter(
      (pick) => !listed.has(pick.key) && !listed.has(`t:${titleKey(pick.title, pick.authors)}`),
    );
    store.append(picked);
    const shown = new Set(store.list(Number.MAX_SAFE_INTEGER).map((r) => r.key));
    const added = fresh.filter((pick) => shown.has(pick.key)).length;
    current = { ...current, state: "done", dropped: offLanguage + dropped + (kept.length - added), added };
  }

  return {
    start(picks) {
      if (current.state === "running") throw new ImportBusy();
      current = { ...IDLE, state: "running", total: picks.length };
      running = run(picks).catch(() => {
        current = { ...current, state: "done" };
      });
    },
    state: () => current,
    settled: () => running,
  };
}
