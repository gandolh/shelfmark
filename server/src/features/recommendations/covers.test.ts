import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fakeFetch, image, type FakeFetch } from "../../testing/fakeFetch.js";
import { openCoverCache, type CoverCache } from "../covers/index.js";
import {
  createRecommendationCovers,
  fromCoversHost,
  RECOMMENDATION_COVER_TTL_MS,
  RETRY_AFTER_MS,
  WARM_GAP_MS,
  type RecommendationCovers,
} from "./covers.js";
import { recommendationCoverQuerySchema } from "./schemas.js";

const OL = (id: number) => `https://covers.openlibrary.org/b/id/${id}-M.jpg`;
const GOOGLE = "https://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=1";

let cache: CoverCache;
let clock: Date;
let fetch: FakeFetch;
let covers: RecommendationCovers;
let sleeps: number[];
let jpeg: Buffer;

beforeEach(async () => {
  clock = new Date("2026-12-01T08:00:00.000Z");
  cache = openCoverCache(":memory:", () => clock);
  jpeg = await sharp({ create: { width: 360, height: 540, channels: 3, background: { r: 30, g: 60, b: 90 } } })
    .jpeg()
    .toBuffer();
  fetch = fakeFetch((url) => (url.hostname === "covers.openlibrary.org" ? image(jpeg) : undefined));
  sleeps = [];
  covers = createRecommendationCovers({
    cache,
    fetch,
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
});

afterEach(() => {
  cache.close();
});

describe("the recommendation cover query", () => {
  it("takes w as 160 or 320 only", () => {
    expect(recommendationCoverQuerySchema.safeParse({ w: "160" }).success).toBe(true);
    expect(recommendationCoverQuerySchema.safeParse({ w: "320" }).success).toBe(true);
    for (const query of [{}, { w: "640" }, { w: "abc" }]) {
      expect(recommendationCoverQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});

describe("createRecommendationCovers", () => {
  it("fetches a cover once and answers both widths from the cache after that", async () => {
    const small = await covers.image("OL1W", OL(1), 160);
    expect((await sharp(small ?? undefined).metadata()).width).toBe(160);
    expect(fetch.calls).toHaveLength(1);
    expect(fetch.calls[0]?.headers.get("user-agent")).toContain("johndoe@example.com");

    expect(await covers.image("OL1W", OL(1), 160)).toEqual(small);
    const large = await covers.image("OL1W", OL(1), 320);
    expect((await sharp(large ?? undefined).metadata()).width).toBe(320);
    expect(fetch.calls).toHaveLength(1);
  });

  it("shares one fetch between the page and the warm-up", async () => {
    const controller = new AbortController();
    await Promise.all([
      covers.image("OL1W", OL(1), 160),
      covers.warm([{ key: "OL1W", coverUrl: OL(1) }], controller.signal),
    ]);
    expect(fetch.calls).toHaveLength(1);
  });

  it("asks nothing of a host other than Open Library's covers host", async () => {
    expect(fromCoversHost(OL(1))).toBe(true);
    expect(fromCoversHost(GOOGLE)).toBe(false);
    expect(fromCoversHost("not a url")).toBe(false);
    expect(await covers.image("OL2W", GOOGLE, 160)).toBeNull();
    expect(await covers.warm([{ key: "OL2W", coverUrl: GOOGLE }], new AbortController().signal)).toBe(0);
    expect(fetch.calls).toHaveLength(0);
  });

  it("answers nothing when the fetch fails, and asks again only an hour later", async () => {
    const failing = fakeFetch(() => new Response(null, { status: 404 }));
    const offline = createRecommendationCovers({ cache, fetch: failing, now: () => clock });
    expect(await offline.image("OL3W", OL(3), 160)).toBeNull();
    expect(await offline.image("OL3W", OL(3), 320)).toBeNull();
    expect(await offline.warm([{ key: "OL3W", coverUrl: OL(3) }], new AbortController().signal)).toBe(0);
    expect(failing.calls).toHaveLength(1);

    clock = new Date(clock.getTime() + RETRY_AFTER_MS);
    expect(await offline.image("OL3W", OL(3), 160)).toBeNull();
    expect(failing.calls).toHaveLength(2);
    expect(cache.count("recommendation")).toBe(0);
  });

  it("forgets a dismissed cover and keeps only the listed ones", async () => {
    for (const id of [1, 2, 3]) await covers.image(`OL${id}W`, OL(id), 160);
    expect(cache.count("recommendation")).toBe(6);

    covers.forget("OL1W");
    expect(cache.count("recommendation")).toBe(4);

    covers.keepOnly([
      { key: "OL2W", coverUrl: OL(2) },
      { key: "OL3W", coverUrl: OL(33) },
      { key: "OL4W", coverUrl: null },
    ]);
    expect(cache.count("recommendation")).toBe(2);
    expect(await covers.image("OL2W", OL(2), 320)).not.toBeNull();
    expect(fetch.calls).toHaveLength(3);
  });

  it("expires covers fetched more than 60 days ago", async () => {
    await covers.image("OL1W", OL(1), 160);
    clock = new Date(clock.getTime() + RECOMMENDATION_COVER_TTL_MS - 1);
    expect(covers.expire()).toBe(0);
    clock = new Date(clock.getTime() + 2);
    expect(covers.expire()).toBe(2);
  });

  it("warms the uncached covers one at a time with a gap, skipping the cached and the coverless", async () => {
    await covers.image("OL1W", OL(1), 160);
    const listed = [
      { key: "OL1W", coverUrl: OL(1) },
      { key: "OL2W", coverUrl: null },
      { key: "OL3W", coverUrl: OL(3) },
      { key: "OL4W", coverUrl: OL(4) },
    ];
    expect(await covers.warm(listed, new AbortController().signal)).toBe(2);
    expect(fetch.calls.map((call) => call.url.pathname)).toEqual(["/b/id/1-M.jpg", "/b/id/3-M.jpg", "/b/id/4-M.jpg"]);
    expect(sleeps).toEqual([WARM_GAP_MS]);
    expect(WARM_GAP_MS).toBe(300);
  });

  it("ignores a failed warm and stops when aborted", async () => {
    const flaky = fakeFetch((url) => (url.pathname === "/b/id/5-M.jpg" ? undefined : image(jpeg)));
    const controller = new AbortController();
    const warming = createRecommendationCovers({
      cache,
      fetch: flaky,
      sleep: async () => {
        if (flaky.calls.length === 2) controller.abort();
      },
    });
    const listed = [5, 6, 7, 8].map((id) => ({ key: `OL${id}W`, coverUrl: OL(id) }));
    expect(await warming.warm(listed, controller.signal)).toBe(2);
    expect(flaky.calls).toHaveLength(2);
    expect(cache.count("recommendation")).toBe(2);
  });
});
