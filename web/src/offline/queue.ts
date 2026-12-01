import { inOrder, inStore, STORES } from "./db";

export interface QueuedScan {
  id: number;
  isbn13: string;
  scannedAt: string;
  shelf: string | null;
}

export type NewScan = Omit<QueuedScan, "id">;

export function isQueued(list: readonly QueuedScan[], isbn13: string): boolean {
  return list.some((scan) => scan.isbn13 === isbn13);
}

export function inScanOrder(list: readonly QueuedScan[]): QueuedScan[] {
  return [...list].sort((a, b) => (a.scannedAt < b.scannedAt ? -1 : a.scannedAt > b.scannedAt ? 1 : a.id - b.id));
}

export function nextWaiting(list: readonly QueuedScan[], settled: (id: number) => boolean): QueuedScan | null {
  return inScanOrder(list).find((scan) => !settled(scan.id)) ?? null;
}

export function addScan(scan: NewScan): Promise<QueuedScan | null> {
  return inOrder(() => inStore<IDBValidKey>(STORES.queue, "readwrite", (store) => store.add(scan))).then(
    (key) => ({ ...scan, id: Number(key) }),
    () => null,
  );
}

export function loadQueue(): Promise<QueuedScan[]> {
  return inOrder(() => inStore<QueuedScan[]>(STORES.queue, "readonly", (store) => store.getAll())).then(
    (list) => inScanOrder(list),
    () => [],
  );
}

export function removeScan(id: number): Promise<void> {
  return inOrder(() => inStore(STORES.queue, "readwrite", (store) => store.delete(id))).then(
    () => undefined,
    () => undefined,
  );
}

export function clearQueue(): Promise<void> {
  return inOrder(() => inStore(STORES.queue, "readwrite", (store) => store.clear())).then(
    () => undefined,
    () => undefined,
  );
}
