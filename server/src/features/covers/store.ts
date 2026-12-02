import type { CoverInfo, CoverMime, CoverSource } from "@shelfmark/shared";
import type { Db } from "../../db/open.js";

export interface StoredCover {
  mime: CoverMime;
  bytes: Buffer;
  source: CoverSource;
  updatedAt: string;
}

export interface CoverStore {
  get(bookId: number): StoredCover | undefined;
  version(bookId: number): string | undefined;
  versions(): Map<number, string>;
  put(bookId: number, cover: { mime: CoverMime; bytes: Buffer; source: CoverSource }): CoverInfo;
  remove(bookId: number): boolean;
}

export function createCoverStore(db: Db, now: () => Date = () => new Date()): CoverStore {
  const select = db.prepare<[number], StoredCover>(
    "SELECT mime, bytes, source, updated_at AS updatedAt FROM covers WHERE book_id = ?",
  );
  const selectVersion = db.prepare<[number], { updatedAt: string }>(
    "SELECT updated_at AS updatedAt FROM covers WHERE book_id = ?",
  );
  const selectVersions = db.prepare<[], { bookId: number; updatedAt: string }>(
    "SELECT book_id AS bookId, updated_at AS updatedAt FROM covers",
  );
  const upsert = db.prepare<[number, string, Buffer, string, string]>(`
    INSERT INTO covers (book_id, mime, bytes, source, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (book_id) DO UPDATE
      SET mime = excluded.mime, bytes = excluded.bytes, source = excluded.source, updated_at = excluded.updated_at`);
  const remove = db.prepare<[number]>("DELETE FROM covers WHERE book_id = ?");

  return {
    get: (bookId) => select.get(bookId),
    version: (bookId) => selectVersion.get(bookId)?.updatedAt,
    versions: () => new Map(selectVersions.all().map((row) => [row.bookId, row.updatedAt])),
    put(bookId, { mime, bytes, source }) {
      const updatedAt = now().toISOString();
      upsert.run(bookId, mime, bytes, source, updatedAt);
      return { mime, size: bytes.length, source, updatedAt };
    },
    remove: (bookId) => remove.run(bookId).changes > 0,
  };
}
