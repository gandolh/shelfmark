import { useSyncExternalStore } from "react";

let query = "";
const listeners = new Set<() => void>();

export function getSearchQuery(): string {
  return query;
}

export function setSearchQuery(next: string): void {
  if (next === query) return;
  query = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSearchQuery(): string {
  return useSyncExternalStore(subscribe, getSearchQuery);
}
