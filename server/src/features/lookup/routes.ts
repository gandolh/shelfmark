import { lookupRequestSchema, lookupResponseSchema, parseIsbn, type ParseIsbnResult } from "@shelfmark/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { Config } from "../../config.js";
import type { Db } from "../../db/open.js";
import { ApiError } from "../../lib/api-error.js";
import type { BookStore } from "../books/index.js";
import { createLookupCache } from "./cache.js";
import type { CipStore } from "./cip/store.js";
import { createCipSource } from "./cip.js";
import { createGoogleBooksSource } from "./googlebooks.js";
import { createLibrarySource, LIBRARY_ORDER } from "./libraries.js";
import { createLookup } from "./merge.js";
import { createOpenLibrarySource } from "./openlibrary.js";
import type { Connect } from "./z3950/client.js";

const REASONS: Record<Extract<ParseIsbnResult, { ok: false }>["reason"], string> = {
  length: "an ISBN has 10 or 13 digits",
  checksum: "the check digit doesn't match",
  not_isbn: "this is not an ISBN",
};

export interface LookupRoutesOptions {
  config: Pick<Config, "googleBooksApiKey">;
  db: Db;
  books: BookStore;
  fetch: typeof globalThis.fetch;
  connect: Connect;
  cip: CipStore;
}

export const lookupRoutes: FastifyPluginAsyncZod<LookupRoutesOptions> = async (
  app,
  { config, db, books, fetch, connect, cip },
) => {
  const stopping = new AbortController();
  app.addHook("preClose", async () => {
    stopping.abort(new DOMException("The server is stopping", "AbortError"));
  });
  const { signal } = stopping;

  const lookup = createLookup({
    sources: [
      createOpenLibrarySource({ fetch, signal }),
      ...LIBRARY_ORDER.map((library) => createLibrarySource(library, { connect, signal })),
      createCipSource(cip),
      createGoogleBooksSource({ apiKey: config.googleBooksApiKey, fetch, signal }),
    ],
    cache: createLookupCache(db),
    onError: (source, isbn13, error) => {
      if (signal.aborted) return;
      app.log.warn(
        { source, isbn13, reason: error instanceof Error ? error.message : String(error) },
        "lookup source failed",
      );
    },
  });

  app.post(
    "/api/lookup",
    { schema: { body: lookupRequestSchema, response: { 200: lookupResponseSchema } } },
    async (request) => {
      const { isbn } = request.body;
      const parsed = parseIsbn(isbn);
      if (!parsed.ok) throw new ApiError("validation", `isbn: ${REASONS[parsed.reason]}`);
      const { isbn13 } = parsed;

      const copies = books.findByIsbn(isbn13);
      const { draft, tried } = await lookup.lookup(isbn13);
      if (signal.aborted) throw new ApiError("unavailable", "The server is stopping. Try again in a moment.");
      return {
        isbn13,
        draft,
        tried,
        owned: copies
          .filter((book) => book.collection === "owned")
          .map(({ id, shelf, createdAt }) => ({ id, shelf, createdAt })),
        wishlisted: copies.filter((book) => book.collection === "wishlist").map(({ id }) => ({ id })),
      };
    },
  );
};
