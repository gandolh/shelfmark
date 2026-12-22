import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../config.js";
import { databasePath, openDb } from "../../db/open.js";
import { openAccounts, seedOwner } from "../../plugins/auth/accounts.js";

let dataDir: string;
let app: Awaited<ReturnType<typeof buildApp>>;
let cookie: string;

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "shelfmark-books-"));
  const unreachable = () => {
    throw new Error("These tests ask no catalog.");
  };
  app = await buildApp(loadConfig({ DATA_DIR: dataDir }), { fetch: unreachable, connect: unreachable });
  const account = { username: "owner", password: randomBytes(12).toString("base64url") };
  const db = openDb(databasePath(dataDir));
  await seedOwner(openAccounts(db), account);
  db.close();
  const login = await app.inject({ method: "POST", url: "/auth/login", payload: account });
  cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
});

afterEach(async () => {
  await app.close();
  await rm(dataDir, { recursive: true, force: true });
});

const hobbit = { title: "The Hobbit", isbn13: "9780547928227" };

const save = (payload: object) => app.inject({ method: "POST", url: "/api/books", headers: { cookie }, payload });

async function library(): Promise<unknown[]> {
  const reply = await app.inject({ method: "GET", url: "/api/books", headers: { cookie } });
  return reply.json<{ books: unknown[] }>().books;
}

describe("POST /api/books", () => {
  it("refuses a book that the library has more of than the page had shown", async () => {
    expect((await save({ ...hobbit, knownCopies: 0 })).statusCode).toBe(201);
    const again = await save({ ...hobbit, knownCopies: 0 });
    expect(again.statusCode).toBe(409);
    expect(again.json()).toEqual({ error: { code: "conflict", message: "This book is already in your library." } });
    expect(await library()).toHaveLength(1);
  });

  it("counts a wish as a copy", async () => {
    await save({ ...hobbit, collection: "wishlist" });
    expect((await save({ ...hobbit, knownCopies: 0 })).statusCode).toBe(409);
  });

  it("stores another copy when the page had shown the ones there are", async () => {
    await save({ ...hobbit, knownCopies: 0 });
    expect((await save({ ...hobbit, knownCopies: 1 })).statusCode).toBe(201);
    expect(await library()).toHaveLength(2);
  });

  it("compares nothing without the field or without an ISBN", async () => {
    expect((await save(hobbit)).statusCode).toBe(201);
    expect((await save(hobbit)).statusCode).toBe(201);
    expect((await save({ title: "Untitled", knownCopies: 0 })).statusCode).toBe(201);
    expect((await save({ title: "Untitled", knownCopies: 0 })).statusCode).toBe(201);
    expect(await library()).toHaveLength(4);
  });
});
