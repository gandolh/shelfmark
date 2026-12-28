import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PERSON_HEADER } from "@shelfmark/shared";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../config.js";
import { databasePath, openDb, type Db } from "../../db/open.js";
import { openAccounts, OWNER_ROLE } from "./accounts.js";

interface Person {
  id: string;
  cookie: string;
}

let dataDir: string;
let app: FastifyInstance;
let db: Db;
let ana: Person;
let bob: Person;

/** Nobody answers at Ward's address. */
function wardSettings(): NodeJS.ProcessEnv {
  const { privateKey } = generateKeyPairSync("ed25519");
  const key = JSON.stringify({ ...privateKey.export({ format: "jwk" }), kid: "test-key" });
  return {
    WARD_OIDC_ISSUER: "http://127.0.0.1:9/ward-api/oidc",
    WARD_OIDC_CLIENT_ID: "shelfmark",
    WARD_OIDC_CLIENT_KEY: Buffer.from(key).toString("base64url"),
    WARD_OIDC_REDIRECT_URI: "http://localhost:5176/shelfmark-api/auth/ward/callback",
  };
}

async function signsIn(username: string, origin: "local" | "ward"): Promise<Person> {
  const accounts = openAccounts(db);
  const password = randomBytes(12).toString("base64url");
  const { id } = await accounts.createUser({ username, password, role: OWNER_ROLE });
  db.prepare("INSERT INTO auth_ward_links (subject, user_id, linked_at) VALUES (?, ?, 0)").run(`ward-${username}`, id);
  const wardSid = origin === "ward" ? `sid-${username}` : null;
  const { token } = await accounts.startSession(id, { origin, wardSid });
  return { id, cookie: `shelfmark_session=${token}` };
}

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "shelfmark-sign-out-test-"));
  app = await buildApp(loadConfig({ DATA_DIR: dataDir, ...wardSettings() }));
  db = openDb(databasePath(dataDir));
  ana = await signsIn("ana", "ward");
  bob = await signsIn("bob", "local");
});
afterEach(async () => {
  db.close();
  await app.close();
  await rm(dataDir, { recursive: true, force: true });
});

const signOut = (headers: Record<string, string>) => app.inject({ method: "POST", url: "/auth/logout", headers });

const whoIsIn = () =>
  db
    .prepare("SELECT username FROM auth_sessions JOIN auth_users ON auth_users.id = user_id ORDER BY username")
    .pluck()
    .all();

describe("a sign-out that names its person", () => {
  it("is refused when the session is somebody else's, which stays with its cookie", async () => {
    const answer = await signOut({ cookie: bob.cookie, [PERSON_HEADER]: ana.id });
    expect(answer.statusCode).toBe(409);
    expect(answer.json()).toMatchObject({ error: { code: "conflict" } });
    expect(answer.headers["set-cookie"]).toBeUndefined();
    expect(whoIsIn()).toEqual(["ana", "bob"]);
  });

  it("ends that person's own session, also one from Ward while nobody answers there", async () => {
    const answer = await signOut({ cookie: ana.cookie, [PERSON_HEADER]: ana.id });
    expect(answer.statusCode).toBe(204);
    expect(answer.headers["set-cookie"]).toContain("Max-Age=0");
    expect(whoIsIn()).toEqual(["bob"]);
  });

  it.each([
    ["no cookie", ""],
    ["the cookie of a session that is over", "shelfmark_session=gone"],
  ])("is heard with %s", async (_, cookie) => {
    expect((await signOut({ cookie, [PERSON_HEADER]: ana.id })).statusCode).toBe(204);
    expect(whoIsIn()).toEqual(["ana", "bob"]);
  });

  it("isn't told whose session it is when it comes from another origin", async () => {
    const answer = await signOut({ cookie: bob.cookie, [PERSON_HEADER]: ana.id, origin: "https://example.com" });
    expect(answer.statusCode).toBe(403);
    expect(whoIsIn()).toEqual(["ana", "bob"]);
  });
});

it("a sign-out without a name ends the session of its cookie", async () => {
  expect((await signOut({ cookie: bob.cookie })).statusCode).toBe(204);
  expect(whoIsIn()).toEqual(["ana"]);
});
