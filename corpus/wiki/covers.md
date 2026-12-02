---
summary: How a cover is downloaded (the host allowlist, Open Library's archive.org redirects), stored (one BLOB per book in shelfmark.db) and served at the size the screen needs (160, 320 or 640 px WebP from a separate cover-cache.db, picked by srcset and sizes, built 2026-12-02); how recommendation covers are fetched once instead of hot-linked; the cache's 400 MB cap and eviction, its memory limits, and the sizes and timings measured on 2026-12-02.
updated: 2026-12-02
---

# Covers

## Download and storage

Download the chosen cover once, on the server, from an allowlist of cover hosts
(the SSRF guard), and store it in the `covers` table; serve it from our API
([features/covers/routes.ts](../../server/src/features/covers/routes.ts)). The allowlist is
`covers.openlibrary.org`, `books.google.com` and
`books.googleusercontent.com`, https on the default port only, checked again
at every redirect, 2 MB and 10 s at most. Open Library's covers live at the
Internet Archive: on 2026-10-15 every cover URL answered 302 to `archive.org`,
which answered 302 to an `iaNNNNNN.us.archive.org` node. Those two are allowed
as redirect targets only, never as the URL asked for. Google's cover host
answered directly.
Photos taken in the app are resized in the browser to 900 px before upload. Rejected: hotlinking
Open Library or Google, which breaks offline, leaks every page view to them
and runs into the cover rate limit. When there is no cover, the user can take
a photo of the book in the book page. The originals are the owner's data: they are never re-encoded.

## The size the screen needs (2026-12-02)

The owner said on 2026-12-02 that covers load slowly: the table's 44 px cover, a grid tile and the book page all
downloaded the same full image. Since task 27:

- `GET /api/books/:id/cover?w=160|320|640` answers a WebP variant (quality 78, the height following, never wider than
  the original); no `w` answers the original as before, any other `w` is a 400. With `v=` (the web adds
  `coverUpdatedAt`) the reply is `private, max-age=31536000, immutable`, without it `private, max-age=86400`; the ETag
  is the SHA-256 of the bytes sent. A variant that cannot be made (a corrupt original) answers the original and logs a
  warning.
- The web's `CoverImage` gives a library cover `srcset` with the three widths, `src` the 320 one, a `sizes` from the
  width it draws at (`44px` in the table, the tile width in the grid, `(min-width: 768px) 320px, 100vw` on the book
  page) and an intrinsic 2:3 `width` and `height`. Uploaded and candidate covers keep their own `src`. The service
  worker keys its cover cache by the full URL, so each width is its own entry (1000 entries, up to three a book).
- Why these widths: 160 covers the table and the 64 px recommendation rows at 2x, 320 a grid tile and the book page on
  a phone, 640 the book page at 2x on a desktop. WebP rather than AVIF: AVIF saves about a fifth more and encodes
  several times slower on the box.

## Recommendation covers

They were hot-linked from `covers.openlibrary.org` until 2026-12-02, and that host was the slow part of the Wishlist.
`GET /api/recommendations/:key/cover?w=160|320` now reads the row's stored cover URL, downloads it once through the
same `downloadCover` (only when the URL is on Open Library's covers host; Google is never asked), keeps both widths
and answers 404 when there is no cover URL or the download fails; a failed URL is tried again only an hour later. An
import or a refresh warms the rows it saved, one download at a time 300 ms apart, after it reports done. A row's
covers leave the cache when it is dismissed, and when the list is read without it (dropped, replaced, added to the
wishlist); rows fetched more than 60 days ago go at startup
([covers.ts](../../server/src/features/recommendations/covers.ts)).

## The cache file

`<DATA_DIR>/cover-cache.db`, its own SQLite file beside `shelfmark.db`, so it is outside the backup and the
migrations; deleting it is always safe ([data-model.md](data-model.md#files)). The resize-and-store code is a
self-contained folder, [domain/image-variants](../../server/src/domain/image-variants/index.ts), with one entry file
and no Shelfmark types, so the planned `libraries` repository can take it as it is; the Shelfmark settings live in
[features/covers/variants.ts](../../server/src/features/covers/variants.ts).

- **Made on first request.** A variant's `source_version` is the cover's `updated_at` (for a recommendation, its
  cover URL); a changed cover makes its old variants stale and they are replaced on the next request. Writing or
  removing a cover drops its variants at once; a deleted book's go at the next start (a sweep against `covers`) or the
  next request for that id.
- **Cap.** 400 MiB of used pages in the main file (the WAL beside it, at most about 4 MB, is not counted). At start
  and after every write, a file over the cap loses its least recently requested variants until it is under 360 MiB,
  and `auto_vacuum = INCREMENTAL` hands the pages back to the disk. `last_used` is written at most once a day a row.
- **Memory.** One libvips thread (`sharp.concurrency(1)`), no sharp cache, at most two encodes at a time, and inputs
  over 40 megapixels refused, so a first grid view of 60 uncached covers holds two decoded images, not 60.
- **sharp** 0.35.5 is a direct server dependency (it already came with transformers.js); the image's glibc base uses
  its prebuilt `@img/sharp-linux-x64`.

## Measured on 2026-12-02

On scratch data: the 27 demo-seed books with 27 stand-in covers (600x900 JPEG at quality 85, made from local images:
mean 70.9 KB, largest 93.4 KB), and three real Open Library covers on scratch recommendation rows. The owner's own
covers were not measured.

| | Estimate | Measured |
|---|---|---|
| 160 px | 5 KB | 4.8 KB average (3.0-6.7) |
| 320 px | 15 KB | 13.4 KB (8.1-20.0) |
| 640 px | 45 KB | 35.5 KB (21.1-57.4) |
| A book, all three | 65 KB | 53.7 KB; 59 KB on disk with SQLite's pages |
| 5,000 books | 325 MB | about 295 MB |
| The owner's 665 books | 43 MB | about 39 MB |
| 60 recommendations | 1.2 MB | about 1 MB (Open Library's medium covers are about 180 px wide, so the 320 one is too: 7.1 + 8.9 KB a row) |

Before the change a table cover was the original, 47-93 KB, in 1-2 ms on the API. After it, a table cover is 3.0-6.7 KB:
the first request makes it in 13-33 ms on the server (ten at once, two encoding); later ones take 0.8-6.4 ms on the
server and 3-18 ms alone through the Vite dev server (a browser burst of ten through Vite: 33-106 ms). A 640 px
variant takes 68-237 ms to make. A recommendation cover's first view waited 2.1-2.4 s for Open Library and
archive.org, later ones about 1 ms on the server; the page itself never asks Open Library. A phone at 3x picks the
640 px file for a grid tile (about 110 px wide): 23-56 KB.
