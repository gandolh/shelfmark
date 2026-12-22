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

/** `added` is false when the book waited already; `scan` is then the one that waited first. */
export function addScan(scan: NewScan): Promise<{ added: boolean; scan: QueuedScan } | null> {
  let there: QueuedScan | undefined;
  let key: IDBRequest<IDBValidKey> | undefined;
  // One readwrite transaction looks and stores, and the browser runs those one at a time across tabs.
  const lookThenStore = (store: IDBObjectStore) => {
    const all = store.getAll() as IDBRequest<QueuedScan[]>;
    all.onsuccess = () => {
      there = inScanOrder(all.result).find((waiting) => waiting.isbn13 === scan.isbn13);
      if (there === undefined) key = store.add(scan);
    };
    return all;
  };
  return inOrder(() => inStore(STORES.queue, "readwrite", lookThenStore)).then(
    () => (there ? { added: false, scan: there } : { added: true, scan: { ...scan, id: Number(key?.result) } }),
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
