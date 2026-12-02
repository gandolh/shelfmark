import { configureSharp, createLimiter, toWebp } from "./encode.js";
import { openVariantStore, type VariantRef } from "./store.js";

export type { VariantRef } from "./store.js";

export interface ImageVariantsOptions {
  path: string;
  widths: readonly number[];
  quality: number;
  capBytes: number;
  trimToBytes: number;
  maxEncodes?: number;
  maxInputPixels?: number;
  threads?: number;
  now?: () => Date;
}

export interface ImageVariants {
  readonly widths: readonly number[];
  get(ref: VariantRef, width: number): Buffer | undefined;
  make(
    ref: VariantRef,
    widths: readonly number[],
    load: () => Buffer | Promise<Buffer>,
  ): Promise<ReadonlyMap<number, Buffer>>;
  remove(scope: string, key: string): number;
  retain(scope: string, versions: ReadonlyMap<string, string>): number;
  expire(scope: string, madeBefore: Date): number;
  trim(): number;
  usedBytes(): number;
  count(scope?: string): number;
  close(): void;
}

const DEFAULT_MAX_INPUT_PIXELS = 40_000_000;

export function openImageVariants(options: ImageVariantsOptions): ImageVariants {
  const {
    path,
    widths,
    quality,
    capBytes,
    trimToBytes,
    maxEncodes = 2,
    maxInputPixels = DEFAULT_MAX_INPUT_PIXELS,
    threads = 1,
    now = () => new Date(),
  } = options;
  if (widths.length === 0 || widths.some((width) => !Number.isInteger(width) || width <= 0)) {
    throw new RangeError("widths must be positive integers");
  }
  if (!(trimToBytes > 0 && trimToBytes <= capBytes)) throw new RangeError("trimToBytes must be in (0, capBytes]");

  configureSharp(threads);
  const store = openVariantStore(path);
  const limit = createLimiter(maxEncodes);
  const inFlight = new Map<string, Promise<ReadonlyMap<number, Buffer>>>();
  const trim = () => store.trim(capBytes, trimToBytes);
  trim();

  function unknownWidth(asked: readonly number[]): RangeError | undefined {
    const width = asked.find((value) => !widths.includes(value));
    return width === undefined ? undefined : new RangeError(`${width} is not one of the widths: ${widths.join(", ")}`);
  }

  async function build(ref: VariantRef, asked: readonly number[], load: () => Buffer | Promise<Buffer>) {
    const source = await load();
    const made = new Map<number, Buffer>();
    for (const width of asked) {
      made.set(width, await limit(() => toWebp(source, width, { quality, maxInputPixels })));
    }
    store.put(ref, made, now().getTime());
    trim();
    return made;
  }

  return {
    widths,
    get(ref, width) {
      const unknown = unknownWidth([width]);
      if (unknown) throw unknown;
      return store.get(ref, width, now().getTime());
    },
    make(ref, asked, load) {
      const unknown = unknownWidth(asked);
      if (unknown) return Promise.reject(unknown);
      const id = JSON.stringify([ref.scope, ref.key, ref.version, asked]);
      const pending = inFlight.get(id);
      if (pending) return pending;
      const job = build(ref, asked, load);
      inFlight.set(id, job);
      const settle = () => {
        inFlight.delete(id);
      };
      void job.then(settle, settle);
      return job;
    },
    remove: (scope, key) => store.remove(scope, key),
    retain: (scope, versions) => store.retain(scope, versions),
    expire: (scope, madeBefore) => store.expire(scope, madeBefore.getTime()),
    trim,
    usedBytes: () => store.usedBytes(),
    count: (scope) => store.count(scope),
    close: () => store.close(),
  };
}
