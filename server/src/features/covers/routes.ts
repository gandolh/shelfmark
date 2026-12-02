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
import { sendImage } from "./reply.js";
import { coverQuerySchema, errorBodySchema } from "./schemas.js";
import { downloadCover, sniffImage } from "./service.js";
import { createCoverStore } from "./store.js";
import { coverCacheControl, createBookCovers, type CoverCache } from "./variants.js";

const noSuchBook = () => new ApiError("not_found", "There is no such book.");
const noCover = () => new ApiError("not_found", "This book has no cover.");

function bookId(raw: string): number {
  const id = /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(id)) throw noSuchBook();
  return id;
}

const isCoverMime = (value: string): value is CoverMime => (COVER_MIME_TYPES as readonly string[]).includes(value);

export interface CoverRoutesOptions {
  db: Db;
  books: BookStore;
  fetch: typeof globalThis.fetch;
  coverCache: CoverCache;
}

export const coverRoutes: FastifyPluginAsyncZod<CoverRoutesOptions> = async (app, { db, books, fetch, coverCache }) => {
  const covers = createCoverStore(db);
  const images = createBookCovers({
    covers,
    cache: coverCache,
    warn: (err, bookId) => app.log.warn({ err, bookId }, "A cover variant could not be made; sending the original"),
  });
  images.sweep();

  app.removeContentTypeParser("text/plain");
  app.addContentTypeParser("*", { parseAs: "buffer", bodyLimit: COVER_MAX_BYTES }, (_request, body, done) => {
    done(null, body);
  });

  app.get(
    "/api/books/:id/cover",
    { schema: { params: idParamsSchema, querystring: coverQuerySchema } },
    async (request, reply) => {
      const id = bookId(request.params.id);
      const { w, v } = request.query;
      const cover = await images.image(id, w === undefined ? undefined : Number(w));
      if (!cover) throw books.get(id) ? noCover() : noSuchBook();
      return sendImage(request, reply, cover, coverCacheControl(v));
    },
  );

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
      images.forget(id);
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
      images.forget(id);
      return covers.put(id, cover);
    },
  );

  app.delete(
    "/api/books/:id/cover",
    { schema: { params: idParamsSchema, response: { 204: z.null() } } },
    (request, reply) => {
      const id = bookId(request.params.id);
      images.forget(id);
      if (!covers.remove(id)) throw books.get(id) ? noCover() : noSuchBook();
      reply.code(204);
      return null;
    },
  );
};
