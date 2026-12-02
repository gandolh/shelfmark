import { RECOMMENDATION_LANGUAGES } from "@shelfmark/shared";

export interface Languaged {
  title: string;
  language: string | null;
  languages?: readonly string[];
}

const ALLOWED: ReadonlySet<string> = new Set(RECOMMENDATION_LANGUAGES);
const FRENCH = "fr";
const FOREIGN_LETTER = /(?![\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}])\p{L}/u;

export const isFrench = (language: string | null): boolean => language === FRENCH;

export function allowedLanguage(work: Languaged): boolean {
  if (work.language !== null) return ALLOWED.has(work.language);
  return (work.languages ?? []).length === 0 && !FOREIGN_LETTER.test(work.title);
}

export function capFrench<T extends { language: string | null }>(items: readonly T[], max: number): T[] {
  const french = items.filter((item) => isFrench(item.language));
  return [...items.filter((item) => !isFrench(item.language)), ...french.slice(0, max)];
}
