import sharp from "sharp";

export interface EncodeSettings {
  quality: number;
  maxInputPixels: number;
}

export function configureSharp(threads: number): void {
  sharp.cache(false);
  sharp.concurrency(threads);
}

export function toWebp(input: Buffer, width: number, { quality, maxInputPixels }: EncodeSettings): Promise<Buffer> {
  return sharp(input, { limitInputPixels: maxInputPixels, failOn: "error" })
    .autoOrient()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
}

export type Limiter = <T>(task: () => Promise<T>) => Promise<T>;

export function createLimiter(max: number): Limiter {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async (task) => {
    if (active < max) active += 1;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active -= 1;
    }
  };
}
