import type { Book } from "@shelfmark/shared";
import { toCsv } from "./csv";
import { libraryTable } from "./fields";

export type ExportFormat = "xlsx" | "csv";

export function exportFileName(extension: ExportFormat, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `shelfmark-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${extension}`;
}

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportLibrary(books: readonly Book[], format: ExportFormat): Promise<void> {
  if (format === "csv") {
    const table = libraryTable(books, false);
    save(new Blob([toCsv(table.header, table.rows)], { type: "text/csv;charset=utf-8" }), exportFileName("csv"));
    return;
  }
  const { buildXlsx } = await import("./xlsx");
  save(await buildXlsx(libraryTable(books, true)), exportFileName("xlsx"));
}
