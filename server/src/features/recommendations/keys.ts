export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const LEADING_ARTICLE = /^(?:the|an|a|le|la|les|l|el|los|las|un|una|der|die|das|ein|eine)\s+/;

export function surname(author: string): string {
  const [first = ""] = author.split(",");
  const name = author.includes(",") ? first : author;
  const words = fold(name)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words.at(-1) ?? "";
}

export function titleStem(title: string): string {
  const main = title.split(":")[0] ?? title;
  const words = fold(main)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return words.replace(LEADING_ARTICLE, "");
}

export function looseStem(title: string): string {
  return titleStem(title.replace(/â/g, "î").replace(/Â/g, "Î"));
}

export function titleKey(title: string, authors: readonly string[]): string {
  const stem = titleStem(title);
  const by = authors[0] === undefined ? "" : surname(authors[0]);
  return by === "" ? stem : `${stem}|${by}`;
}

export function workKeyOf(key: unknown): string | null {
  if (typeof key !== "string") return null;
  return /^\/works\/(OL\d+W)$/.exec(key)?.[1] ?? null;
}
