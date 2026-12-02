import { FRENCH_MAX, type CloseTo } from "@shelfmark/shared";
import { surname } from "../keys.js";
import { isFrench } from "../languages.js";
import type { CatalogWork } from "../openlibrary.js";
import type { Seed } from "./profile.js";

export const PER_AUTHOR_MAX = 3;

export interface Ranked {
  work: CatalogWork;
  score: number;
  reason: string;
  closeTo: CloseTo;
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length && i < b.length; i++) sum += (a[i] ?? 0) * (b[i] ?? 0);
  return sum;
}

const factor = (weight: number) => 0.7 + 0.1 * weight;

export function reasonFor(seed: Seed): string {
  if (seed.rating !== null) return `Close to “${seed.title}”, rated ${seed.rating}.`;
  if (seed.collection === "wishlist") return `Close to “${seed.title}” on your wishlist.`;
  return `Close to “${seed.title}” in your library.`;
}

export function closeToOf(seed: Seed): CloseTo {
  return { bookId: seed.id, title: seed.title, rating: seed.rating, collection: seed.collection };
}

export function rank(
  candidates: readonly CatalogWork[],
  candidateVectors: readonly Float32Array[],
  seeds: readonly Seed[],
  seedVectors: readonly Float32Array[],
  limit: number,
): Ranked[] {
  const scored: Ranked[] = [];
  for (const [index, work] of candidates.entries()) {
    const vector = candidateVectors[index];
    if (!vector) continue;
    let bestSeed: Seed | null = null;
    let bestScore = -Infinity;
    for (const [at, seed] of seeds.entries()) {
      const seedVector = seedVectors[at];
      if (!seedVector) continue;
      const score = dot(vector, seedVector) * factor(seed.weight);
      if (score > bestScore) {
        bestSeed = seed;
        bestScore = score;
      }
    }
    if (bestSeed !== null) {
      scored.push({ work, score: bestScore, reason: reasonFor(bestSeed), closeTo: closeToOf(bestSeed) });
    }
  }

  const frenchLast = (entry: Ranked) => (isFrench(entry.work.language) ? 1 : 0);
  scored.sort((a, b) => frenchLast(a) - frenchLast(b) || b.score - a.score);
  const perAuthor = new Map<string, number>();
  const out: Ranked[] = [];
  let french = 0;
  for (const entry of scored) {
    const inFrench = isFrench(entry.work.language);
    if (inFrench && french === FRENCH_MAX) break;
    const by = surname(entry.work.authors[0] ?? "");
    const count = perAuthor.get(by) ?? 0;
    if (by !== "" && count === PER_AUTHOR_MAX) continue;
    perAuthor.set(by, count + 1);
    if (inFrench) french += 1;
    out.push(entry);
    if (out.length === limit) break;
  }
  return out;
}
