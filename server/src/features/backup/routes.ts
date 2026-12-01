import { createReadStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { Db } from "../../db/open.js";
import { ApiError } from "../../lib/api-error.js";

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `shelfmark-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.db`;
}

export interface BackupRoutesOptions {
  db: Db;
}

export const backupRoutes: FastifyPluginAsyncZod<BackupRoutesOptions> = async (app, { db }) => {
  app.get("/api/backup", async (_request, reply) => {
    const dir = await mkdtemp(join(tmpdir(), "shelfmark-backup-"));
    const file = join(dir, "backup.db");
    const cleanup = () => rm(dir, { recursive: true, force: true }).catch(() => undefined);
    try {
      await db.backup(file);
      const copy = new Database(file);
      try {
        copy.pragma("journal_mode = DELETE");
      } finally {
        copy.close();
      }
      const { size } = await stat(file);
      const stream = createReadStream(file);
      stream.once("close", () => void cleanup());
      return reply
        .header("Content-Type", "application/vnd.sqlite3")
        .header("Content-Length", size)
        .header("Content-Disposition", `attachment; filename="${backupFileName()}"`)
        .header("Cache-Control", "no-store")
        .send(stream);
    } catch {
      await cleanup();
      throw new ApiError("internal", "The backup could not be made. Try again.");
    }
  });
};
