import { titleKey } from "./keys.js";

export interface Known {
  isbns: ReadonlySet<string>;
  workKeys: ReadonlySet<string>;
  titleKeys: ReadonlySet<string>;
  dismissedWorks: ReadonlySet<string>;
  dismissedTitles: ReadonlySet<string>;
}

export interface Candidate {
  workKey: string | null;
  title: string;
  authors: readonly string[];
  isbns: readonly string[];
}

export type DropReason = "isbn" | "work" | "title" | "dismissed";

export function dropReason(candidate: Candidate, known: Known): DropReason | null {
  const key = titleKey(candidate.title, candidate.authors);
  if ((candidate.workKey !== null && known.dismissedWorks.has(candidate.workKey)) || known.dismissedTitles.has(key)) {
    return "dismissed";
  }
  if (candidate.isbns.some((isbn) => known.isbns.has(isbn))) return "isbn";
  if (candidate.workKey !== null && known.workKeys.has(candidate.workKey)) return "work";
  if (known.titleKeys.has(key)) return "title";
  return null;
}

export function withoutKnown<T extends Candidate>(
  candidates: readonly T[],
  known: Known,
): { kept: T[]; dropped: number } {
  const kept = candidates.filter((candidate) => dropReason(candidate, known) === null);
  return { kept, dropped: candidates.length - kept.length };
}

export function mergeEditions<T extends Candidate>(candidates: readonly T[]): T[] {
  const merged = new Map<string, T>();
  for (const candidate of candidates) {
    const id = candidate.workKey ?? `t:${titleKey(candidate.title, candidate.authors)}`;
    const have = merged.get(id);
    if (have) merged.set(id, { ...have, isbns: [...new Set([...have.isbns, ...candidate.isbns])] });
    else merged.set(id, candidate);
  }
  return [...merged.values()];
}
