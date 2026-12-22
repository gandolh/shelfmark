import type { LookupResponse } from "@shelfmark/shared";
import { useSyncExternalStore } from "react";
import { isApiError } from "../api";
import {
  addScan,
  clearQueue,
  inScanOrder,
  isQueued,
  loadQueue,
  nextWaiting,
  removeScan,
  type QueuedScan,
} from "./queue";

export type QueueItemState = "waiting" | "looking" | "answered" | "failed";

export interface QueueItem extends QueuedScan {
  state: QueueItemState;
  lookup: LookupResponse | null;
}

export interface QueueSnapshot {
  loaded: boolean;
  items: readonly QueueItem[];
}

export type Lookup = (isbn13: string) => Promise<LookupResponse>;

let entries: QueuedScan[] = [];
let loaded = false;
let loading: Promise<void> | null = null;
const answers = new Map<number, LookupResponse>();
const refused = new Set<number>();
let lookingId: number | null = null;
let draining = false;
let listening = false;
let generation = 0;
let lookup: Lookup | null = null;
let snapshot: QueueSnapshot = { loaded: false, items: [] };
const listeners = new Set<() => void>();

function stateOf(id: number): QueueItemState {
  if (answers.has(id)) return "answered";
  if (refused.has(id)) return "failed";
  return id === lookingId ? "looking" : "waiting";
}

function publish(): void {
  snapshot = {
    loaded,
    items: inScanOrder(entries).map((scan) => ({
      ...scan,
      state: stateOf(scan.id),
      lookup: answers.get(scan.id) ?? null,
    })),
  };
  for (const listener of listeners) listener();
}

function load(): Promise<void> {
  loading ??= loadQueue().then((stored) => {
    for (const scan of stored) if (!entries.some((e) => e.id === scan.id)) entries.push(scan);
    loaded = true;
    publish();
  });
  return loading;
}

async function drain(): Promise<void> {
  if (draining || lookup === null) return;
  draining = true;
  const mine = generation;
  try {
    while (mine === generation && navigator.onLine) {
      const next = nextWaiting(entries, (id) => answers.has(id) || refused.has(id));
      if (next === null) return;
      lookingId = next.id;
      publish();
      let answer: LookupResponse | null = null;
      let stop = false;
      try {
        answer = await lookup(next.isbn13);
      } catch (error) {
        if (isApiError(error, "network")) stop = true;
        else if (mine === generation) refused.add(next.id);
      }
      if (mine !== generation) return;
      lookingId = null;
      if (answer !== null && entries.some((e) => e.id === next.id)) answers.set(next.id, answer);
      publish();
      if (stop) return;
    }
  } finally {
    draining = false;
    if (mine !== generation) void drain();
  }
}

export function startScanQueue(lookupIsbn: Lookup): void {
  lookup = lookupIsbn;
  if (!listening && typeof window !== "undefined") {
    listening = true;
    window.addEventListener("online", () => {
      refused.clear();
      publish();
      void drain();
    });
  }
  void load().then(drain);
}

export async function queueScan(isbn13: string, shelf: string | null): Promise<"queued" | "already" | "failed"> {
  await load();
  if (isQueued(entries, isbn13)) return "already";
  const stored = await addScan({ isbn13, scannedAt: new Date().toISOString(), shelf });
  if (stored === null) return "failed";
  // A scan that another tab kept joins this list, so the page shows what it says.
  if (!entries.some((e) => e.id === stored.scan.id)) entries.push(stored.scan);
  publish();
  void drain();
  return stored.added ? "queued" : "already";
}

export function takeScan(id: number): void {
  entries = entries.filter((scan) => scan.id !== id);
  answers.delete(id);
  refused.delete(id);
  publish();
  void removeScan(id);
}

export async function clearScanQueue(): Promise<void> {
  generation += 1;
  entries = [];
  answers.clear();
  refused.clear();
  lookingId = null;
  publish();
  await clearQueue();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useScanQueue(): QueueSnapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
}
