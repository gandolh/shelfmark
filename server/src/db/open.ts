import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";
import { migrate, type MigrateOptions } from "./migrations.js";

export type Db = Database.Database;

export const DB_FILE_NAME = "shelfmark.db";

export function databasePath(dataDir: string): string {
  return join(dataDir, DB_FILE_NAME);
}

export function openDb(path: string, options: MigrateOptions = {}): Db {
  if (path !== ":memory:" && path !== "") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  try {
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    migrate(db, undefined, options);
  } catch (err) {
    db.close();
    throw err;
  }
  return db;
}
