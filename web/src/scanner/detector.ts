import { classifyBarcode, type BarcodeClass } from "@shelfmark/shared";
import zxingWasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

export const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] as const;
export type Format = (typeof FORMATS)[number];

export type ScannedCode = Exclude<BarcodeClass, { kind: "addon" }>;

export interface Detection {
  rawValue: string;
  format: string;
}

export interface Detector {
  detect(source: HTMLVideoElement): Promise<Detection[]>;
}

export interface DetectorClass {
  new (options: { formats: Format[] }): Detector;
  getSupportedFormats(): Promise<readonly string[]>;
}

export type Engine = "native" | "zxing";

export interface EngineChoice {
  engine: Engine;
  detector: Detector;
}

export function zxingOverrides(wasmUrl: string = zxingWasmUrl): {
  locateFile: (path: string, prefix: string) => string;
} {
  return { locateFile: (path, prefix) => (path.endsWith(".wasm") ? wasmUrl : prefix + path) };
}

const OVERRIDES = zxingOverrides();

export async function loadZxing(): Promise<DetectorClass> {
  const { BarcodeDetector, prepareZXingModule, purgeZXingModule } = await import("barcode-detector/ponyfill");
  try {
    await prepareZXingModule({ overrides: OVERRIDES, fireImmediately: true });
  } catch (err) {
    purgeZXingModule();
    throw err;
  }
  return BarcodeDetector;
}

function nativeClass(scope: object): DetectorClass | null {
  const candidate: unknown = (scope as { BarcodeDetector?: unknown }).BarcodeDetector;
  if (typeof candidate !== "function") return null;
  const cls = candidate as Partial<DetectorClass>;
  return typeof cls.getSupportedFormats === "function" ? (candidate as DetectorClass) : null;
}

/**
 * The native `BarcodeDetector` when the browser has one that reads EAN-13 (an
 * ISBN), else the ponyfill. Desktop Chrome on Linux has the class but no
 * formats; Safari and Firefox have no class by default.
 */
export async function selectEngine(
  scope: object = globalThis,
  load: () => Promise<DetectorClass> = loadZxing,
): Promise<EngineChoice> {
  const Native = nativeClass(scope);
  if (Native !== null) {
    let supported: readonly string[] = [];
    try {
      supported = await Native.getSupportedFormats();
    } catch {
      // A detector that cannot even list its formats is no detector.
    }
    if (supported.includes("ean_13")) {
      const formats = FORMATS.filter((f) => supported.includes(f));
      return { engine: "native", detector: new Native({ formats }) };
    }
  }
  const Zxing = await load();
  return { engine: "zxing", detector: new Zxing({ formats: [...FORMATS] }) };
}

let shared: Promise<EngineChoice> | undefined;

export function getEngine(): Promise<EngineChoice> {
  shared ??= selectEngine().catch((err: unknown) => {
    shared = undefined;
    throw err;
  });
  return shared;
}

function keyOf(code: ScannedCode): string {
  return code.kind === "isbn" ? `isbn:${code.isbn13}` : `other:${code.code}`;
}

export function codesFrom(detections: readonly Detection[]): ScannedCode[] {
  const codes = new Map<string, ScannedCode>();
  for (const { rawValue, format } of detections) {
    if (rawValue.trim() === "") continue;
    const code = classifyBarcode(rawValue, format);
    if (code.kind !== "addon") codes.set(keyOf(code), code);
  }
  return [...codes.values()];
}

export const READ_EVERY_MS = 150;
export const GIVE_UP_MS = 60_000;
export const ISBN_GRACE_MS = 1000;

export interface Reading {
  result: Promise<ScannedCode | null>;
  cancel(): void;
}

export function readCode(
  detect: () => Promise<readonly Detection[]>,
  { everyMs = READ_EVERY_MS, giveUpMs = GIVE_UP_MS, graceMs = ISBN_GRACE_MS } = {},
): Reading {
  let settle: (code: ScannedCode | null) => void = () => {};
  let abort: (error: Error) => void = () => {};
  const result = new Promise<ScannedCode | null>((resolve, reject) => {
    settle = resolve;
    abort = reject;
  });
  let other: ScannedCode | null = null;
  const timers: ReturnType<typeof setTimeout>[] = [];
  let stopLoop = (): void => {};
  const end = (): void => {
    stopLoop();
    timers.forEach(clearTimeout);
  };
  const finish = (code: ScannedCode | null): void => {
    end();
    settle(code);
  };

  stopLoop = startDetectLoop({
    detect,
    intervalMs: everyMs,
    onDetections: (detections) => {
      const codes = codesFrom(detections);
      const isbn = codes.find((code) => code.kind === "isbn");
      if (isbn) return finish(isbn);
      const [firstCode] = codes;
      if (other === null && firstCode) {
        other = firstCode;
        timers.push(setTimeout(() => finish(other), graceMs));
      }
    },
  });
  timers.push(setTimeout(() => finish(other), giveUpMs));
  return {
    result,
    cancel() {
      end();
      abort(new DOMException("The reading was stopped.", "AbortError"));
    },
  };
}

export function startDetectLoop(options: {
  detect: () => Promise<readonly Detection[]>;
  onDetections: (detections: readonly Detection[]) => void;
  intervalMs?: number;
}): () => void {
  const { detect, onDetections, intervalMs = READ_EVERY_MS } = options;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tick = async (): Promise<void> => {
    const started = Date.now();
    try {
      const detections = await detect();
      if (stopped) return;
      if (detections.length > 0) onDetections(detections);
    } catch {
      // One bad frame says nothing about the next.
    }
    if (stopped) return;
    timer = setTimeout(() => void tick(), Math.max(0, intervalMs - (Date.now() - started)));
  };

  timer = setTimeout(() => void tick(), 0);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
