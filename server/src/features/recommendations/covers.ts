import { setTimeout as delay } from "node:timers/promises";
import type { Recommendation } from "@shelfmark/shared";
import { downloadCover, type CoverCache } from "../covers/index.js";
import { COVERS_ORIGIN } from "../lookup/index.js";

const RECOMMENDATION_COVER_WIDTHS = [160, 320] as const;
export const RECOMMENDATION_COVER_TTL_MS = 60 * 24 * 60 * 60 * 1000;
export const WARM_GAP_MS = 300;
export const RETRY_AFTER_MS = 60 * 60 * 1000;
const SCOPE = "recommendation";

type Listed = Pick<Recommendation, "key" | "coverUrl">;

export interface RecommendationCovers {
  image(key: string, coverUrl: string, width: number): Promise<Buffer | null>;
  forget(key: string): void;
  keepOnly(listed: readonly Listed[]): void;
  expire(): number;
  warm(listed: readonly Listed[], signal: AbortSignal): Promise<number>;
}

export interface RecommendationCoversDeps {
  cache: CoverCache;
  fetch: typeof globalThis.fetch;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  now?: () => Date;
}

export function fromCoversHost(url: string): boolean {
  return URL.canParse(url) && new URL(url).origin === COVERS_ORIGIN;
}

const pause = async (ms: number, signal: AbortSignal) => {
  await delay(ms, undefined, { signal });
};

export function createRecommendationCovers({
  cache,
  fetch,
  sleep = pause,
  now = () => new Date(),
}: RecommendationCoversDeps): RecommendationCovers {
  const ref = (key: string, coverUrl: string) => ({ scope: SCOPE, key, version: coverUrl });
  const failed = new Map<string, number>();
  const failedLately = (coverUrl: string) => {
    const at = failed.get(coverUrl);
    return at !== undefined && now().getTime() - at < RETRY_AFTER_MS;
  };
  const make = async (key: string, coverUrl: string) => {
    try {
      const made = await cache.make(
        ref(key, coverUrl),
        RECOMMENDATION_COVER_WIDTHS,
        async () => (await downloadCover(coverUrl, { fetch })).bytes,
      );
      failed.delete(coverUrl);
      return made;
    } catch (error) {
      failed.set(coverUrl, now().getTime());
      throw error;
    }
  };

  return {
    async image(key, coverUrl, width) {
      const stored = cache.get(ref(key, coverUrl), width);
      if (stored) return stored;
      if (!fromCoversHost(coverUrl) || failedLately(coverUrl)) return null;
      try {
        return (await make(key, coverUrl)).get(width) ?? null;
      } catch {
        return null;
      }
    },
    forget(key) {
      cache.remove(SCOPE, key);
    },
    keepOnly(listed) {
      const versions = new Map<string, string>();
      for (const { key, coverUrl } of listed) if (coverUrl !== null) versions.set(key, coverUrl);
      cache.retain(SCOPE, versions);
    },
    expire: () => cache.expire(SCOPE, new Date(now().getTime() - RECOMMENDATION_COVER_TTL_MS)),
    async warm(listed, signal) {
      let fetched = 0;
      for (const { key, coverUrl } of listed) {
        if (signal.aborted) break;
        if (coverUrl === null || !fromCoversHost(coverUrl) || failedLately(coverUrl)) continue;
        if (cache.get(ref(key, coverUrl), RECOMMENDATION_COVER_WIDTHS[0])) continue;
        if (fetched > 0) await sleep(WARM_GAP_MS, signal);
        if (signal.aborted) break;
        fetched += 1;
        await make(key, coverUrl).catch(() => undefined);
      }
      return fetched;
    },
  };
}
