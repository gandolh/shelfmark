export const OCR_DIR = "ocr/";

export const OCR_CACHE = { name: "shelfmark-ocr", maxEntries: 4 } as const;

export function isOcrPath(pathname: string, base: string): boolean {
  return pathname.startsWith(`${base}${OCR_DIR}`);
}
