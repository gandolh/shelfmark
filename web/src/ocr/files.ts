import { relaxedSimd, simd } from "wasm-feature-detect";
import { appBase } from "../base";

interface OcrManifest {
  engine: string;
  lang: string;
  bytes: { worker: number; cores: Record<CoreName, { js: number; wasm: number }>; ron: number };
}

declare const __SHELFMARK_OCR__: OcrManifest;

export type CoreName = "relaxedsimd-lstm" | "simd-lstm" | "lstm";

export interface OcrFile {
  url: string;
  bytes: number;
}

export interface OcrFiles {
  worker: OcrFile;
  core: OcrFile;
  coreWasm: OcrFile;
  lang: OcrFile;
  langPath: string;
}

async function pickCore(): Promise<CoreName> {
  if (await relaxedSimd()) return "relaxedsimd-lstm";
  if (await simd()) return "simd-lstm";
  return "lstm";
}

let picked: Promise<OcrFiles> | null = null;

export function ocrFiles(): Promise<OcrFiles> {
  picked ??= pickCore().then((core) => {
    const at = (path: string) => new URL(`${appBase()}${path}`, location.href).href;
    const { engine, lang, bytes } = __SHELFMARK_OCR__;
    return {
      worker: { url: at(`${engine}worker.min.js`), bytes: bytes.worker },
      core: { url: at(`${engine}tesseract-core-${core}.js`), bytes: bytes.cores[core].js },
      coreWasm: { url: at(`${engine}tesseract-core-${core}.wasm`), bytes: bytes.cores[core].wasm },
      lang: { url: at(`${lang}ron.traineddata.gz`), bytes: bytes.ron },
      langPath: at(lang),
    };
  });
  return picked;
}
