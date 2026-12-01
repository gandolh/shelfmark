import { createHash } from "node:crypto";
import {
  COVER_MAX_BYTES,
  COVER_MIME_TYPES,
  coverFetchRequestSchema,
  coverInfoSchema,
  type CoverMime,
} from "@shelfmark/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import type { Db } from "../../db/open.js";
import { ApiError, errorBody } from "../../lib/api-error.js";
import { idParamsSchema } from "../../lib/id-params.js";
import type { BookStore } from "../books/index.js";
import { errorBodySchema } from "./schemas.js";
import { downloadCover, sniffImage } from "./service.js";
import { createCoverStore } from "./store.js";

const noSuchBook = () => new ApiError("not_found", "There is no such book.");
const noCover = () => new ApiError("not_found", "This book has no cover.");

function bookId(raw: string): number {
  const id = /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(id)) throw noSuchBook();
  return id;
}

function etagOf(bytes: Buffer): string {
  return `"${createHash("sha256").update(bytes).digest("base64url")}"`;
}

function matchesEtag(header: string | undefined, etag: string): boolean {
  if (!header) return false;
  return header.split(",").some((tag) => {
    const value = tag.trim();
    return value === "*" || value.replace(/^W\//, "") === etag;
  });
}

const isCoverMime = (value: string): value is CoverMime => (COVER_MIME_TYPES as readonly string[]).includes(value);

export interface CoverRoutesOptions {
  db: Db;
  books: BookStore;
  fetch: typeof globalThis.fetch;
}

export const coverRoutes: FastifyPluginAsyncZod<CoverRoutesOptions> = async (app, { db, books, fetch }) => {
  const covers = createCoverStore(db);

  app.removeContentTypeParser("text/plain");
  app.addContentTypeParser("*", { parseAs: "buffer", bodyLimit: COVER_MAX_BYTES }, (_request, body, done) => {
    done(null, body);
  });

  app.get("/api/books/:id/cover", { schema: { params: idParamsSchema } }, (request, reply) => {
    const id = bookId(request.params.id);
    const cover = covers.get(id);
    if (!cover) throw books.get(id) ? noCover() : noSuchBook();
    const etag = etagOf(cover.bytes);
    reply
      .header("ETag", etag)
      .header("Cache-Control", "private, max-age=86400")
      .header("X-Content-Type-Options", "nosniff");
    if (matchesEtag(request.headers["if-none-match"], etag)) return reply.code(304).send();
    return reply.type(cover.mime).send(cover.bytes);
  });

  app.put(
    "/api/books/:id/cover",
    { schema: { params: idParamsSchema, response: { 200: coverInfoSchema, 415: errorBodySchema } } },
    (request, reply) => {
      const id = bookId(request.params.id);
      const declared = (request.headers["content-type"] ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
      if (!isCoverMime(declared) || !Buffer.isBuffer(request.body)) {
        reply.code(415);
        return errorBody("validation", `A cover is sent as the raw image: ${COVER_MIME_TYPES.join(", ")}.`);
      }
      if (!books.get(id)) throw noSuchBook();
      const mime = sniffImage(request.body);
      if (!mime) throw new ApiError("validation", "The body is not a JPEG, PNG or WebP image.");
      return covers.put(id, { mime, bytes: request.body, source: "upload" });
    },
  );

  app.post(
    "/api/books/:id/cover/fetch",
    { schema: { params: idParamsSchema, body: coverFetchRequestSchema, response: { 200: coverInfoSchema } } },
    async (request) => {
      const id = bookId(request.params.id);
      if (!books.get(id)) throw noSuchBook();
      const cover = await downloadCover(request.body.url, { fetch });
      if (!books.get(id)) throw noSuchBook();
      return covers.put(id, cover);
    },
  );

  app.delete(
    "/api/books/:id/cover",
    { schema: { params: idParamsSchema, response: { 204: z.null() } } },
    (request, reply) => {
      const id = bookId(request.params.id);
      if (!covers.remove(id)) throw books.get(id) ? noCover() : noSuchBook();
      reply.code(204);
      return null;
    },
  );
};
