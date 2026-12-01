import type { Worker as TesseractWorker } from "tesseract.js";
import { ocrFiles, type OcrFile, type OcrFiles } from "./files";

export type OcrStage =
  | { stage: "download"; loaded: number; total: number }
  | { stage: "start"; downloading: number }
  | { stage: "read"; progress: number };

export class OcrLoadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "OcrLoadError";
  }
}

async function isCached(url: string): Promise<boolean> {
  try {
    return (await caches.match(url)) !== undefined;
  } catch {
    return false;
  }
}

async function missing(files: OcrFiles): Promise<OcrFile[]> {
  const all = [files.worker, files.core, files.coreWasm, files.lang];
  const cached = await Promise.all(all.map((file) => isCached(file.url)));
  return all.filter((_, i) => !cached[i]);
}

export async function downloadSize(): Promise<number> {
  return (await missing(await ocrFiles())).reduce((sum, file) => sum + file.bytes, 0);
}

async function download(files: OcrFile[], onProgress: (stage: OcrStage) => void): Promise<void> {
  const total = files.reduce((sum, file) => sum + file.bytes, 0);
  let loaded = 0;
  const report = () => onProgress({ stage: "download", loaded: Math.min(loaded, total), total });
  report();
  await Promise.all(
    files.map(async (file) => {
      let response: Response;
      try {
        response = await fetch(file.url);
      } catch (error) {
        throw new OcrLoadError("The text reader couldn't be downloaded.", { cause: error });
      }
      if (!response.ok || response.body === null)
        throw new OcrLoadError(`The text reader couldn't be downloaded (${response.status}).`);
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        loaded += value.byteLength;
        report();
      }
    }),
  );
}

const PARAMETERS = {
  thresholding_method: "2",
};

export interface OcrReader {
  read(image: HTMLCanvasElement, onProgress: (stage: OcrStage) => void): Promise<string>;
  dispose(): void;
}

export function createOcrReader(): OcrReader {
  let worker: Promise<TesseractWorker> | null = null;
  let listener: ((stage: OcrStage) => void) | null = null;

  const start = async (): Promise<TesseractWorker> => {
    const files = await ocrFiles();
    const absent = await missing(files);
    const bytes = absent.reduce((sum, file) => sum + file.bytes, 0);
    const controlled = typeof navigator.serviceWorker !== "undefined" && navigator.serviceWorker.controller !== null;
    if (absent.length > 0 && controlled) await download(absent, (stage) => listener?.(stage));
    listener?.({ stage: "start", downloading: controlled ? 0 : bytes });

    const tesseract = await import("tesseract.js");
    const { createWorker } = tesseract.default ?? tesseract;
    let fail: (error: Error) => void = () => {};
    const failed = new Promise<never>((_, reject) => (fail = reject));
    failed.catch(() => {});
    const created = createWorker("ron", 1, {
      workerPath: files.worker.url,
      corePath: files.core.url,
      langPath: files.langPath,
      workerBlobURL: false,
      cacheMethod: "none",
      gzip: true,
      logger: (message) => {
        if (message.status === "recognizing text") listener?.({ stage: "read", progress: message.progress });
      },
      errorHandler: (error: unknown) => fail(new OcrLoadError(`The text reader failed: ${String(error)}`)),
    }).catch((error: unknown) => {
      throw new OcrLoadError("The text reader couldn't start.", { cause: error });
    });
    const ready = await Promise.race([created, failed]);
    await ready.setParameters(PARAMETERS);
    return ready;
  };

  return {
    async read(image, onProgress) {
      listener = onProgress;
      worker ??= start().catch((error: unknown) => {
        worker = null;
        throw error;
      });
      const ready = await worker;
      onProgress({ stage: "read", progress: 0 });
      const { data } = await ready.recognize(image);
      return data.text;
    },
    dispose() {
      listener = null;
      const current = worker;
      worker = null;
      void current?.then((ready) => ready.terminate()).catch(() => {});
    },
  };
}
