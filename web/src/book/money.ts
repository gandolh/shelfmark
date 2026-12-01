export function parseLei(text: string): number | null | "invalid" {
  const compact = text.replace(/\s/g, "");
  if (compact === "") return null;
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(compact);
  if (!match) return "invalid";
  const lei = Number(match[1]);
  const bani = Number((match[2] ?? "").padEnd(2, "0") || "0");
  return lei * 100 + bani;
}

export function formatLei(bani: number): string {
  const lei = Math.floor(bani / 100);
  return `${lei}.${String(bani % 100).padStart(2, "0")}`;
}

export function priceLine(bani: number, currency: string): string {
  return `${formatLei(bani)} ${currency}`;
}
