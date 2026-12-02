import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "../../db/open.js";
import { imageBytes } from "../../testing/fakeFetch.js";
import { createBookStore, type BookStore } from "../books/index.js";
import { coverQuerySchema } from "./schemas.js";
import { createCoverStore, type CoverStore } from "./store.js";
import {
  COVER_CACHE_CAP_BYTES,
  COVER_CACHE_TRIM_TO_BYTES,
  COVER_WIDTHS,
  coverCacheControl,
  coverCachePath,
  createBookCovers,
  openCoverCache,
  type BookCovers,
  type CoverCache,
} from "./variants.js";

let db: Db;
let books: BookStore;
let covers: CoverStore;
let cache: CoverCache;
let images: BookCovers;
let warnings: number[];
let clock: Date;

beforeEach(() => {
  db = openDb(":memory:");
  books = createBookStore(db);
  clock = new Date("2026-12-01T08:00:00.000Z");
  covers = createCoverStore(db, () => clock);
  cache = openCoverCache(":memory:");
  warnings = [];
  images = createBookCovers({ covers, cache, warn: (_error, bookId) => warnings.push(bookId) });
});

afterEach(() => {
  cache.close();
  db.close();
});

function jpeg(width: number, height: number, r = 120): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r, g: 90, b: 60 } } })
    .jpeg({ quality: 85 })
    .toBuffer();
}

async function bookWithCover(bytes: Buffer, mime: "image/jpeg" | "image/png" = "image/jpeg"): Promise<number> {
  const book = books.create({ title: "Solenoid" });
  covers.put(book.id, { mime, bytes, source: "upload" });
  return book.id;
}

describe("the cover settings", () => {
  it("are the three widths, the separate cache file and the 400 MB cap trimmed to 360 MB", () => {
    expect(COVER_WIDTHS).toEqual([160, 320, 640]);
    expect(coverCachePath("/data")).toBe("/data/cover-cache.db");
    expect(COVER_CACHE_CAP_BYTES).toBe(400 * 1024 * 1024);
    expect(COVER_CACHE_TRIM_TO_BYTES).toBe(360 * 1024 * 1024);
  });

  it("caches a versioned URL for a year and an unversioned one for a day", () => {
    expect(coverCacheControl("2026-12-01T08:00:00.000Z")).toBe("private, max-age=31536000, immutable");
    expect(coverCacheControl(undefined)).toBe("private, max-age=86400");
  });

  it("takes w as 160, 320 or 640 and nothing else", () => {
    expect(coverQuerySchema.parse({})).toEqual({});
    expect(coverQuerySchema.parse({ w: "160", v: "x" })).toEqual({ w: "160", v: "x" });
    for (const w of COVER_WIDTHS) expect(coverQuerySchema.safeParse({ w: String(w) }).success).toBe(true);
    for (const w of ["200", "", "abc", "1600", ["160", "320"]]) {
      expect(coverQuerySchema.safeParse({ w }).success).toBe(false);
    }
  });
});

describe("createBookCovers", () => {
  it("answers each width as WebP of that width, and the original without one", async () => {
    const source = await jpeg(900, 1350);
    const id = await bookWithCover(source);
    for (const width of COVER_WIDTHS) {
      const image = await images.image(id, width);
      expect(image?.mime).toBe("image/webp");
      const meta = await sharp(image?.bytes).metadata();
      expect([meta.format, meta.width]).toEqual(["webp", width]);
    }
    expect(await images.image(id, undefined)).toEqual({ mime: "image/jpeg", bytes: source });
    expect(cache.count("book")).toBe(3);
  });

  it("answers nothing for a book without a cover or no book at all", async () => {
    const book = books.create({ title: "Bare" });
    expect(await images.image(book.id, 160)).toBeUndefined();
    expect(await images.image(book.id, undefined)).toBeUndefined();
    expect(await images.image(9999, 160)).toBeUndefined();
  });

  it("serves the stored variant again, and rebuilds it once the cover changes", async () => {
    const id = await bookWithCover(await jpeg(600, 900, 40));
    const first = await images.image(id, 160);
    expect(await images.image(id, 160)).toEqual(first);

    clock = new Date("2026-12-02T08:00:00.000Z");
    covers.put(id, { mime: "image/jpeg", bytes: await jpeg(600, 900, 220), source: "upload" });
    const second = await images.image(id, 160);
    expect(second?.mime).toBe("image/webp");
    expect(second?.bytes).not.toEqual(first?.bytes);
    expect(cache.count("book")).toBe(1);
  });

  it("deletes a book's variants when its cover goes, and sweeps those of deleted books", async () => {
    const kept = await bookWithCover(await jpeg(600, 900));
    const removed = await bookWithCover(await jpeg(600, 900));
    const deleted = await bookWithCover(await jpeg(600, 900));
    for (const id of [kept, removed, deleted]) await images.image(id, 160);
    expect(cache.count("book")).toBe(3);

    images.forget(removed);
    covers.remove(removed);
    expect(cache.count("book")).toBe(2);

    books.remove(deleted);
    expect(images.sweep()).toBe(1);
    expect(cache.count("book")).toBe(1);
    expect(await images.image(kept, 160)).toBeDefined();
  });

  it("drops a leftover variant when it is asked for after the cover is gone", async () => {
    const id = await bookWithCover(await jpeg(600, 900));
    await images.image(id, 320);
    covers.remove(id);
    expect(await images.image(id, 320)).toBeUndefined();
    expect(cache.count("book")).toBe(0);
  });

  it("answers the original when the original cannot be resized", async () => {
    const corrupt = imageBytes("image/jpeg", 3000);
    const id = await bookWithCover(corrupt);
    expect(await images.image(id, 160)).toEqual({ mime: "image/jpeg", bytes: corrupt });
    expect(warnings).toEqual([id]);
    expect(cache.count("book")).toBe(0);
  });
});
