import type { LookupResponse } from "@shelfmark/shared";
import { useSyncExternalStore } from "react";
import { isTryLater } from "../api";
import { deviceMark, personOf } from "../auth/device";
import { inOrder, inStore, STORES } from "./db";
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

/** Whose scans this tab lists and keeps: the person who was signed in on the device when the list was loaded. */
let owner: string | null = null;

function load(): Promise<void> {
  if (loading !== null) return loading;
  const mine = generation;
  owner = personOf(deviceMark());
  loading = loadQueue(owner).then((stored) => {
    if (mine !== generation) return;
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
    while (mine === generation && navigator.onLine && lookup !== null) {
      const next = nextWaiting(entries, (id) => answers.has(id) || refused.has(id));
      if (next === null) return;
      lookingId = next.id;
      publish();
      let answer: LookupResponse | null = null;
      let stop = false;
      try {
        answer = await lookup(next.isbn13);
      } catch (error) {
        if (isTryLater(error)) stop = true;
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
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void drain();
    });
  }
  void load().then(drain);
}

/** Nothing more is looked up until the queue is started again. The scans stay. */
export function stopScanQueue(): void {
  lookup = null;
}

export async function queueScan(isbn13: string, shelf: string | null): Promise<"queued" | "already" | "failed"> {
  await load();
  if (isQueued(entries, isbn13)) return "already";
  const mine = generation;
  const stored = await addScan({ isbn13, scannedAt: new Date().toISOString(), shelf, owner });
  if (stored === null) return "failed";
  if (mine !== generation) return "queued";
  // A scan that another tab kept joins this list, so the page shows what it says.
  if (!entries.some((e) => e.id === stored.scan.id)) entries.push(stored.scan);
  publish();
  void drain();
  return stored.added ? "queued" : "already";
}

function unlist(id: number): void {
  entries = entries.filter((scan) => scan.id !== id);
  answers.delete(id);
  refused.delete(id);
  publish();
}

/** The scan leaves the store first, then the list. One that can't be deleted stays, and is looked up again. */
export async function takeScan(id: number): Promise<void> {
  if (await removeScan(id)) return unlist(id);
  answers.delete(id);
  refused.delete(id);
  publish();
  void drain();
}

/** A saved book ends the scan it came from and every other one with its ISBN, also one that only another tab lists. */
export async function takeScansOf(isbn13: string | null, from: number | null): Promise<void> {
  await load();
  const known = [...(await loadQueue(owner)), ...entries];
  const done = known.filter((scan) => scan.id === from || scan.isbn13 === isbn13).map((scan) => scan.id);
  await Promise.all([...new Set(done)].map(takeScan));
}

/**
 * The scan as this tab lists it, after asking the store: another tab may have ended it. A store that can't be read
 * hides nothing.
 */
export async function findScan(id: number): Promise<QueueItem | null> {
  const gone = await inOrder(() =>
    inStore<QueuedScan | undefined>(STORES.queue, "readonly", (store) => store.get(id)),
  ).then(
    (stored) => stored === undefined,
    () => false,
  );
  if (gone) unlist(id);
  return snapshot.items.find((item) => item.id === id) ?? null;
}

/** Empties the list on this page, for the next person. The scans stay in the store for the one who scanned them. */
export function forgetScans(): void {
  generation += 1;
  entries = [];
  loaded = false;
  loading = null;
  answers.clear();
  refused.clear();
  lookingId = null;
  publish();
}

/** For somebody who signed out. The scans of the others stay. */
export async function clearScansOf(person: string | null): Promise<void> {
  forgetScans();
  await clearQueue(person);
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
