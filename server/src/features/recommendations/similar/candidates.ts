import { looseStem, surname } from "../keys.js";
import { allowedLanguage } from "../languages.js";
import type { Catalog, CatalogWork } from "../openlibrary.js";
import type { Profile } from "./profile.js";

export const REQUESTS_MAX = 25;
export const SUBJECT_REQUESTS_MAX = 10;

export function readable(work: CatalogWork, profile: Profile): boolean {
  for (const author of work.authors) {
    const known = profile.authorLanguages.get(surname(author));
    if (known) return work.language === null || known.has(work.language);
  }
  if (work.languages.length === 0) return true;
  return work.languages.some((language) => profile.languages.has(language));
}

const ECHO_MIN = 5;

const SCRIPTS: readonly { letters: RegExp; languages: readonly string[] }[] = [
  { letters: /\p{Script=Cyrillic}/u, languages: ["ru", "uk", "bg", "sr", "mk", "be", "kk", "mn"] },
  { letters: /\p{Script=Greek}/u, languages: ["el", "grc"] },
];

export function foreignScript(work: CatalogWork, profile: Profile): boolean {
  return SCRIPTS.some(
    ({ letters, languages }) =>
      letters.test(work.title) && !languages.some((language) => profile.languages.has(language)),
  );
}

export function echoesLibrary(work: CatalogWork, profile: Profile): boolean {
  const stem = looseStem(work.title);
  if (profile.titleStems.has(stem)) return true;
  const padded = ` ${stem} `;
  for (const held of profile.titleStems) {
    if ((held.includes(" ") || held.length >= ECHO_MIN) && padded.includes(` ${held} `)) return true;
  }
  return false;
}

export function searchesFor(profile: Profile): { authors: string[]; subjects: string[] } {
  const subjects = profile.subjects.slice(0, SUBJECT_REQUESTS_MAX);
  return { authors: profile.authors.slice(0, REQUESTS_MAX - subjects.length), subjects };
}

export class CatalogSilent extends Error {
  constructor(cause: unknown) {
    super("Open Library didn't answer. Your list is unchanged.", { cause });
  }
}

export async function gatherCandidates(
  catalog: Catalog,
  profile: Profile,
  onSearch: (done: number, total: number) => void,
): Promise<CatalogWork[]> {
  const { authors, subjects } = searchesFor(profile);
  const asks = [
    ...authors.map((author) => () => catalog.byAuthor(author)),
    ...subjects.map((subject) => () => catalog.bySubject(subject)),
  ];
  const works: CatalogWork[] = [];
  let failed = 0;
  let lastError: unknown;
  onSearch(0, asks.length);
  for (const [index, ask] of asks.entries()) {
    try {
      works.push(...(await ask()));
    } catch (error) {
      // Open Library did not answer this one: the others still count.
      failed++;
      lastError = error;
    }
    onSearch(index + 1, asks.length);
  }
  if (asks.length > 0 && failed === asks.length) throw new CatalogSilent(lastError);
  return works.filter(
    (work) =>
      readable(work, profile) &&
      allowedLanguage(work) &&
      !echoesLibrary(work, profile) &&
      !foreignScript(work, profile),
  );
}
