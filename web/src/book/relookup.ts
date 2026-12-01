import type { Book, BookPatch, Draft } from "@shelfmark/shared";

export type RelookupField =
  "title" | "subtitle" | "authors" | "publisher" | "publishedYear" | "pages" | "language" | "description" | "subjects";

export const RELOOKUP_LABELS: Record<RelookupField, string> = {
  title: "Title",
  subtitle: "Subtitle",
  authors: "Authors",
  publisher: "Publisher",
  publishedYear: "Year",
  pages: "Pages",
  language: "Language",
  description: "Description",
  subjects: "Subjects",
};

export interface DiffRow {
  field: RelookupField;
  label: string;
  current: string;
  proposed: string;
  patch: BookPatch;
}

export function squash(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function lines(items: readonly string[]): string[] {
  return items.map(squash).filter((item) => item !== "");
}

function sameLines(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

export function diffDraft(book: Book, draft: Draft): DiffRow[] {
  const rows: DiffRow[] = [];

  const text = (field: "title" | "subtitle" | "publisher" | "language" | "description", proposed: string | null) => {
    const next = proposed === null ? "" : squash(proposed);
    if (next === "") return;
    const stored = book[field] ?? "";
    if (squash(stored) === next) return;
    const value = field === "description" ? (proposed ?? "").trim() : next;
    rows.push({ field, label: RELOOKUP_LABELS[field], current: stored, proposed: value, patch: { [field]: value } });
  };
  const count = (field: "publishedYear" | "pages", proposed: number | null) => {
    if (proposed === null || proposed === book[field]) return;
    rows.push({
      field,
      label: RELOOKUP_LABELS[field],
      current: book[field] === null ? "" : String(book[field]),
      proposed: String(proposed),
      patch: { [field]: proposed },
    });
  };
  const list = (field: "authors" | "subjects", proposed: readonly string[]) => {
    const next = lines(proposed);
    if (next.length === 0 || sameLines(next, lines(book[field]))) return;
    rows.push({
      field,
      label: RELOOKUP_LABELS[field],
      current: lines(book[field]).join("; "),
      proposed: next.join("; "),
      patch: { [field]: next },
    });
  };

  text("title", draft.title);
  text("subtitle", draft.subtitle);
  list("authors", draft.authors);
  text("publisher", draft.publisher);
  count("publishedYear", draft.publishedYear);
  count("pages", draft.pages);
  text("language", draft.language === null ? null : draft.language.toLowerCase());
  text("description", draft.description);
  list("subjects", draft.subjects);
  return rows;
}

export function patchFromTicked(rows: readonly DiffRow[], ticked: ReadonlySet<RelookupField>): BookPatch {
  return Object.assign({}, ...rows.filter((row) => ticked.has(row.field)).map((row) => row.patch)) as BookPatch;
}
