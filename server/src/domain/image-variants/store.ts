import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";

export interface VariantRef {
  scope: string;
  key: string;
  version: string;
}

export interface VariantStore {
  get(ref: VariantRef, width: number, now: number): Buffer | undefined;
  put(ref: VariantRef, variants: ReadonlyMap<number, Buffer>, now: number): void;
  remove(scope: string, key: string): number;
  retain(scope: string, versions: ReadonlyMap<string, string>): number;
  expire(scope: string, madeBefore: number): number;
  usedBytes(): number;
  trim(capBytes: number, trimToBytes: number): number;
  count(scope?: string): number;
  close(): void;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE variants (
    scope           TEXT NOT NULL,
    key             TEXT NOT NULL,
    width           INTEGER NOT NULL CHECK (width > 0),
    source_version  TEXT NOT NULL,
    bytes           BLOB NOT NULL,
    size            INTEGER NOT NULL CHECK (size >= 0),
    made_at         INTEGER NOT NULL,
    last_used       INTEGER NOT NULL,
    UNIQUE (scope, key, width)
  );
  CREATE INDEX variants_last_used ON variants (last_used);
`;

function prepare(db: Database.Database): void {
  const version = db.pragma("user_version", { simple: true });
  if (version === SCHEMA_VERSION) return;
  db.exec("DROP TABLE IF EXISTS variants");
  db.pragma("auto_vacuum = INCREMENTAL");
  db.exec("VACUUM");
  db.exec(SCHEMA);
  db.pragma(`user_version = ${SCHEMA_VERSION}`);
}

export function openVariantStore(path: string): VariantStore {
  if (path !== ":memory:" && path !== "") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  try {
    prepare(db);
    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");
  } catch (err) {
    db.close();
    throw err;
  }

  const select = db.prepare<[string, string, number], { bytes: Buffer; version: string; lastUsed: number }>(
    "SELECT bytes, source_version AS version, last_used AS lastUsed FROM variants WHERE scope = ? AND key = ? AND width = ?",
  );
  const touch = db.prepare<[number, string, string, number]>(
    "UPDATE variants SET last_used = ? WHERE scope = ? AND key = ? AND width = ?",
  );
  const dropOtherVersions = db.prepare<[string, string, string]>(
    "DELETE FROM variants WHERE scope = ? AND key = ? AND source_version <> ?",
  );
  const upsert = db.prepare<[string, string, number, string, Buffer, number, number, number]>(`
    INSERT INTO variants (scope, key, width, source_version, bytes, size, made_at, last_used)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (scope, key, width) DO UPDATE SET
      source_version = excluded.source_version, bytes = excluded.bytes, size = excluded.size,
      made_at = excluded.made_at, last_used = excluded.last_used`);
  const removeKey = db.prepare<[string, string]>("DELETE FROM variants WHERE scope = ? AND key = ?");
  const keysOf = db.prepare<[string], { key: string; version: string }>(
    "SELECT DISTINCT key, source_version AS version FROM variants WHERE scope = ?",
  );
  const removeVersion = db.prepare<[string, string, string]>(
    "DELETE FROM variants WHERE scope = ? AND key = ? AND source_version = ?",
  );
  const expire = db.prepare<[string, number]>("DELETE FROM variants WHERE scope = ? AND made_at < ?");
  const oldest = db.prepare<[], { id: number; size: number }>(
    "SELECT rowid AS id, size FROM variants ORDER BY last_used, rowid",
  );
  const removeRow = db.prepare<[number]>("DELETE FROM variants WHERE rowid = ?");
  const countAll = db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM variants");
  const countScope = db.prepare<[string], { n: number }>("SELECT COUNT(*) AS n FROM variants WHERE scope = ?");

  const pageSize = () => Number(db.pragma("page_size", { simple: true }));
  const usedBytes = () =>
    (Number(db.pragma("page_count", { simple: true })) - Number(db.pragma("freelist_count", { simple: true }))) *
    pageSize();

  const put = db.transaction((ref: VariantRef, variants: ReadonlyMap<number, Buffer>, now: number) => {
    dropOtherVersions.run(ref.scope, ref.key, ref.version);
    for (const [width, bytes] of variants) {
      upsert.run(ref.scope, ref.key, width, ref.version, bytes, bytes.length, now, now);
    }
  });

  const removeRows = db.transaction((ids: readonly number[]) => {
    for (const id of ids) removeRow.run(id);
  });

  const retain = db.transaction((scope: string, versions: ReadonlyMap<string, string>) => {
    let removed = 0;
    for (const { key, version } of keysOf.all(scope)) {
      if (versions.get(key) !== version) removed += removeVersion.run(scope, key, version).changes;
    }
    return removed;
  });

  function trim(capBytes: number, trimToBytes: number): number {
    if (usedBytes() <= capBytes) return 0;
    let removed = 0;
    while (usedBytes() > trimToBytes) {
      let excess = usedBytes() - trimToBytes;
      const ids: number[] = [];
      for (const row of oldest.iterate()) {
        ids.push(row.id);
        excess -= row.size;
        if (excess <= 0) break;
      }
      if (ids.length === 0) break;
      removeRows(ids);
      removed += ids.length;
      db.pragma("incremental_vacuum");
    }
    return removed;
  }

  return {
    get(ref, width, now) {
      const row = select.get(ref.scope, ref.key, width);
      if (!row || row.version !== ref.version) return undefined;
      if (now - row.lastUsed >= DAY_MS) touch.run(now, ref.scope, ref.key, width);
      return row.bytes;
    },
    put: (ref, variants, now) => put(ref, variants, now),
    remove: (scope, key) => removeKey.run(scope, key).changes,
    retain: (scope, versions) => retain(scope, versions),
    expire: (scope, madeBefore) => expire.run(scope, madeBefore).changes,
    usedBytes,
    trim,
    count: (scope) => (scope === undefined ? countAll.get() : countScope.get(scope))?.n ?? 0,
    close: () => db.close(),
  };
}
