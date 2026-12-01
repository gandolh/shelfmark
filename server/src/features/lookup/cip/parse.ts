import { cip } from "@shelfmark/shared";

const { AREA, ISBN, isImprint, readDescription, readImprint, romanian, squash, tidy } = cip;

export interface CipRecord {
  isbn13: string;
  entry: number;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  city: string | null;
  year: number | null;
}

const ENTRY_START = /^(\s{4,})(\d{1,5})\.\s+(\S.*)$/;
const indent = (line: string) => line.length - line.trimStart().length;
const PAGE_HEADER = /^\f?\s*(?:\d+\s{3,}BIBLIOGRAFIA CĂR[ŢȚ]ILOR\b.*|CIP\s{3,}\d+)\s*$/u;

function isbn13Of(written: string): string | null {
  const digits = written.replace(/[^\dXx]/g, "");
  return /^97[89]\d{10}$/.test(digits) ? digits : null;
}

export function parseIssue(text: string): CipRecord[] {
  const lines = text.split(/\r?\n/);
  const records = new Map<string, CipRecord>();

  const starts: { line: number; entry: number; depth: number }[] = [];
  lines.forEach((line, i) => {
    const match = ENTRY_START.exec(line);
    if (match) starts.push({ line: i, entry: Number(match[2]), depth: (match[1] ?? "").length });
  });

  starts.forEach(({ line: from, entry, depth }, k) => {
    const to = starts[k + 1]?.line ?? lines.length;
    const chunk = lines.slice(from, to).filter((line) => !PAGE_HEADER.test(line));

    let description = ENTRY_START.exec(chunk[0] ?? "")?.[3] ?? "";
    let i = 1;
    for (; i < chunk.length; i++) {
      const line = chunk[i] ?? "";
      if (line.trim() === "") continue;
      if (indent(line) > depth - 3) break;
      description = /\p{L}-$/u.test(description.trimEnd())
        ? description.trimEnd() + line.trim()
        : `${description} ${line}`;
    }
    const read = readDescription(romanian(description));
    const title = read.title;
    if (!title) return;

    const tail = romanian(chunk.slice(i).join("\n")).replace(/(\d)-[ \t]*\n\s*(?=\d)/g, "$1-");
    const found = [...tail.matchAll(ISBN)];
    found.forEach((match, n) => {
      const isbn13 = isbn13Of(match[1] ?? "");
      if (!isbn13) return;
      const record: CipRecord = { isbn13, entry, ...read, title };
      const previous = found[n - 1];
      if (previous) {
        const between = squash(tail.slice(previous.index + previous[0].length, match.index));
        const part = /(?:^|\s)((?:Vol|Cartea|Partea|Tom|Nr)\.?\s.+)$/u.exec(between)?.[1];
        if (part) {
          const [own = "", ...after] = part.split(AREA);
          record.subtitle = tidy(own.split(" / ")[0]) ?? record.subtitle;
          const imprint = after.find(isImprint);
          if (imprint) Object.assign(record, readImprint(imprint));
          const year = after.map((area) => /^\[?(\d{4})\]?\.?$/u.exec(area.trim())?.[1]).find(Boolean);
          if (year) record.year = Number(year);
        }
      }
      records.set(isbn13, record);
    });
  });

  return [...records.values()];
}
