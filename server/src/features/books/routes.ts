import {
  bookBulkResultSchema,
  bookBulkSchema,
  bookListSchema,
  bookPatchSchema,
  bookSaveSchema,
  bookSchema,
} from "@shelfmark/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { ApiError } from "../../lib/api-error.js";
import { idParamsSchema } from "../../lib/id-params.js";
import type { BookStore } from "./store.js";

const noSuchBook = () => new ApiError("not_found", "There is no such book.");

function bookId(raw: string): number {
  const id = /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(id)) throw noSuchBook();
  return id;
}

function noSuchBooks(ids: readonly number[]): ApiError {
  const named = ids.length === 1 ? `There is no book ${ids[0]}` : `There are no books ${ids.join(", ")}`;
  return new ApiError("validation", `ids: ${named}, so nothing was changed.`);
}

function readerOf(request: FastifyRequest): string {
  const user = request.auth?.user;
  if (!user) throw new Error("A book route ran without a signed-in user.");
  return user.id;
}

export interface BookRoutesOptions {
  books: BookStore;
}

export const bookRoutes: FastifyPluginAsyncZod<BookRoutesOptions> = async (app, { books }) => {
  app.get("/api/books", { schema: { response: { 200: bookListSchema } } }, (request) => ({
    books: books.list(readerOf(request)),
  }));

  app.get("/api/books/:id", { schema: { params: idParamsSchema, response: { 200: bookSchema } } }, (request) => {
    const book = books.get(bookId(request.params.id), readerOf(request));
    if (!book) throw noSuchBook();
    return book;
  });

  app.post("/api/books", { schema: { body: bookSaveSchema, response: { 201: bookSchema } } }, (request, reply) => {
    const { knownCopies, ...book } = request.body;
    // No await between the count and the insert, so two saves can't both pass.
    if (knownCopies !== undefined && book.isbn13 && books.findByIsbn(book.isbn13).length > knownCopies) {
      throw new ApiError("conflict", "This book is already in your library.");
    }
    reply.code(201);
    return books.create(book, readerOf(request));
  });

  app.post(
    "/api/books/bulk",
    { schema: { body: bookBulkSchema, response: { 200: bookBulkResultSchema } } },
    (request) => {
      const { ids, change } = request.body;
      const outcome = books.bulk(ids, change, readerOf(request));
      if ("unknown" in outcome) throw noSuchBooks(outcome.unknown);
      return outcome.done;
    },
  );

  app.patch(
    "/api/books/:id",
    { schema: { params: idParamsSchema, body: bookPatchSchema, response: { 200: bookSchema } } },
    (request) => {
      const id = bookId(request.params.id);
      const book = books.patch(id, request.body, readerOf(request));
      if (!book) throw noSuchBook();
      return book;
    },
  );

  app.delete(
    "/api/books/:id",
    { schema: { params: idParamsSchema, response: { 204: z.null() } } },
    (request, reply) => {
      if (!books.remove(bookId(request.params.id))) throw noSuchBook();
      reply.code(204);
      return null;
    },
  );
};
