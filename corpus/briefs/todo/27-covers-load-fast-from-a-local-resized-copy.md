# Task 27: Covers load fast, from a resized local copy

**Depends on:** nothing.

**Builder:** Opus (server image work, a new cache, the web's image markup and the budget).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task every cover the app shows is served at the size the screen needs (160, 320 or 640 px wide, WebP), from
a local copy, with a long browser cache; the recommendation covers stop being hot-linked from Open Library.

## Context

**Library note (2026-12-02, my-personal-skills task 54):** build the resize-and-store code in a self-contained folder with one entry file and no Shelfmark imports or types in its API, so the planned `libraries` repository can take it later without a rewrite.

On 2026-12-02 the owner said: "They look good in rest, but they load pretty slow. We should keep a copy locally for all
the covers and optimize or make media querries for it."

What exists today, so the brief does not redo it:

- **Library covers are already a local copy.** `covers` (one BLOB per book, `server/src/db/migrations.ts` line 62) holds
  the bytes downloaded once from the stored source URL (Open Library or Google, host allowlist in
  [service.ts](../../../server/src/features/covers/service.ts)) or uploaded (the web resizes uploads to 900 px,
  `web/src/add/resize.ts`). `GET /api/books/:id/cover` ([routes.ts](../../../server/src/features/covers/routes.ts))
  sends the original bytes with a SHA-256 ETag and `Cache-Control: private, max-age=86400`. Nothing is resized: the
  table's 44 px cover, a 64 px recommendation and a grid tile all download the same full image. `CoverImage`
  ([CoverImage.tsx](../../../web/src/components/CoverImage.tsx)) has `loading="lazy"` and `decoding="async"` but no `srcset`
  and no `sizes`.
- **Recommendation covers are hot-linked.** `Recommendations.tsx` passes `item.coverUrl` (an Open Library
  `covers.openlibrary.org` URL, saved on the recommendation row) straight to the image: every visit asks Open Library
  again, and that host is the slow part of the Wishlist page.
- The service worker already caches `/api/books/:id/cover` (`COVER_CACHE`, 1000 entries, 30 days, `web/src/pwa/routes.ts`).
- Backup is one `.db` file (`wiki/export.md`); anything stored beside it is not in it.
- **sharp** is not a declared dependency of the server, but `@huggingface/transformers` depends on `sharp ^0.35.4`;
  the lockfile resolves it to 0.35.5 with `@img/sharp-linux-x64` and its libvips (glibc) entries, and the image is
  `node:24.22.1-bookworm-slim` since task 17 (glibc), so the prebuilt binary applies.

## Decisions

All settled. None of them is open.

- **Resize with sharp, declared directly.** Add `sharp` at 0.35.5 (exact, like the other pins) to `server/package.json`
  so the lockfile keeps it when the model package changes, and so knip stays clean. No new library, no new binary in
  the image. Step 1 confirms `npm ls sharp -w @shelfmark/server --omit=dev` finds it and the lockfile lists the
  `@img/sharp-linux-x64` entries; the owner's deploy build is the final check (builders do not build images).
- **WebP, three widths: 160, 320, 640** (height follows, aspect kept, never upscaled), quality 78. Reason: 160 covers
  the 44 px table cover and 64 px recommendation rows at 2x, 320 the grid tile and the book page on a phone, 640 the book
  page on a desktop at 2x. WebP is in every browser the app supports and sharp encodes it fast; AVIF saves about 20%
  more but encodes several times slower on the box and is not worth it for a few thousand files.
- **Variants are derived, made on first request, stored in a separate file:** `<DATA_DIR>/cover-cache.db` (its own
  better-sqlite3 database, table `cover_variants(book_id, width, bytes, source_version)`), never in `shelfmark.db`. Reason:
  they can all be rebuilt from the originals, so they stay out of the backup file and out of the migrations, and
  deleting the file is always safe. `source_version` is the original's `updated_at`; a changed cover makes its old variants
  stale (replace on next request) and deleting a book or its cover deletes them.
- **API:** `GET /api/books/:id/cover?w=160|320|640` answers the variant (`image/webp`); no `w` still answers the original,
  so nothing breaks. Any other `w` is a 400. ETag as today. When the URL carries `v=` (the web already adds
  `coverUpdatedAt`), send `Cache-Control: private, max-age=31536000, immutable`; without `v` keep today's `max-age=86400`.
  A request for a variant that fails to encode (a corrupt original) answers the original rather than an error.
- **Web: `srcset` and `sizes`.** `CoverImage` takes the library id path and builds
  `srcset="…?w=160 160w, …?w=320 320w, …?w=640 640w"` with `src` the 320 variant, and a `sizes` that follows the
  CSS width it already knows (`width` prop in px gives `sizes="<width>px"`; `width="100%"` on the book page gives
  `sizes="(min-width: 768px) 320px, 100vw"`; the grid tile passes the tile width in `sizes` from its column count).
  This is the "media queries" the owner asked for, done the browser's way, so a 44 px cover downloads about 4 KB.
  Add intrinsic `width` and `height` attributes (the 2:3 ratio) so nothing shifts while loading. Uploaded or
  external `src` (candidates in `CoverPanel`) stay as they are.
- **Recommendation covers get the same treatment, cached once.** New route `GET /api/recommendations/:key/cover?w=160|320`
  reads the recommendation's stored `coverUrl`, fetches it once through the existing `downloadCover` (same host
  allowlist, same 2 MB cap, `ctx.fetch`), resizes it and stores the variants in `cover-cache.db`
  (`recommendation_covers(key, width, bytes, fetched_at)`). It is requested by the page, so the first view waits for
  Open Library once and every later one is local; a refresh or an import also warms the first 160 px variants of the
  rows it keeps, one at a time with a 300 ms gap, after the list is saved (the job reports done first; a failed warm
  is ignored). Rows are deleted from the cache when their recommendation is dismissed, dropped, replaced or added to the
  wishlist (the added book gets its own cover through the normal cover fetch from the same URL, as today), and
  anything older than 60 days goes at startup. A row with no `coverUrl`, or a fetch that fails, answers 404 and the
  page keeps the typographic placeholder it already shows.
