import type { LookupResponse } from "@shelfmark/shared";

export interface LookupMemo {
  get(isbn13: string): LookupResponse | undefined;
  keep(answer: LookupResponse): void;
  forget(isbn13: string): void;
}

export function createLookupMemo(): LookupMemo {
  const answers = new Map<string, LookupResponse>();
  return {
    get: (isbn13) => answers.get(isbn13),
    keep(answer) {
      if (answer.tried.some((tried) => tried.outcome === "error")) answers.delete(answer.isbn13);
      else answers.set(answer.isbn13, answer);
    },
    forget(isbn13) {
      answers.delete(isbn13);
    },
  };
}
