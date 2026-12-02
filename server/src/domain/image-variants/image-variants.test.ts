import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { createLimiter } from "./encode.js";
import { openImageVariants, type ImageVariants, type ImageVariantsOptions, type VariantRef } from "./index.js";

const WIDTHS = [160, 320, 640];
const MB = 1024 * 1024;
const HOUR = 60 * 60 * 1000;

const opened: ImageVariants[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const cache of opened.splice(0)) cache.close();
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

let clock = new Date("2026-12-01T08:00:00.000Z");
const advance = (ms: number) => {
  clock = new Date(clock.getTime() + ms);
};

function open(overrides: Partial<ImageVariantsOptions> = {}): ImageVariants {
  const cache = openImageVariants({
    path: ":memory:",
    widths: WIDTHS,
    quality: 78,
    capBytes: 400 * MB,
    trimToBytes: 360 * MB,
    now: () => clock,
    ...overrides,
  });
  opened.push(cache);
  return cache;
}

async function tempFile(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "shelfmark-variants-test-"));
  dirs.push(dir);
  return join(dir, "cache.db");
}

function jpeg(width: number, height: number, noisy = false): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 120, g: 90, b: 60 },
      ...(noisy ? { noise: { type: "gaussian" as const, mean: 128, sigma: 60 } } : {}),
    },
  })
    .jpeg({ quality: 90 })
    .toBuffer();
}

const ref = (key: string, version = "v1", scope = "book"): VariantRef => ({ scope, key, version });

describe("openImageVariants", () => {
  it("makes each width as WebP, never wider than the source", async () => {
    const cache = open();
    const source = await jpeg(900, 1350);
    for (const width of WIDTHS) {
      const made = await cache.make(ref("1"), [width], () => source);
      const meta = await sharp(made.get(width)).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(width);
      expect(meta.height).toBe(width * 1.5);
    }
    const small = await cache.make(ref("2"), [320], async () => jpeg(120, 180));
    expect((await sharp(small.get(320)).metadata()).width).toBe(120);
  });

  it("gives a stored variant back until the source version changes, then rebuilds it", async () => {
    const cache = open();
    const first = (await cache.make(ref("1", "a"), [160], () => jpeg(400, 600))).get(160);
    expect(cache.get(ref("1", "a"), 160)).toEqual(first);
    expect(cache.get(ref("1", "b"), 160)).toBeUndefined();

    const second = (await cache.make(ref("1", "b"), [160], () => jpeg(400, 600, true))).get(160);
    expect(second).not.toEqual(first);
    expect(cache.get(ref("1", "b"), 160)).toEqual(second);
    expect(cache.get(ref("1", "a"), 160)).toBeUndefined();
    expect(cache.count("book")).toBe(1);
  });

  it("loads the source once for the same variant asked twice at once", async () => {
    const cache = open();
    const source = await jpeg(400, 600);
    let loads = 0;
    const load = () => {
      loads += 1;
      return source;
    };
    const [a, b] = await Promise.all([cache.make(ref("1"), [160, 320], load), cache.make(ref("1"), [160, 320], load)]);
    expect(loads).toBe(1);
    expect(a).toBe(b);
    expect(cache.count()).toBe(2);
  });

  it("refuses a width it was not set up for", async () => {
    const cache = open();
    expect(() => cache.get(ref("1"), 200)).toThrow(RangeError);
    await expect(cache.make(ref("1"), [200], () => jpeg(400, 600))).rejects.toThrow(RangeError);
  });

  it("rejects a source that is not an image and stores nothing", async () => {
    const cache = open();
    const corrupt = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 0x2a)]);
    await expect(cache.make(ref("1"), [160], () => corrupt)).rejects.toThrow();
    expect(cache.count()).toBe(0);
  });

  it("removes one key, keeps only the listed versions, and expires old rows by scope", async () => {
    const cache = open();
    const source = await jpeg(300, 450);
    for (const key of ["1", "2", "3"]) await cache.make(ref(key), [160], () => source);
    advance(HOUR);
    await cache.make(ref("OL1W", "https://example.test/1.jpg", "recommendation"), [160, 320], () => source);

    expect(cache.remove("book", "1")).toBe(1);
    expect(cache.retain("book", new Map([["2", "v1"]]))).toBe(1);
    expect(cache.get(ref("2"), 160)).toBeDefined();
    expect(cache.get(ref("3"), 160)).toBeUndefined();
    expect(cache.count("recommendation")).toBe(2);

    expect(cache.expire("recommendation", new Date(clock.getTime() - 1))).toBe(0);
    expect(cache.expire("recommendation", new Date(clock.getTime() + 1))).toBe(2);
    expect(cache.count()).toBe(1);
  });
});

describe("the size cap", () => {
  it("drops the least recently used variant first, touching a row at most once a day, and keeps the file under the cap", async () => {
    const path = await tempFile();
    const capBytes = 1_500_000;
    const cache = open({ path, capBytes, trimToBytes: capBytes - 1 });
    const source = await jpeg(700, 1050, true);

    await cache.make(ref("a"), [640], () => source);
    advance(1);
    await cache.make(ref("b"), [640], () => source);
    advance(1);
    await cache.make(ref("c"), [640], () => source);
    advance(12 * HOUR);
    expect(cache.get(ref("a"), 640)).toBeDefined();
    advance(13 * HOUR);
    expect(cache.get(ref("b"), 640)).toBeDefined();

    let made = 3;
    while (cache.count() === made && made < 40) {
      advance(1);
      await cache.make(ref(`n${made}`), [640], () => source);
      made += 1;
      expect(cache.usedBytes()).toBeLessThanOrEqual(capBytes);
    }

    expect(cache.count()).toBe(made - 1);
    expect(cache.get(ref("a"), 640)).toBeUndefined();
    expect(cache.get(ref("c"), 640)).toBeDefined();
    expect(cache.get(ref("b"), 640)).toBeDefined();

    cache.close();
    expect((await stat(path)).size).toBeLessThanOrEqual(capBytes);
    const db = new Database(path, { readonly: true });
    try {
      expect(db.pragma("auto_vacuum", { simple: true })).toBe(2);
    } finally {
      db.close();
    }
  });

  it("trims a file that is over the cap when it opens", async () => {
    const path = await tempFile();
    const roomy = open({ path });
    const source = await jpeg(700, 1050, true);
    for (const key of ["a", "b", "c", "d", "e", "f"]) {
      advance(1);
      await roomy.make(ref(key), [640], () => source);
    }
    const before = roomy.usedBytes();
    roomy.close();

    const capBytes = Math.floor(before / 2);
    const tight = open({ path, capBytes, trimToBytes: Math.floor(capBytes * 0.9) });
    expect(tight.usedBytes()).toBeLessThanOrEqual(capBytes);
    expect(tight.get(ref("f"), 640)).toBeDefined();
    expect(tight.get(ref("a"), 640)).toBeUndefined();
  });
});

describe("createLimiter", () => {
  it("runs at most the given number of tasks at once, and all of them", async () => {
    const limit = createLimiter(2);
    let active = 0;
    let most = 0;
    const task = async (n: number) => {
      active += 1;
      most = Math.max(most, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return n;
    };
    const results = await Promise.all([1, 2, 3, 4, 5].map((n) => limit(() => task(n))));
    expect(results).toEqual([1, 2, 3, 4, 5]);
    expect(most).toBe(2);
  });

  it("frees the slot when a task fails", async () => {
    const limit = createLimiter(1);
    await expect(limit(() => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(limit(() => Promise.resolve("next"))).resolves.toBe("next");
  });
});
