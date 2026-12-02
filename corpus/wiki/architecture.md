---
summary: How Shelfmark is put together, as built on 2026-10-14 and 2026-10-15. Three npm workspaces copied from Satchel's layout (shared, server, web), what each owns, the request paths, where data lives, phone testing over HTTPS in dev, and the deploy shape on the shared VPS.
updated: 2026-12-02
---

# Architecture

Built on 2026-10-14 and 2026-10-15 ([status.md](status.md)). The code wins where this
page and it disagree.

## Pieces

npm workspaces, the Satchel layout (`satchel`), Node 24, exact versions
(`save-exact=true`), TypeScript strict, Vitest, ESLint:

- `shared`: zod schemas for every route, the book field definitions, ISBN
  parsing and validation (ISBN-10 ↔ 13, check digits). Used by both sides.
- `server`: Fastify + better-sqlite3, in feature folders
  (`server/src/features/`: health, books, lookup with the CIP index, covers,
  backup, views, recommendations), with the error, JSON body and sign-in
  plugins in `server/src/plugins/`. Each feature owns its SQL in its
  `store.ts` (apart from the vendored auth library); the lookup queue and cache
  are in [metadata-lookup.md](metadata-lookup.md), covers are BLOBs in SQLite.
  `server/src/domain/image-variants/` is the one self-contained module two
  features share: it resizes covers to WebP and keeps them in `cover-cache.db`
  ([covers.md](covers.md)). `server.ts` listens, `app.ts` builds, `config.ts` reads the environment; every
  route declares zod schemas through the type provider. Why:
  [decisions.md](decisions.md), "The server in feature folders".
- `web`: Vite + React PWA (vite-plugin-pwa, Workbox). The library table
  ([library-table.md](library-table.md)), the scanner
  ([scanning.md](scanning.md)), the book page, export
  ([export.md](export.md)). Talks only to the API.

No CLI workspace: nothing outside the browser needs the data yet.

## Main routes

| Route | Does |
|---|---|
| `GET /api/books` | every book, for the table |
| `POST /api/books`, `PATCH /api/books/:id`, `DELETE /api/books/:id` | save, edit, delete |
| `POST /api/lookup` `{ isbn }` | draft from cache, Open Library, Google Books |
| `GET`, `PUT`, `DELETE /api/books/:id/cover`; `POST …/cover/fetch` | serve (the original, or `?w=160\|320\|640` for a WebP variant), upload, remove, or fetch a candidate from an allowed cover host |
| `GET /api/recommendations/:key/cover?w=160\|320` | a recommendation's cover, fetched once from Open Library and kept |
| `GET /api/backup` | the database file (covers included) |
| `/auth/*` | the vendored `ward-auth` plugin: local login and Sign in with Ward |

## Request paths

As Satchel: Caddy on the shared VPS serves the PWA at `/shelfmark/*` and
forwards `/shelfmark-api/*` with `handle_path` to the API container on
`127.0.0.1:<port>`, deployed by `vps-deploy` as a `WebServiceStack`. The
port is 8796. Deploying is an owner step ([docs/owner-setup.md](../../docs/owner-setup.md)).

## Dev

`npm run dev` runs the API (tsx watch) and Vite together. Vite proxies
`/shelfmark-api` to the API and strips the prefix, so paths match production.
The camera needs HTTPS on a phone ([scanning.md](scanning.md)): a
`dev:https` script serves Vite with a local certificate (mkcert or
`@vitejs/plugin-basic-ssl`) on the LAN address. Certificates stay gitignored.

## Data

`data/` at the repo root in dev, a bind-mounted volume in the container:
`shelfmark.db`, which holds the covers too. See [data-model.md](data-model.md).
Beside it, `cip.db` (the CIP index) and, since 2026-12-02, `cover-cache.db`: the
resized covers, derived, capped at 400 MB, outside the backup and safe to delete
([covers.md](covers.md)).

## Ports

Dev: API `8808`, Vite `5176` (`npm run dev:https` serves Vite on the LAN over
HTTPS for the phone camera). Production: the API container on
`127.0.0.1:8796`. All free in the estate on 2026-10-14.

## Secrets

`.env` (gitignored) holds `GOOGLE_BOOKS_API_KEY`, the seed user values and, if
Ward is used, the `WARD_OIDC_*` values. `.env.example` lists the keys with no
values.
