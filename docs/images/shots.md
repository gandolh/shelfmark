# README images

How each image was made, so the next refresh is a re-run. Re-take an image
when the screen it shows changes.

All of them come from `npm run dev` on a scratch `DATA_DIR`, signed in as a made-up `demo` account and filled by
[demo-seed.mjs](demo-seed.mjs). The books are classics; the shelves, prices, dates and notes are invented. No book has a
cover file, so every cover is the one the app draws from the title and author, and no publisher's artwork appears.

| File | Shows | How to reach that state | Viewport | Taken |
|---|---|---|---|---|
| hero.webp | Library, Covers view, the newest ten of 27 books | Fresh seed, sign in, sort by Year in the table, then press Covers (a radio in the header card) | 1280×860 @2x | 2026-12-25 |
| library-table.webp | Table sorted by year, three rows ticked for a bulk edit | The Library opens in Table. Press the Year header, tick the first three rows (their boxes are named "Select “title”"); the bulk actions replace the toolbar | 1280×860 @2x | 2026-12-25 |
| book-page.webp | The book page for Enigma Otiliei | Press Enigma Otiliei in the table | 1280×860 @2x | 2026-12-25 |
| phone-search.webp | Search for `padurea` finding Pădurea spânzuraților | Type `padurea` in the search box | iPhone 14 (390×664 @3x) | 2026-12-25 |
| phone-add.webp | Add a book after a lookup that found nothing | Add a book, Type ISBN, `9789730000009` (a made-up ISBN with a valid check digit), Look up, wait 20 s, scroll back to the top. The machine could reach none of the catalogs, so the note says they didn't answer | iPhone 14 | 2026-12-25 |

## Not taken

- **The camera scanner.** The headless browser has no camera, so Scan only
  says "No camera found". Try it on a phone with `npm run dev:https`.
- **The "Already in your library" card.** Typing a seeded ISBN shows it, but
  the lookup behind it also fetches that edition's real cover from Open
  Library, which is the publisher's artwork. Leave it out.

## Demo data

1. Use a checkout with no `.env`, or with a copy of `.env.example`, so no Ward
   values or Google key are read. Set `CIP_REFRESH=off` to skip the weekly
   fetch of the national library's lists.
2. Create the account with the password only in the environment, then start
   the app on a scratch data folder:

   ```bash
   export DATA_DIR=/tmp/shelfmark-demo
   read -rs -p 'Demo password: ' SHELFMARK_PASSWORD && export SHELFMARK_PASSWORD
   SEED_USERNAME=demo SEED_PASSWORD="$SHELFMARK_PASSWORD" npm run seed -w @shelfmark/server
   npm run dev
   ```

3. From another terminal, with the same `SHELFMARK_PASSWORD`:

   ```bash
   SHELFMARK_USER=demo node docs/images/demo-seed.mjs
   ```

   It adds 27 books through `POST /api/books`: fifteen Romanian ones entered
   by hand with no ISBN, and twelve English ones with the ISBN of a Penguin
   Classics edition. It touches no external service.

## Capture method

A Playwright script outside the repo, in Chromium: one 1280×860 @2x context for the desktop and the `iPhone 14` device
for the phone, time zone Europe/Bucharest. It signs in through the login page once per context, waits for
`document.fonts.ready` and moves the pointer to the corner before each picture. Then
`ffmpeg -i in.png -c:v libwebp -quality 82 out.webp`.