- **No Google calls.** Library covers are never re-fetched; the variants come from the bytes already in `covers`.
  Recommendation covers come from Open Library's covers host, one fetch per recommendation, nothing to Google Books
  or the Google host in the allowlist.
- **Disk budget (VPS gets no extra storage).** Library size from the product notes: hundreds to a few thousand books;
  the wiki sizes for 5,000. Derived files per book with a cover: 160 px about 5 KB, 320 px about 15 KB, 640 px about 45
  KB (WebP q78 of a book cover), so about 65 KB. Worst case 5,000 books × 65 KB = about 325 MB, and the owner's 665-book
  library about 43 MB. Recommendation covers: at most 60 rows (30 per source) × (5 + 15) KB, about 1.2 MB. **Cap: 400 MB
  for `cover-cache.db` in total.** At startup and after every write, when the file is over the cap, delete the
  least recently requested variants (`last_used` updated at most once a day per row) until it is under 360 MB; the
  next request rebuilds one. Measure the real numbers in step 1 and write them into the outcome beside these
  estimates. The originals in `covers` are not touched or re-encoded (they are the owner's data; today they are ≤2 MB each
  by the cap, and the sizes in step 1 show whether any is large).
- **Memory:** sharp runs with `sharp.concurrency(1)` and `sharp.cache(false)` so a first grid view of 60 uncached covers
  does not hold many decoded images at once (the box has no room for more, see "optimize memory"). Encode at most 2
  variants at the same time (a small queue).
- **Overrides nothing in the approved design;** the covers stay as the Covers variant draws them.

## Files you OWN

- `server/package.json` and the lockfile (sharp), `server/src/features/covers/` (the variant route, a `variants.ts`
  and its tests, the cache file opener), `server/src/features/recommendations/` only for the cover route and the cache
  hooks (dismiss, replace, import and refresh warm-up), `server/src/app.ts` (register), `server/src/config.ts` only if
  the cap needs an env name (default is fine, do not add one)
- [CoverImage.tsx](../../../web/src/components/CoverImage.tsx), [api.ts](../../../web/src/api.ts) (`coverUrl`, a `coverSrcSet` helper),
  the call sites that pass `width` or a tile size ([BookTable.tsx](../../../web/src/library/BookTable.tsx),
  [CoversGrid.tsx](../../../web/src/library/CoversGrid.tsx), [BookPage.tsx](../../../web/src/book/BookPage.tsx),
  [Recommendations.tsx](../../../web/src/wishlist/Recommendations.tsx)), the tests beside them
- `corpus/wiki/metadata-lookup.md` (how covers are stored), `corpus/wiki/architecture.md` (the cache file), `corpus/wiki/data-model.md`
  (covers section), the outcome, `log.md`

## Files you must NOT touch

- The `covers` table and its migration, the backup, the lookup and its Google Books order, the cover capture and upload.

## Steps

1. Measure, read-only, on the seeded dev data (`npm run seed -w @shelfmark/server`) or the demo seed: the byte sizes in
   `covers` (count, mean, max), and the time of `GET /api/books/:id/cover` for a few. Write them down.
2. Add sharp, the variants module and the route; unit-test: the three widths come back as WebP of the right width, an
   unlisted `w` is 400, a book without a cover is 404, a stale `source_version` is rebuilt, deleting a cover deletes its
   variants, the cap eviction removes the least recently used first.
3. Add the recommendation cover route and its hooks with a fake `fetch`; test that a second request makes no fetch.
4. Update `CoverImage` and its call sites; test `coverSrcSet` and the `sizes` strings.
5. Walk once on the dev server: the library table, the grid at 1280x800 and 390x844, the Wishlist; confirm in the
   network tab that a table cover downloads under 10 KB and that nothing loads from `covers.openlibrary.org` on the
   Wishlist after the first visit.

## Acceptance

- [ ] `GET /api/books/:id/cover?w=160` answers `image/webp` 160 px wide; the original path still works.
- [ ] A table row's cover request is under 10 KB and under 30 ms on the dev server after the first.
- [ ] The Wishlist makes no request to `covers.openlibrary.org` after its covers have been viewed once.
- [ ] `cover-cache.db` stays under the 400 MB cap in the eviction test; the budget (estimate and measured) is in the outcome.
- [ ] No call to Google Books or the Google cover hosts was added (tests use a fake `fetch`).
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts shelfmark all` from the vps-deploy checkout (a server change, a new dependency in the image).
- After the deploy, open the library once and let the grid scroll; the first view makes the variants. Then check the
  disk use of the data folder: `cover-cache.db` should be about 65 KB per book.

## Owner decisions

- Asked 2026-12-02 (owner): keep a local copy of all covers and optimise them or serve media-query sizes. The three
  widths, WebP, the separate cache file and the 400 MB cap are the controller's calls (owner may overrule).
