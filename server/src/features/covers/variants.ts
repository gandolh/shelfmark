import { join } from "node:path";
import type { CoverMime } from "@shelfmark/shared";
import { openImageVariants, type ImageVariants } from "../../domain/image-variants/index.js";
import type { CoverStore } from "./store.js";

export type CoverCache = ImageVariants;

const COVER_CACHE_FILE_NAME = "cover-cache.db";
export const COVER_WIDTHS = [160, 320, 640] as const;
const COVER_QUALITY = 78;
const MB = 1024 * 1024;
export const COVER_CACHE_CAP_BYTES = 400 * MB;
export const COVER_CACHE_TRIM_TO_BYTES = 360 * MB;
const BOOK_SCOPE = "book";

export function coverCachePath(dataDir: string): string {
  return join(dataDir, COVER_CACHE_FILE_NAME);
}

export function openCoverCache(path: string, now?: () => Date): CoverCache {
  return openImageVariants({
    path,
    widths: COVER_WIDTHS,
    quality: COVER_QUALITY,
    capBytes: COVER_CACHE_CAP_BYTES,
    trimToBytes: COVER_CACHE_TRIM_TO_BYTES,
    maxEncodes: 2,
    threads: 1,
    ...(now === undefined ? {} : { now }),
  });
}

export function coverCacheControl(version: string | undefined): string {
  return version === undefined ? "private, max-age=86400" : "private, max-age=31536000, immutable";
}

export interface CoverImage {
  mime: CoverMime;
  bytes: Buffer;
}

export interface BookCovers {
  image(bookId: number, width: number | undefined): Promise<CoverImage | undefined>;
  forget(bookId: number): void;
  sweep(): number;
}

export interface BookCoversDeps {
  covers: CoverStore;
  cache: CoverCache;
  warn: (error: unknown, bookId: number) => void;
}

export function createBookCovers({ covers, cache, warn }: BookCoversDeps): BookCovers {
  const original = (bookId: number): CoverImage | undefined => {
    const cover = covers.get(bookId);
    return cover && { mime: cover.mime, bytes: cover.bytes };
  };

  async function variant(bookId: number, width: number): Promise<CoverImage | undefined> {
    const version = covers.version(bookId);
    if (version === undefined) {
      cache.remove(BOOK_SCOPE, String(bookId));
      return undefined;
    }
    const ref = { scope: BOOK_SCOPE, key: String(bookId), version };
    const stored = cache.get(ref, width);
    if (stored) return { mime: "image/webp", bytes: stored };
    try {
      const made = await cache.make(ref, [width], () => {
        const cover = covers.get(bookId);
        if (!cover) throw new Error("The cover was removed while its variant was being made.");
        return cover.bytes;
      });
      const bytes = made.get(width);
      if (bytes) return { mime: "image/webp", bytes };
    } catch (error) {
      warn(error, bookId);
    }
    return original(bookId);
  }

  return {
    image: (bookId, width) => (width === undefined ? Promise.resolve(original(bookId)) : variant(bookId, width)),
    forget(bookId) {
      cache.remove(BOOK_SCOPE, String(bookId));
    },
    sweep() {
      const versions = new Map<string, string>();
      for (const [bookId, version] of covers.versions()) versions.set(String(bookId), version);
      return cache.retain(BOOK_SCOPE, versions);
    },
  };
}
