import { inOrder, inStore, STORES } from "./db";

export interface QueuedScan {
  id: number;
  isbn13: string;
  scannedAt: string;
  shelf: string | null;
  /** The id of the person who scanned it. The other people on the device neither see it nor send it. */
  owner: string | null;
}

/** As the browser has it. A scan has no owner when an older version stored it, or when the device had no mark. */
type StoredScan = Omit<QueuedScan, "owner"> & { owner?: string | null };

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
      const own = all.result.filter((waiting) => waiting.owner === scan.owner);
      there = inScanOrder(own).find((waiting) => waiting.isbn13 === scan.isbn13);
      if (there === undefined) key = store.add(scan);
    };
    return all;
  };
  return inOrder(() => inStore(STORES.queue, "readwrite", lookThenStore)).then(
    () => (there ? { added: false, scan: there } : { added: true, scan: { ...scan, id: Number(key?.result) } }),
    () => null,
  );
}

/** One person's scans. Those without an owner become theirs, so that no later person gets them. */
export function loadQueue(owner: string | null): Promise<QueuedScan[]> {
  let own: QueuedScan[] = [];
  const readAndClaim = (store: IDBObjectStore) => {
    const all = store.getAll() as IDBRequest<StoredScan[]>;
    all.onsuccess = () => {
      own = all.result.map((scan) => ({ ...scan, owner: scan.owner ?? owner })).filter((scan) => scan.owner === owner);
      if (owner === null) return;
      for (const scan of all.result) if ((scan.owner ?? null) === null) store.put({ ...scan, owner });
    };
    return all;
  };
  return inOrder(() => inStore(STORES.queue, "readwrite", readAndClaim)).then(
    () => inScanOrder(own),
    () => [],
  );
}

export function removeScan(id: number): Promise<boolean> {
  return inOrder(() => inStore(STORES.queue, "readwrite", (store) => store.delete(id))).then(
    () => true,
    () => false,
  );
}

export function clearQueue(owner: string | null): Promise<void> {
  const deleteOwn = (store: IDBObjectStore) => {
    const all = store.getAll() as IDBRequest<StoredScan[]>;
    all.onsuccess = () => {
      for (const scan of all.result) if ((scan.owner ?? owner) === owner) store.delete(scan.id);
    };
    return all;
  };
  return inOrder(() => inStore(STORES.queue, "readwrite", deleteOwn)).then(
    () => undefined,
    () => undefined,
  );
}
