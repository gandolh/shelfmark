# Log

## [2026-10-14] ingest | Corpus bootstrapped with the feature research

The owner asked for an app that catalogs their physical books: scan an ISBN or
barcode, save to SQLite, a sortable table with a filter on any column, export
to Excel/CSV, a PWA on React + Fastify + SQLite. Research covered comparable
apps (Libib, BookBuddy, CLZ Books, LibraryThing), live tests of Open Library,
Google Books and the BNR catalog, browser barcode support and the iOS PWA
camera bugs, and current npm versions. Filed as
[wiki/features.md](wiki/features.md), [wiki/metadata-lookup.md](wiki/metadata-lookup.md),
[wiki/scanning.md](wiki/scanning.md), [wiki/library-table.md](wiki/library-table.md),
[wiki/export.md](wiki/export.md), [wiki/data-model.md](wiki/data-model.md) and
[wiki/architecture.md](wiki/architecture.md); two decisions locked from the
owner's own framing; 21 todos captured by tier. Main finding: Open Library
found 23/25 English ISBNs but only 5/25 and 3/25 Romanian ones, and keyless
Google Books calls fail with 429.

## [2026-10-14] decision | One user, on the VPS, English interface; PRODUCT.md written

The owner answered the impeccable init interview: Shelfmark is for the owner
alone, deployed on the VPS like Satchel with its own login and Sign in with
Ward, with an English interface. Recorded in
[wiki/decisions.md](wiki/decisions.md); the two questions left
[wiki/open-questions.md](wiki/open-questions.md). `PRODUCT.md` at the repo root
is impeccable's product record for the design work. Direction round seeded
(`ac946dc9`); mock-ups go to the owner on the design canvas.

## [2026-10-14] decision | UI chosen: the familiar table app, Covers variant

Impeccable direction round (seed `ac946dc9`) on the design canvas: Dictionary,
Ledger, Departures and the standard; the owner chose the standard. Then three
light variants calibrated with design-md-library (Calm after Notion, Grid after
Airtable, Covers after Apple's own apps); the owner chose Covers. The owner
also cut navigation to Library and Add a book (no Loans tab, account items in
a menu instead of Settings) and asked for a light theme. New page
[wiki/design.md](wiki/design.md); two entries in
[wiki/decisions.md](wiki/decisions.md); loans moved to an open question;
`PRODUCT.md` brand commitments updated.

## [2026-10-14] decision | One row per copy, no loans, a wishlist, the Google key; name kept

The owner answered the open questions: one row per physical copy; loans
dropped entirely (the loans todo is deleted); the wishlist is wanted (moved to
v1.x as a second collection inside Library); the name stays Shelfmark (over
Armarium, Alcove and Keep). The Google Books key was accepted on condition
that no free service covers Romanian books, so that was measured first: 40
ISBNs from each of the March 2019 and April 2026 CIP bibliographies against
Open Library, K10plus, BnF, DNB and the Library of Congress found 5/40 and
1/40 at best, and the national library's CIP catalog sits behind a CAPTCHA.
Recorded in [wiki/decisions.md](wiki/decisions.md) and
[wiki/metadata-lookup.md](wiki/metadata-lookup.md); new
[wiki/glossary.md](wiki/glossary.md) (book, collection, shelf, status, lookup,
draft, CIP; the `location` column is now `shelf`); new later todo
cip-bibliography-index.

## [2026-10-14] ingest | No existing list to import

The owner has no spreadsheet, Goodreads or Libib list, so CSV import stays in
v1.x and every book enters by scan, ISBN or hand. No open questions remain.

## [2026-10-14] todo | Briefs 01-14 filed for v1, in six waves

Fourteen briefs in `briefs/todo/`: scaffold; store and API; ISBN utilities;
app shell and tokens; lookup and covers; camera scanner; accounts; Library
page; Add a book page; book page; export and backup; PWA; impeccable's design
finish and DESIGN.md; deploy. Eleven v1 todos are marked promoted; the ISBN
utilities, app shell and design finish briefs had no todo. Writing them settled
two things, recorded in [wiki/decisions.md](wiki/decisions.md) and the data
model: covers live in SQLite (the backup is one `.db` file, no zip) and there
is no `isbn10` column. Ports fixed: dev 8808/5176, production 8796. Waves and
states in [wiki/status.md](wiki/status.md).

## [2026-10-15] build | Waves 1-3 built: briefs 01, 02, 03, 04, 05, 07

Built with `plan-split-dispatch`, one commit per brief on `main`, not pushed.
The remote is the GitHub repo `<owner>/shelfmark` (set 2026-10-14). Gate
between waves: typecheck, lint, tests (280 after wave 3), build. Rulings worth
keeping:

- Dependencies are installed by the controller before a wave, never by
  parallel agents, so two `npm install`s never race on the lockfile.
- Brief 05's SSRF allowlist also accepts `archive.org` and
  `iaNNNNNN.us.archive.org`, as redirect targets only: every Open Library
  cover redirects there, so the brief's three hosts alone would refuse them all.
- Brief 07's `.wasm` is a `?url` import, not a copy step in `vite.config.ts`;
  it reaches the build once a production page imports the scanner (brief 09).
  `zxing-wasm` 3.1.3 is now a direct dependency so it can't drift from the
  ponyfill.
- Wave 4 runs as 08 and 09 first, then 06 alone: 06 puts every route behind a
  session, and the page agents' live checks would start failing midway.
- The design canvas (claude.ai artifact) could not be read after the session
  restarted under another account; its Covers artboards were transcribed for
  the page agents from an earlier read.
- Owner checks waiting: the scanner on an Android phone and an iPhone (steps in
  brief 07's outcome); the Google
  measurement once `GOOGLE_BOOKS_API_KEY` is in `.env`.

## [2026-10-15] build | Wave 4 built: briefs 08, 09, then 06

The Library page and the Add a book page were built side by side, then
accounts alone; 465 tests after the wave. Rulings:

- Brief 09 moved "Found in Open Library" under the meta line, against the
  Calm-Add mock-up, after impeccable's finish reviewer called it a kicker.
  The Covers world redraws that artboard anyway.
- Brief 06 vendors Ward's library twice (`server/vendor/ward`,
  `web/vendor/ward` for the React hooks), as Satchel does, and rewrites
  `Origin` in the Vite dev proxy for `npm run dev:https` on a phone, because
  the library's login compares `Origin` to the fixed PUBLIC_ORIGIN inside the
  vendored bundle. Production has no Vite.
- Satchel's seed has the same hidden-prompt bug Shelfmark's had (the
  `_writeToOutput` trick throws on Node 24's `readline/promises`); not fixed
  there.
- Shelfmark's entry in Ward's local `seed.mjs` and its README row are
  committed in `wzd_auth`. The live Ward round trip waits for Docker.

## [2026-10-15] build | Wave 5, the deploy and the review gate

Briefs 10, 11, 12 built side by side, then 14 (the deploy, prepared only;
committed in `vps-deploy` too). Then three review finders (server
security, web integration, conventions) and two fix rounds; 515 tests.

Fixed from the review: covers keyed by `Book.coverUpdatedAt` instead of an
in-memory version (a replaced cover stayed stale after a reload, and a
reused id showed a deleted book's cover); the book page's wishlist option
removed (the book vanished from the Library with no way back until the v1.x
wishlist); the scanner re-reading the book just saved; the Library stuck on
loading after a stray 401; a prototype key from Open Library poisoning a
cached draft; a 500 when a book is deleted mid cover download; the backup
copy left in WAL mode; cached covers kept after sign-out; the README's local
run missing the seed step. The server finder found the auth guard, the
SSRF guard, uploads and the backup sound under probes.

Accepted, not fixed (Minor): a CSV ISBN opens in Excel as a number (the XLSX
keeps it as text); `STATUS_LABELS`, `bookId` and the `AlertIcon`/`Icon`
wrappers exist in two places; `ManualForm` writes `aria-invalid="false"`;
comments still name brief numbers; the 513 kB main chunk (React and zod
dominate; lazy pages would save little); the auth library's 401 body is
`{ error: "unauthorized" }`, not the app's envelope; `refreshBooks` is
exported and unused; the 3,000-book timing test (best of three, 100 ms) can
still fail on a heavily loaded machine; every app in the estate shares one
origin, so script injected into another app passes the Origin check
(architectural). The vps-deploy constructs can't set cache headers for
`sw.js` and `index.html`; ETag revalidation covers it.

## [2026-10-15] build | Brief 13, the design finish; v1 built

impeccable's finish reviewer passed the app after one fix round of seven
items (phone toolbar, book page alignment, desktop Add switch, Year header,
offline notice, icon); `DESIGN.md` and `.impeccable/design.json` record the
built system. All 14 v1 briefs are in `briefs/done/`. Nothing is pushed or
deployed; [status.md](wiki/status.md) lists what waits on the owner. Left
open from the review for the owner to decide: whether the table's 46×69
placeholder should be a simpler mark, the desktop Add result's small cover,
and the not-found copy ("No match for …"), which came from the Grid-Add
mock-up and uses a word the glossary avoids.

## [2026-10-16] docs | README and docs/ to the readme-docs standard

The README is now a landing page: one-liner, the Covers view as the hero,
status, what it does and leaves out, four screenshots, how it works, run it
locally, layout, docs, license (none yet). New in `docs/`: `README.md` (the
index), `getting-started.md` (the README's old run section, the env vars, and
`npm run dev:https` for scanning from a phone), `architecture.md`, and
`images/` with `shots.md` and `demo-seed.mjs`; owner-setup now points at
getting-started for local development. The images come from a throwaway
clone with a made-up `demo` account and 27 classics with no cover files. The
scanner and the "Already in your library" card were not captured (no camera;
the card pulls the publisher's cover from Open Library). [status.md](wiki/status.md)
caught up: `main` is pushed, `wzd_auth`'s `55cf336` too, and
`vps-deploy` has no remote.

## [2026-10-17] research | Romanian lookups: Google misses, three library catalogs answer

The owner's Google key found none of the Romanian books they tried, e.g.
9786064031365. Google has no record of that ISBN, and its API was degraded
that day (503s; `isbn:` queries empty even for *The Hobbit*). Open Library
and the keyed Google run found 0 of 80 trade books from 2024 and 2026. The
book was in the February 2026 CIP list. Three library catalogs answer ISBN
searches over Z39.50 and found 33 of 40 trade books from 2012-2015. The owner
rejected scraping again, said yes to the CIP index, and asked that the Google
key be used as little as possible. Findings in
[metadata-lookup.md](wiki/metadata-lookup.md), new todo
z3950-library-source.

## [2026-10-17] plan | Briefs 15 and 16: library catalogs and the CIP index

The owner approved the lookup order (Open Library, three library catalogs,
the CIP index, then Google only when nothing has a title) and asked for the
plan in writing before any code. Recorded as a decision, two glossary terms
(*Library catalog*, *CIP index*) and two briefs. Rules from the owner: one
request at a time per server, a random 5-10 s pause between requests, every
answer cached, and the libraries' work acknowledged; no email to them for
now. Checked live before writing: one `@or` query covers the ISBN-13 and
ISBN-10, no library sends records with the search reply, and BCU Cluj sends
UNIMARC content labelled USMARC.

## [2026-10-17] build | Brief 15: the library catalogs

Built inline (no subagents). Lookups ask the Romanian Academy Library, BCU Cluj
and BCU Timișoara over Z39.50 after Open Library and before Google Books, and
each source is asked only while nothing has a title. Checked against the real
servers: three Romanian books found, Google never asked. BCU Timișoara
sometimes misses the 10 s deadline; that is an uncached error. 563 tests.
Outcome in brief 15.

## [2026-10-17] build | Brief 16: the CIP index

Built inline. The national library's CIP lists are now a lookup source after
the library catalogs, held in their own `cip.db` (a departure from the brief,
to keep the owner's backup small) and refreshed weekly at the polite pace.
Against the real site, two issues imported (2,951 and 3,000 records), and a
2026 book no library holds came from the index without asking Google. The
image build was checked once the owner started Docker: the same 3,000
records inside it, healthy. 610
tests. Outcome in brief 16.

## [2026-10-17] build | Brief 17: confirmed reads and live rescans

The owner reported that the camera sometimes reads wrong digits. They asked
for it to keep reading, so that repositioning the book corrects the result,
at a slow pace that doesn't feel laggy (they suggested about 2 s). Built
inline after the brief was written:

- A code fires once two reads agree, which filters out the misreads the
  check digit misses.
- It stays quiet while in view.
- A result sheet the camera opened stays loose until the owner touches it,
  and a different ISBN replaces it.
- The pace is 250 ms looking, 1 s watching, and 150 ms to confirm. 1 s
  rather than 2 s, so a correction lands in about a second.

Checked in headless Chrome with a fake camera. 629 tests. Outcome in
brief 17.

## [2026-10-17] build | Brief 18: one lookup per ISBN

The owner asked for no outside calls when an ISBN is the same as before, and
for the ISBNs tried to be kept, with a debounce. The server's lookup cache
already answers a repeated ISBN with no outside call. Three gaps remained:

- Two lookups of one ISBN at the same time: the server now runs one per ISBN.
- A camera lookup sent the moment its ISBN was confirmed: it now waits 600
  ms first, so a corrected misread is never sent.
- A request even for an answer the page just had: the Add page now keeps
  each visit's answers.

The browser check found the scanner skipping reads during the settle; that
is fixed. 639 tests. Outcome in brief 18.

## [2026-10-18] decision + build | Brief 19: scan on a press

The owner asked for a button instead of automatic scanning: the read and the
lookup only on a press. Recorded as the decision "The camera reads only on a
press". The camera still shows, so the owner can aim. *Scan the barcode*
reads until two reads agree, for up to 3 s; "No barcode read" after that,
with nothing sent.

This undoes brief 17's replaceable result and read pace, and brief 18's
600 ms wait. Kept from them: two agreeing reads, the page's memo, and one
lookup per ISBN on the server. The glossary drops *Loose sheet*. Checked in
headless Chrome with a fake camera: no reads between presses, two reads and
one lookup per press. 624 tests. Outcome in
brief 19.

## [2026-10-18] revisit + build | Brief 20: the first read wins

The owner said a press doesn't need two agreeing reads: if the ISBN looks
wrong, they press again. A press now takes the first code it reads, and the
ISBN still wins over a sticker. The decision "The camera reads only on a
press" is updated to match. 618 tests. Outcome in
brief 20.

## [2026-10-20] todo | Brief 21: read until the ISBN, and a sharper camera

The owner reported that a press often reads nothing, while the old
continuous scanner read well. The likely cause is brief 19's 3 s window: on
a real phone the tap moves the camera, and it refocuses. They asked for a
press that reads until it finds the ISBN, then stops. They also asked
whether the soft picture is Shelfmark's or the browser's. The research is in
[scanning.md](wiki/scanning.md), "Camera quality": we ask for only 1280×720,
with no focus or zoom; iPhones switch lenses by themselves near a book;
Chrome on Android lets a page set focus and zoom. Brief 21 drops the 3 s
deadline, adds *Stop reading* and a 60 s limit, asks for 1080p, adds focus
and a 2× zoom where the camera offers them, and adds a `?camera` readout so
the owner's phone can settle the question. Spec in
brief 21.

## [2026-10-21] revisit + build | Brief 21: read until the ISBN, and a sharper camera

A press of *Scan the barcode* now reads until it reads a code, with no 3 s
deadline. While it reads, the button says *Stop reading*. A minute with
nothing read stops it, for the battery, with "Nothing read for a minute". A
sticker read first now waits 1 s for an ISBN, not 450 ms. The decision "The
camera reads only on a press" is updated: its "for at most 3 s" is gone.

The camera now asks for 1920×1080, sets continuous focus when the camera
lists it, and shows a 1× / 2× zoom chip (starting at 2×) when the camera
zooms to 2. `?camera` on the Add page shows the camera's numbers, for the
owner's phone to settle whether the soft picture is the stream or the lens.

Checked in headless Chrome with a fake camera: a press over a blank picture
read the book at about 8 s and sent one lookup; *Stop reading* stopped the
reads; a blank-only camera stopped at 60 s. 633 tests. Outcome in
brief 21.

## [2026-10-23] todo | Brief 22 filed: Base UI for the widgets

The owner asked for Base UI in the apps that still hand-build their widgets.
Brief 22 moves the menu, the Filter and
Columns panels, Change password, the Add tabs, the segmented control and two
disclosures to Base UI. TanStack Table and the native inputs stay.

## [2026-10-23] done | Brief 22: Base UI for the widgets

Brief 22 is built. The menus, the
Filter/Columns panels (a modal Popover on the desktop, a Dialog sheet on a
phone), Change password, the mode tabs, the segmented controls and Change
cover are on Base UI.

Four things needed code:

- Done is the popover's close part, which Base UI requires before it traps
  focus;
- menu items run from `finalFocus`;
- mode tabs don't take focus on a mouse press;
- an Esc a control already used is left alone.

The re-lookup stays a plain button. Checked: 633 tests, typecheck, lint,
build (+56 kB gzip), and before/after shots at 1440 and 390 px. The decision
is in [decisions.md](wiki/decisions.md).

## [2026-10-23] todo | Briefs 23–28: the v1.x todos

All six v1.x todos are now briefs, one wave each, in this order:
23 the wishlist as Owned / Wishlist tabs and "I bought
it" (the `collection` column and `wishlisted` lookups already exist);
24 an IndexedDB copy of the owned ISBNs answers
a scan with no signal; 25 offline scans wait and
are looked up one at a time when back online, through the server's queues;
26 row selection and one `POST /api/books/bulk`
transaction; 27 named views stored on the server;
28 CSV import with encoding detection, from the account
menu, lookups only for ISBN-only rows. The three "later" todos wait on the owner: the
stats page needs a home that keeps "Two places only", the CIP photo needs OCR or Claude
chosen, and the Atrium link needs a shape.

## [2026-10-23] decision | Stats open from the account menu; brief 29

Asked where stats should live under "Two places only", the owner chose an item in the
account menu, over a button over the Library table or a third tab. The rule stands.
Brief 29 counts owned books in the browser, with no server
route, and links each count to Library with that filter.

## [2026-10-23] decision | The CIP photo is read by OCR in the browser; brief 30

Asked what reads a photo of a book's CIP block, the owner chose Tesseract in the browser,
over Claude on the server or dropping the feature: free, private and offline. Brief 30
moves `readDescription` from the CIP list parser into `shared/` so the browser reads the
OCR text with the same tested code, and serves Tesseract and its Romanian data from the
app's own origin.

## [2026-10-23] decision | Revisit: no Atrium link; the apps stay independent

The owner dropped the Atrium link todo: Shelfmark and Atrium are independent products for
now, and may be merged once both are mature, when the owner says so. "Physical books only"
in [decisions.md](wiki/decisions.md) no longer allows a link to an Atrium copy, and
features.md lists it under Out. No todos are left.

## [2026-10-23] done | Brief 23, the wishlist

Library got Owned / Wishlist tabs, the scan sheet "Add to wishlist" and "I bought it" (scan
sheet and book page, one PATCH to owned with a shelf and today's `acquiredOn`). No migration.
Brief 23 has the outcome; features.md, library-table.md,
data-model.md and design.md caught up.

## [2026-10-23] done | Brief 24, offline "do I own this?"

The page keeps `{ isbn13, title, shelf, collection }` for every book in IndexedDB, rewritten
whole whenever the library list loads or changes, and a scan whose lookup gets no answer
(a `network` error) is answered from it: already on a shelf, on the wishlist, or not in the
library, as of the copy's date, said plainly to be the offline answer. Sign out clears it.
The service worker and the server are untouched. Brief 24
has the outcome; features.md and scanning.md caught up.

## [2026-10-23] done | Brief 25, offline scan queue

An offline scan of a book not in the copy can be queued ("Look it up later", with a shelf) in
a second IndexedDB store; the queue survives a reload and shows as "Waiting to look up (N)"
on Add a book. Online (app start and the `online` event) the ISBNs are looked up one at a
time through `POST /api/lookup`, and each opens as the usual sheet to confirm; nothing found
opens the by-hand form with the ISBN filled. Sign out clears it. The service worker, the
server and `books/store.ts` are untouched. Brief 25
has the outcome; features.md and scanning.md caught up.

## [2026-10-23] done | Brief 28, CSV import

"Import a CSV" in the account menu opens an import screen (route `import`, under Library; not a
third place). The file's encoding is detected (UTF-8, then windows-1250, then windows-1252,
UTF-16 by its mark) and named; Goodreads, LibraryThing, Libib and Shelfmark-export headers map
themselves, any other file gets a mapping step. The preview flags rows already in the library,
repeated, with an invalid ISBN or needing a lookup, and rows can be unticked. Optional lookups
run one at a time with a Stop button; ticked rows are saved one `POST /api/books` at a time into
Owned or Wishlist, with saved / skipped / failed counts. No server change, no new dependency.
Brief 28 has the outcome; features.md and import.md caught up.

## [2026-10-23] done | Brief 29, Stats

"Stats" in the account menu opens a stats screen (route `stats`, under Library; not a third
place). Owned books only, counted in the browser: totals, ranked top-10 lists of authors,
languages, shelves (by room), status and decades, and money spent per year per currency with a
footnote for books missing a price or date. Each count sets one Library filter through the
existing `setFilter` and opens Library on Owned; no change to `web/src/library/`. No server
change. Brief 29 has the outcome; features.md caught up.

## [2026-10-23] done | Brief 27: saved views

Named views of the Library (tab, filters, sort, columns) stored on the server in
`saved_views` (migration 3) behind `/api/views`, applied from a Views menu.
Brief 27 has the outcome. Built in a worktree and
cherry-picked as `2b422c7`. Gates on its base: typecheck, lint, build, 778 tests (the
"3,000 books in under 100 ms" timing test flakes under load and passed alone).

## [2026-10-23] resume | Paused for quota: briefs 26 and 30 left

Done today: 23 wishlist, 24 offline owned check, 25 offline scan queue, 27 saved views,
28 CSV import, 29 stats (all committed on `main`, not deployed).

**In the working tree, uncommitted: brief 30 (CIP photo), stopped mid-way.** The parser
move is done and green: `readDescription`, `romanian` and the ISBN pattern now live in
`shared/src/cip.ts` (exported as `cip` from `shared/src/index.ts`), the server imports
them back, `shared/src/cip.test.ts` is new. `web/package.json` and `package-lock.json`
were being changed for Tesseract.js when it stopped: check them before going on. Left:
the OCR worker in `web/src/ocr/`, serving Tesseract and the `ron` data from the app, the
service worker's runtime cache, the button on the manual form, fixtures, closeout.

**Not started: brief 26 (bulk edit).** Its agent was stopped before writing anything.
Run it on top of brief 27; its prompt should carry 27's Toolbar / LibraryPage layout
(Views after the Table/Covers control on the desktop; on a phone at the end of the tabs
row) and say not to add the checkbox column to `LIBRARY_COLUMN_IDS`.

**Wiki folds owed for 27:** `data-model.md` (the `saved_views` table, why `name_key`),
`library-table.md` ("Layout memory": views are on the server now; where the menu sits),
`features.md` (saved views shipped), and one line in `export.md` (the backup includes
views). Root `DESIGN.md`'s toolbar lines need the phone placement.

**Review owed** for 23–30 once 26 and 30 land: no browser walk yet for the wishlist sheet,
the offline answers and queue (IndexedDB never ran in a browser), CSV import or stats.
Known small items: the filter panel and column picker still list the wishlist-hidden
columns; a stale comment in `web/src/library/columns.ts`; `conflict: 409` belongs in
`server/src/errors.ts`; the timing test in `server/src/routes/books.test.ts` flakes under
load; status.md's "waves run one at a time" line is out of date (pairs ran in parallel).

## [2026-10-23] done | Brief 30: reading the CIP block from a photo

"Read the CIP block" on the by-hand form: a photo of the copyright page (a box around the
block optional), Tesseract.js 7.0.0 with the `ron` data in a worker, the description found in
the OCR text and read with the list parser, now in `shared/src/cip.ts`. It fills only empty
fields and marks them to check; the OCR text stays under a disclosure to fix and fill again,
or to copy when there is no "Descrierea CIP" heading. Every Tesseract file is served from the
app under `ocr/<name>-<hash>/` (no CDN), not precached, and cached by the service worker on
first use: 4.8 MB a device. Sauvola thresholds, since the default lost words under a shadow.
Brief 30 has the outcome, [cip-photo.md](wiki/cip-photo.md)
the detail; features.md, scanning.md, metadata-lookup.md and the glossary caught up.

Gates: typecheck, lint, build, 800 tests (the "3,000 books in under 100 ms" timing test
failed under the full run and passed alone). Owed to the review: real camera photos for the
fixtures (the five are renders of real descriptions), a phone walk (iOS Safari: the photo
input, the box drag, whether its service worker serves the Tesseract worker's requests
offline), and the network panel during a read.

## [2026-10-23] done | Brief 26: bulk edit from the table

Select rows (a box per row and a header box over the rows on show; a long press in the
covers), then move them to a shelf, set their status, add or remove tags, or delete them,
from a bulk bar that stands in for the toolbar until Clear. Each change is one
`POST /api/books/bulk` transaction; an unknown id is a `400` and nothing changes; a shelf
change skips wishlist books and says how many. Brief 26 has
the outcome. Built in a worktree on branch `brief-26` from `6ae6a2e`, code commit `fe7d22a`,
cherry-picked onto `main` as `f6ed569`. Gates: typecheck, lint, build, 818 tests (the
"3,000 books in under 100 ms" timing test flaked under load and passed alone).

The wiki folds owed for brief 27 are in: `data-model.md` (`saved_views`, why `name_key`),
`library-table.md` (layout memory, where Views sits, plus selection and the bulk bar),
`features.md` (saved views and bulk edit shipped), `export.md` (the backup holds views;
`backup.ts` copies the whole database). Root `DESIGN.md` has Views on both layouts, the
Owned / Wishlist tabs (its "not built" line was stale) and the bulk bar. Still owed: the
browser walk for 26 (both layouts, the long press on a real phone), with the review of 23–30.

## [2026-10-23] review | Briefs 23–30, in the browser

Walked on the dev server with a scratch database and a throwaway account (desktop
1280 px and phone 390 px, headless Chrome): CSV import (a 40-row Goodreads file, all
saved), stats (counts and the "no price or date" footnote), bulk edit (tags matched
case-insensitively and added once; a search-scoped select-all moved only the 7 rows on
show; delete named the count and said there is no undo; a simulated long press on a
cover selected it on the phone and the bar turned into Actions and Clear), the CIP
reader on a fixture photo (all five fields filled and marked), the offline answer
("Already on Hall · A1" from IndexedDB with the network off), the scan queue (queued
offline, looked up by itself on reconnect), and "I bought it" on a wishlist book.
Merged `main` passed typecheck, lint, build and 838 of 839 tests; the timing test
failed under load and passed alone (852 ms of test time).

Fixed in the review: the Filter panel, its sort list and the column picker no longer
list the four columns a wishlist book never fills; `conflict: 409` is in
`server/src/errors.ts` and the views route throws it; the Move and Remove tags dialogs'
counts are heard as "Bedroom · B1, 5 books" and "signed, on all"; the queue's line
says "Ready to confirm (N)" once every scan is answered; a stale comment in
`columns.ts`; status.md's waves line. Two todos filed:
[bulk-bar-stays-in-view](todos/bulk-bar-stays-in-view.md) (the bar scrolls off when
ticking rows further down) and subtitle-on-the-by-hand-form.

Still owed, needing a real phone or the owner: the long press with iOS and Android's
own menus, the photo picker and box drag, real camera photos for the CIP fixtures,
whether iOS Safari's service worker answers the Tesseract worker's requests offline,
and the timing test that fails under a parallel load.

## [2026-10-23] decision | The bulk bar stays put; the subtitle gets a field

Asked about the review's two todos. The bulk bar keeps scrolling with the page:
the owner chose that over pinning it under the top bar, or in place of the phone's
bottom nav, and the todo [bulk-bar-stays-in-view](todos/bulk-bar-stays-in-view.md) is
dropped. The subtitle gets an optional field under Title on the by-hand form, filled
from the CIP block and marked to check, over saving it unseen or leaving it to Edit:
brief 31. Writing it found that a
lookup draft's subtitle is today saved as a hidden detail from "Edit details", so 31
moves it into the field as well.

## [2026-10-23] done | Brief 31: a subtitle field on the by-hand form

An optional Subtitle field under Title on the by-hand form. "Read the CIP block" fills and
marks it like the others, and "Edit details" on a found book shows the draft's subtitle in it
instead of saving it unseen. On the way, the reader takes an author's name off the end of the
title part when the OCR lost the " / " before it (fixture `2-popa`). Checked with typecheck,
lint, build, 840 tests and a browser read of `2-popa.jpg` at 390 px; the saved book had the
subtitle. Brief 31. Built inline.

The timing test passed in the full run on an idle machine (load 0.64): its earlier failures
came from the trips agent building alongside, so it stays as it is.

## [2026-10-24] done | Brief 32: change the username

The owner asked for a way to change their username. The vendored ward-auth had no
rename, so the owner chose to put it in the library rather than have Shelfmark write
`auth_users` itself. It was built in `wzd_auth` as ward-auth 0.4.0 (its brief 37,
commit `22251c4`), then re-vendored here. "Change username" now sits at the top of
the account menu with the signed-in name as its detail. It opens a one-field dialog
in the shell it now shares with Change password (`account/AccountDialog.tsx`). The
id and every session stay. On the way, both dialogs' Done buttons got focus, which
had fallen to the panel after a save. owner-setup says to give the seed the new name
after a rename, since the seed matches by name. Checked: typecheck, lint, build,
tests, and a browser walk at 1280 and 390 px on a scratch database.
Brief 32. Built inline.

## [2026-10-24] decision | Only lightweight tests

The owner asked to drop the heavy tests and keep the lightweight ones, then chose
to drop every test that boots the app: `app.test.ts`, `seed.test.ts`, the route
tests for books, covers, lookup, views and backup, and their harness
`testing/testApp.ts`. They held about 130 tests and 36 of the suite's 39 seconds.
The 3,000-book timing test among them had failed twice that day under load and
passed alone. `npm test` now runs 715 tests in about 3 s. Rejected: dropping only
the timing and seed tests, and an opt-in `test:heavy` script. The routes, the
guard, sign-in and the seed are now checked by hand.
[decisions.md](wiki/decisions.md) has the entry.

## [2026-10-24] deploy | Briefs 15–32 live

The owner deployed. The deploy mirrors the local tree, so the commits not yet
pushed went too. Checked read-only over SSH: the API container restarted
healthy with ward-auth 0.4.0, and the current web release has Change username.
The new container's first CIP refresh found 82 issues on the site and 0 to
import, so the index on the data volume is complete. From inside the container,
all three libraries accepted a connection on port 9991: the Academy in 168 ms,
BCU Cluj in 134 ms, and BCU Timișoara in 5.2 s, against the lookup's 10 s per
library. The in-app lookup of `9786068044873` and the phone checks stay with the
owner.

## [2026-10-31] maintenance | README: deployed, the v1.x features, and new images

A README refresh pass with the readme-docs standard. The README still said version 1 was not deployed and described the library as it was on 2026-10-16. It now says briefs 15-32 went live on 2026-10-24 and lists what briefs 23-31 added: saved views, bulk edits from the table, the wishlist, CSV import, stats, the offline "do I own this?" check, queued offline scans, and reading the CIP block from a photo. All five images were taken again from `docs/images/demo-seed.mjs` on a scratch `DATA_DIR`. The table shot now shows three rows ticked and the bulk-edit bar instead of the Export menu, and the add-a-book shot shows the CIP offer; the catalogs were unreachable from the workspace, so its note says they didn't answer. Checked: `npm ci`, the seed, `npm run dev` on port 5176 and the demo seed. `shots.md` records the Playwright capture.

## [2026-11-02] maintenance | Briefs reset

Part of an estate-wide reset. The thirty-one done briefs and the superseded
17 are folded into the wiki and deleted, with the twenty-three todos they were
promoted from; the two dropped todos (the Atrium link, the pinned bulk bar)
stay as the record of those calls. Brief numbering restarts at 01. The old
briefs read like the grilling that fed the first corpus. The last commit that
held them is `ad0fb1a`: read one with
`git show ad0fb1a:corpus/briefs/done/21-read-until-found.md`. Brief numbers in
the entries above refer to that set.

New page: [overlays.md](wiki/overlays.md), the Base UI move. The other pages
cite dates instead of brief numbers. [status.md](wiki/status.md) is a per-area
snapshot; the phone checks on the scanner and the camera readout, which lived
only in old outcome notes, are now in its "Next (owner)". Code comments no
longer cite brief numbers.


## [2026-11-02] todo | Brief 01 — Pages in the Library

The owner asked for pagination on the books. [Brief 01](briefs/done/01-library-pages.md)
pages the Library in the browser, over the list the client already holds; the
server and the books store are unchanged, since server-side paging stays
rejected ([library-table.md](wiki/library-table.md)). 50 books per page by
default (25 to 200, a pref per layout), the page kept for the session beside
the filters, and the header's box and ", N not shown" keep today's meaning.
That last call is the one to confirm when the brief is grilled.

## [2026-11-02] build | Brief 01 — Pages in the Library

[Brief 01](briefs/done/01-library-pages.md) built in `1a9f484`, on local
`main`, not deployed. The table and the covers show one page of the list the
client holds, 50 by default, with a pager under it; the server and the books
store are unchanged. The page is kept with the tab, search, filters, sort and
size it was turned on, and forgotten when any of them changes. The header's
box and the export still cover every page; whether the box should tick only
the page is the owner's call, not grilled. The pager stays (range and "Per
page" only) when a size over 50 puts more than 50 books on one page, so the
size can go back down. A focus bug at the page's edge was fixed on the way.
Checked with the typecheck, lint, 70 unit tests and a browser walk on a
scratch database, desktop and a Pixel 7 profile. [library-table.md](wiki/library-table.md),
[export.md](wiki/export.md), [design.md](wiki/design.md), `DESIGN.md` and
[status.md](wiki/status.md) say what was built.

## [2026-11-04] todo | Briefs 02 and 03 — the Library after a look at it live

The owner looked at the live Library (a 1920 px desktop screenshot of 665
books, and Covers' "Filter and sort" sheet on the phone) and settled two
briefs in a grill. [Brief 02](briefs/done/02-library-page-and-width.md): 10,
25, 50 or 100 books a page, 10 by default; the header's tick box ticks the
page, with a Gmail-style line offering every page, and a bulk change never
reaches a book off the page unless the owner chose "Select all"; the Library
fills the window on the desktop; its title row sits on a white card; and the
phone's sort picker that floated over the filter rows (two rules sharing
`.library-select`). [Brief 03](briefs/done/03-library-toolbar-groups.md):
the toolbar's buttons in groups instead of one row of identical pills; a
design step with alternatives first, then the owner's pick, then the build.

## [2026-11-04] build | Brief 02 — Ten a page, the page's tick box, the full width, a header card

[Brief 02](briefs/done/02-library-page-and-width.md) built on local `main`,
not deployed. "Per page" offers 10, 25, 50 and 100, 10 by default; a saved
200 reads as 10. The header's box ticks the page; a band above the list
offers every book ("Select all"), then Clear. A bulk change reaches only the
ticked books on the page unless the owner chose "Select all", and the
selection is let go when the page, the sort, a filter, the search, the tab,
the size or a saved view changes ("Select all" outlives a turn). That
reverses the 2026-10-23 rule that the selection survives filtering and
searching; whether it should outlive a filter again is in
[open-questions.md](wiki/open-questions.md). ", N not shown" is gone. The
Library fills the window on the desktop; its header sits on a white card
(edge to edge on a phone, so the toolbar row keeps its width). The phone's
sort picker floated over the filter rows because the table's tick-box
label shared `.library-select`; it is `.library-tick` now. Checked with the
typecheck, lint, 129 unit tests and a browser look on a scratch database
at 1920, 1280, 412, 390 and 360 px. [library-table.md](wiki/library-table.md),
[design.md](wiki/design.md), `DESIGN.md` and [status.md](wiki/status.md)
say what was built. The README images show the old header; a retake is
noted in `docs/images/shots.md`.

## [2026-11-04] design | Brief 03 — the toolbar's alternatives

[Brief 03](briefs/done/03-library-toolbar-groups.md)'s design step: four
groupings of the Library toolbar on the new header card, at desktop and
phone widths, with Shelfmark's tokens and made-up books, in one private
design canvas linked from the brief. A spaces the groups with dividers; B
joins Views, Filter and Columns in one button group; C splits the card
into a row of library actions (Export, Add a book) and a row of list
controls; D makes the tools quiet icon-and-text buttons with Add a book the
only filled control. Nothing is built; the brief stays in `todo/` until the
owner picks.

## [2026-11-04] build | Brief 03 — the toolbar in groups

The owner answered the same day. Toolbar: option A, changed: "A, with
Views/Filter/Columns moved to the end as icons like D; Add a book removed
since the top bar has it; Export in the account dropdown". Export: always
the whole library. Ticks: keep clearing on a sort, filter, search, tab
change and page turn, as built; the open question is closed.

[Brief 03](briefs/done/03-library-toolbar-groups.md) built on local `main`,
not deployed. The header card holds the Table / Covers switch, a hairline
rule, then Views, Filter and Columns as quiet icon-and-text buttons; on a
phone the row is the switch and "Filter and sort". Add a book and Export
left the card. The account menu gained an "Export library" section (Excel
or CSV, every book of both collections with a Collection column first);
the Library's Export menu and its filtered "This view" export are gone,
with the code only they used. Keeping both formats under one heading is a
call made beyond the owner's "one item"; it is in
[open-questions.md](wiki/open-questions.md). Checked with the typecheck,
lint, 140 unit tests and a browser look at 1920, 1280 and 390 px.
[design.md](wiki/design.md), `DESIGN.md`, [export.md](wiki/export.md),
[library-table.md](wiki/library-table.md), [features.md](wiki/features.md),
[status.md](wiki/status.md), the README and owner-setup say what changed.
Two done briefs got link fixes only: brief 02's link to brief 03, and brief
01's link to the removed `ExportMenu.tsx`, now plain text.

## [2026-11-04] decision | "Export library" keeps both formats

The owner answered the question brief 03 left: the account menu's "Export library" keeps its two
choices, Excel and CSV, rather than one row. CSV is what "Import a CSV" reads back. The question is
deleted from [open-questions.md](wiki/open-questions.md); [export.md](wiki/export.md) already
describes it as built.

## [2026-11-09] todo | Brief 04: book recommendations

The owner asked for a page of recommendations drawn from the library that
never repeats a book already in the database. Research for the brief:

- Open Library's search source: its sorts, and the series fields that make
  "next in a series" possible;
- the Romanian catalogs' author search;
- the hallucination record of language-model recommendations;
- lantern's suggestion scoring.

The defaults it builds:

- catalogs only;
- a refresh on a press;
- a third place in the navigation, which revisits "Two places only".

These wait on the owner's grilling on 2026-11-10. See the
[brief](briefs/done/04-wishlist-with-recommendations.md).

## [2026-11-10] todo | Briefs 05-08: the owner's estate calls of 2026-11-09 applied to Shelfmark

The owner decided on 2026-11-09, for every web app: Base UI 1.9.0 pinned
exactly, Tailwind v4 for the whole app, and the researched conventions
enforced in each repo. Four briefs, in order:

- [05 the house style and the quality harness](briefs/done/05-the-house-style-harness.md);
- [06 Base UI by the conventions](briefs/done/06-base-ui-by-the-conventions.md);
- [07 the web app to Tailwind](briefs/done/07-the-web-app-to-tailwind.md);
- [08 the server in the code structure](briefs/done/08-the-server-in-the-code-structure.md).

No bump brief: `web/package.json` pins 1.9.0 and the lockfile resolves 1.9.0.
Measured on a scratch copy (nothing in the repo changed). The numbers that
differ from the estate drafts:

- Prettier width 130 is the least churn: 391 lines in 98 files, and the 13
  JSON fixtures must be ignored.
- `no-non-null-assertion` finds 123 (the estate default assumed about 9).
- The provider's serializer throws on `savedViewSchema`'s transform
  (`shared/src/views.ts:174`), reproduced on zod 4.5.4 and provider 1.0.3.
- `tokens.css` has 86 properties (the draft said 98); 14 keyframes are 7
  distinct animations; the app is one CSS chunk, 76.7 kB raw, 13.4 kB gzip.
- `npm test` fails on a fresh checkout until `shared/dist` is built.

The defaults wait on the owner's grilling of 2026-11-10. Brief 04
(recommendations) is unchanged; whichever lands second adopts the first's
styling and layout.

## [2026-11-10] decision | Brief 04 rewritten as Wishlist; "Two places only" revisited; briefs 05-08 revised; brief 09 added

The owner's grilling of 2026-11-10 (Q36) changed brief 04. The third place in
the navigation is **Wishlist**; it takes the wishlist out of Library and holds
the wished-for books plus the recommendations, with an Add a book button. Where
the picks come from, in order: a spike on the owner's real library of TasteDive
and a small embedding model (all-MiniLM-L6-v2, about 23 MB, run in Node);
otherwise a download of the library with a prompt for Claude and an Import
button for the JSON it returns; and that path stays as a second source if the
spike works. The file is now
[04-wishlist-with-recommendations.md](briefs/done/04-wishlist-with-recommendations.md).

**Revisit:** [decisions.md](wiki/decisions.md) now says "Two places only" was
revisited on 2026-11-10: three places, Library, Add a book and Wishlist, for
the owner's request. The old entry stays. The wishlist wording elsewhere
(design.md, DESIGN.md, PRODUCT.md, import.md) changes when brief 04 is built.

Briefs 05-08 were revised to the owner's and the technical calls: house-style
vendored (05), Prettier width 120 with its one-off cost (628 lines in 140
files), `!` an error in source and a warning in tests, the 7 switch findings
to 0 with `considerDefaultExhaustiveForUnions`; Base UI by the conventions
(06) keeps the inline confirms and the two delete dialogs as dialogs, sets
`disablePointerDismissal` on form dialogs and drops the collection tabs the
Wishlist removes; Tailwind (07) gains the Light / Dark / System switch, moves
the 15 px root onto `body` and takes "close enough" parity; the server (08)
renames the entry and the Dockerfile `CMD` in one commit, keeps "nothing
boots the app" (tests without `inject()`), and puts the transform-free
saved-view output schema in the views feature. Order: 05, 04, 06, 07, 09, with
08 apart from 06 and 07. Brief 09, [a redesign with Hallmark, on the estate
board](briefs/done/09-a-redesign-with-hallmark-on-the-estate-board.md), covers
Library, Add a book, Wishlist and the rest.

## [2026-11-11] build | The house style and the quality harness

House-style 1.0.0 vendored, Prettier at 120 (one reformat commit, bundle compare: 142 files changed, 5 differ in minified output, all JSX text split by `{" "}` or hex lowercased in `tokens.css`; fixtures untouched), the two tsconfig flags added to the base file (not extended, because of the Dockerfile), the house ESLint config (0 errors, 85 warnings: 80 `!` in tests, 5 `process.env` reads), knip and dependency-cruiser in `check:conventions`, the two checkers `--warn-only` (base-ui 23 findings, structure 31 errors and 11 warnings), `pretest`, `check:fast`, the root `CLAUDE.md` and `.claude/rules/`. Measured: `npm run check` 43 s, `check:fast` 7 s warm with one changed file. Before: ESLint untyped, 0 findings; after the typed house rules: 123 `!` (43 source, 80 test), 9 type assertions, 2 misused promises, 1 floating promise, 3 vitest, 1 console, all fixed except the 80 test `!` warnings.

## [2026-11-11] build | Wishlist is a third place; recommendations by Claude import

Brief 04 built without its spike. Wishlist joins Library and Add a book (the "Two places only" entry in `decisions.md` keeps its 2026-10-14 text and carries the 2026-11-10 revisit, now marked built); the Library lost its Owned / Wishlist tabs, a saved Wishlist tab reads as Owned, and `/library?collection=wishlist` redirects. The Wishlist page shows the wished-for books, an Add a book button that saves into the wishlist (`/wishlist/add`), and Recommendations: download the library CSV, copy the prompt, import Claude's JSON. Each pick is checked in Open Library and never shown if not found; the dedup (ISBN, work key, title key, dismissal) runs on import and on every read. Migration 4 adds `recommendations`, `recommendation_dismissals` and `catalog_query_cache`. Not done: the TasteDive and embedding spike (needs the owner's library and judgment, filed as a todo), the profile and Refresh with it, and the capped title search for library books with no cached work key. Tests are unit tests with no network; the two Open Library answers are shaped from the documented fields, not recorded. Typecheck, lint, tests, build, conventions pass; no screenshots taken.

## [2026-11-11] build | Base UI by the conventions

Brief 06 built. Base UI is imported only under `ui/` folders (`web/src/components/ui/`, `web/src/library/ui/`): the `Dialog` wrapper (Escape guard, house initial focus, `Title`, no backdrop dismissal, `pending`) replaced three copies of one dialog, with `Menu`, `Tabs`, `Collapsible`, `ToggleGroup`, `Toast` and the Library `Panel`. The rating, shelf chips, torch and update prompt moved onto Base UI; the Wishlist's Claude import became a dialog; inline confirms, `<datalist>` and native controls stayed. `check-base-ui` reports 0 for rules 1, 2, 3, 9, 10, 11 and stays `--warn-only` for rule 5 (brief 07). The look is unchanged (before/after screenshots at 1280 and 390), except the Import panel. Web client only; deploy with `node cli.ts shelfmark deploy`.


## [2026-11-12] build | Table / Covers switch is a RadioGroup

The todo is closed. `SegmentedControl` (the Library's Table / Covers, the sort direction, the filter operators, Import's Save into) is on a new `RadioGroup` wrapper in `web/src/components/ui/`, per rule 16 of the base-ui skill: one Tab stop, arrows move and choose, one always chosen. Same look, styled on `data-checked`. `ToggleGroup` stays for the rating and the shelf chips.

## [2026-11-12] build | The web app to Tailwind, and the theme switch

Brief 07 built. All 13 stylesheets (5,473 lines) became utilities on their components; `web/src/styles/index.css` is the one stylesheet: `@theme` holds DESIGN.md's tokens in Tailwind's namespaces (the default scales cleared, 86 tokens plus `scrim`, `camera`, `camera-ink`, `accent-tint-hover`), seven `--animate-*`, and the page's defaults in `@layer base`. `cn()` (tailwind-merge told the theme's names, with a test) joins classes; `buttonClass()` is the one place for a button's look and `segmented.ts` for the segmented track. The 15 px moved to `body` and the four rem values became px. The Table / Covers switch (and every `SegmentedControl`) is a `RadioGroup` (the todo, closed). `check-base-ui` is strict at 0; the `better-tailwindcss` rules (unknown and deprecated classes, class order) are on as errors. The theme: every colour is `light-dark(light, dark)`, `data-theme` on `<html>` sets `color-scheme`, a boot script in `index.html` sets it before the first paint, the account menu's Theme item opens a `RadioGroup` dialog (the base-ui skill's rule 16 over the brief's guarded `ToggleGroup`), and `tokens.test.ts` checks text at 4.5:1 and parts at 3:1 over both sets. Decisions revisited in `decisions.md`; DESIGN.md's body names the new tokens and holds the dark table. Web client only; deploy with `node cli.ts shelfmark deploy`.

## [2026-11-12] build | The server in the house code structure

Brief 08 built on local `main`, one commit per step, by shelfmark-08. `server.ts` (was `index.ts`: the Dockerfile `CMD`, `start`, `dev` follow), `config.ts` as the only reader of the environment (`loadEnvFile`, `resolveDataDir`, `loadSeedConfig`; `n/no-process-env` is an error), `plugins/` (errors with a pure `mapError`, the JSON body parser, sign-in), `features/<name>/` for health, books, lookup (with the CIP index), covers, backup, views and recommendations (brief 04's, which the move map did not list), `lib/` for `ApiError` and `idParamsSchema`. The sign-in files moved in a commit of `git mv` and import paths only. Every route declares its schemas through `@fastify/type-provider-zod`; the cover image and the backup file are bytes and declare no response schema. zod went to 4.6.7; `fastify-plugin`, `close-with-grace` and the provider with its two peers are pinned.

**`check-structure`:** before 36 errors and 9 warnings (rule-1 1, rule-3 5, rule-6 30, rule-11 9); now strict, 0 errors, 9 warnings (rule-11, the web app's files) and 1 exception (the backup stream). dependency-cruiser: no cycle on the server or shared (an error there; the web app's two add-flow cycles stay a warning), and a deliberate import of `features/books/store.ts` from `features/covers/` fails it (exit 1).

**Before and after, 114 replies** (101 API replies and 13 sign-in ones: wrong password, unknown user, a bad body, the session in and out, a cross-origin and a same-origin login, the password route, logout and the dead cookie after it; all 13 byte-identical) through the built app on `inject()` against a scratch database (the demo seed run through a shim, plus edge rows: ratings 1 and 5, a wishlist book, unicode authors, a saved view with an odd stored state, covers by upload and by fetch, lookups over the recorded fixtures, an import job; no real database, and no Google Books call): 92 byte-identical, 10 the same JSON in another key order, 12 different, no field dropped. The 10 reordered are every reply that holds a book: the shared `bookSchema` lists `tags` before `hasCover`, `coverUpdatedAt` and the times, and zod writes keys in the schema's order. Nine of the 12 are a request with no body, whose message changed from "received undefined" to "received null". Three are validation before the id check: a bad body on a non-numeric id is now 400 where it was 404 (`PATCH /api/books/abc`, `PATCH /api/views/abc`, `POST /api/books/abc/cover/fetch`).

**`GET /api/books` on 3,000 books** (the serializer, in-process, median of 15 runs, three runs each): 24-25 ms before, 33-39 ms now, 2.26 MB.

**Strict responses:** one stored `created_at` in the old `YYYY-MM-DD HH:MM:SS` form made `GET /api/books` and that book answer 500 (the other books were fine). The app only writes `toISOString()` (no SQL default writes a time, and the shared schemas have not tightened since first deploy), so no such row should exist; `server/scripts/check-stored-replies.ts` runs a downloaded backup's books, views and recommendations through the schemas and prints the ids and fields that would answer 500, never the values. Proved on a scratch database with a stale book and view (exit 1, both named) and a clean one (exit 0). It is the owner's step before the deploy.

**Caught on review: a path computed from a file's own place.** `openlibrary.ts` reads `server/package.json` by `../../package.json` and falls back to `0.0.0`; one folder deeper it sent `Shelfmark/0.0.0` to every catalog and nothing failed (the old test only matched a version-shaped string). Fixed to `../../../package.json`, with a test that fails on the fallback. `grep import.meta.url` over the server finds no other.

**`connectionTimeout` is 130 s,** not the brief's 10 s: a lookup waits on up to four sources (8 s, then 10 s each with a 5-10 s pause between requests to one library) and is silent while it does.

Not run: `docker build` (local Docker gives an I/O error). The built `server/dist/server.js` ran on a real socket from a scratch folder, every setting pinned (config.ts loads the repo's `.env` by a fixed path; a pinned key wins): health 200, signed out 401, sign-in then the books, the views and a backup download 200, a bad body 400, SIGTERM exit 0 from the node PID in 0.03 s.

## [2026-11-13] decision | Redesign approved: "Covers, typeset"

The owner approved the redesign direction "Covers, typeset" (round 2) on the estate redesign board, with every question on the board standing as proposed. Brief 09's build step starts.

## [2026-11-13] build | The redesign, "Covers, typeset"

Brief 09 built on local `main`, one commit per step, by redesign-shelfmark: tokens, the shell, the Library, a book, Add a book, the other screens by token, Playwright checks, DESIGN.md and the decision. Web client only. See the brief's outcome note.

## [2026-11-13] build | A stop aborts the lookups in flight

Brief 10 (from the todo "A lookup in flight holds the shutdown"), built on local `main` by fix-shelfmark: a `preClose` hook aborts every outbound lookup, the Z39.50 sockets and the queues' pauses included; the route answers 503 and the close finishes at once. Server only, not deployed. The recommendations feature and the CIP refresh still have no signal.

## [2026-11-13] blocked | The recommendations spike waits on the owner

The owner (2026-11-13) keeps the TasteDive and embedding spike parked: it needs a copy of their library, a TasteDive key and their count of useful picks out of 10, so only they can run it. The todo moved to `todos/blocked/`.

## [2026-11-17] build | Each reader their own status and rating (server)

[Brief 11](briefs/done/11-each-reader-their-own-status-server.md), built on local `main`: migration 5 adds `readings`, moves every stored status and rating to the earliest-created owner account and drops the two columns from `books`, refusing when there is something to move and no owner. Book replies carry the caller's own `status` and `rating` and everyone else's in `readers`; writes touch only the caller's row. Server and shared; the web compiles unchanged until brief 12. Not deployed. The "One user" decision is revisited by "Each reader their own status and rating" ([decisions.md](wiki/decisions.md)): the owner's call of 2026-11-17, rejecting one shared status with the last setter's name. "Admin" in the brief is the `owner` role, Shelfmark's only one; the board asks the owner to confirm the account.

## [2026-11-17] build | Each reader their own status and rating (web)

[Brief 12](briefs/done/12-each-reader-their-own-status-web.md), built on local `main`: the book page says "Your status" and "Your rating" and lists every other reader under them, one line each; the Library gains a Readers column, on by default, that neither sorts nor filters; every status and rating control, filter and table header says it is yours. The export's headers follow the labels and the import reads both the new and the old. Web, plus `readers` in `LIBRARY_COLUMN_IDS`, so the server must be built from this commit before the web is deployed. Not deployed. The board asks whether a column a version adds should join a saved column order at its default place (today it goes last).

## [2026-11-17] done | Brief 13: name the account the old statuses go to

The owner has two accounts and uses the newer one, `acasa`, so migration 5's
default (the earliest-created owner) would have given their statuses to the
wrong one. `SHELFMARK_READINGS_TO` now names the account; a name with no
account stops the migration with nothing changed. vps-deploy passes the key
(`c28fdf7`) and the owner's local secrets file holds the value. `npm run check`
911 tests.

## [2026-11-19] done | Brief 14: linking and unlinking Ward ask for the password

Both vendored ward-auth copies went from 0.4.0 to 1.1.0 (checksums checked against the staged build). The account menu's Sign in with Ward item now opens a small password dialog for link and unlink, in place of acting at once; a refusal shows beside the field. A rename onto a look-alike is refused with `username_taken` (a server test). Crossed: 0.5.0 `usernameFor` (opt-in, unused), 0.6.0 migration 4 (ran by itself), 0.7.0 `returnTo` (opt-in, unused), 1.0.0 the password on link and unlink, 1.1.0 migration 5. Local `main`, not pushed, not deployed.

## [2026-11-19] done | Brief 15: a new column joins a saved order at its place

One merge, `mergeColumnOrder` (`web/src/library/prefs.ts`), on read: a column a stored order doesn't name goes after the nearest earlier default column already placed, first if none. Readers now follows Your status on a device saved before it. Web only. Local `main`, not pushed, not deployed.

## [2026-11-20] maintenance | The redesign's board page copied into the repo

The estate redesign board is a private canvas, so `design/estate-redesign/` now holds a copy of this app's page on it and the build behind it: the directions, the judges' and the controller's rulings, the critique, the token hand-off, the board's notes, the owner's decisions, the proposed screens (as HTML with renders, or as the board's own artboard sources), and today's shots from before the redesign. It is the design record of brief 09, which built it; its README says what each file is. Prettier and the Docker build skip the folder.

## [2026-11-23] build | Brief 16: Similar books from Shelfmark's own model

The owner asked to try all-MiniLM-L6-v2 through transformers.js, kept as an option in the UI, with the Recommendations part redone. Measured first in throwaway containers: transformers.js 4.3.2 fails to import on `node:24-alpine` (onnxruntime-node's Linux binaries need glibc) and works on `node:24-trixie-slim` (23 MB q8 model, 600 texts in 3 to 6 s, about 230 MB peak, 200 MB kept after `dispose()`). So the server runs the model in a child process per refresh, and the runtime image moved to Debian slim (278 MB to 488 MB; foreign binaries, onnxruntime-web's wasm and maps pruned; the CUDA postinstall denied in `allowScripts`; `MALLOC_ARENA_MAX=2` after the API grew 60 to 190 MB of native memory over a refresh's searches). The first real run on the demo library returned the library's own books in other shapes (Russian and French editions, omnibuses, "The Odyssey" by Ὅμηρος); filters for a held author's first language, title echoes (with Romanian's old "î"), foreign scripts and duplicate works fixed most of it. The web side follows the owner's pick, a tab per source over both side by side: Similar books with *Find similar books* and its progress, From Claude with *Ask Claude* as one three-step dialog; calmer rows with one teal button on the page. Decision, glossary (similar book, From Claude), DESIGN.md's Wishlist, status and the spike todo updated. `npm run check` exit 0 (941 tests); the built image ran a refresh in a container. Local `main`, not pushed, not deployed.

## [2026-11-23] fix | Brief 16 follow-ups before the deploy

A review before hand-back found the Similar refresh sending the owner's own tags to Open Library as `subject=` searches (a demo tag, "school", sat in the catalog cache), against brief 04's rule that nothing about the library leaves the box except by the owner's download. Only catalog subjects and authors are searched now; the tags stay in what the model reads (`5e7636d`). The same commit re-reads the listed sources before a refresh stores, so a Claude import that finishes while the model runs keeps its row, and hides the empty Similar line while the first search runs. Checked after: the first press in a browser at 1280 light and 390 dark on demo data with no Similar rows (opens on From Claude, which had books; *Find similar books*, "Asking Open Library, 0 of 24…", "Found 30 similar books." in 7 to 13 s); the phone dialog's Close is reached by scrolling the sheet; the committed `HEAD` built from `git archive` and run through `infrastructure/docker-compose.yml` reports `healthy` with the `node` healthcheck, has `pdftotext` 25.03 and `MALLOC_ARENA_MAX=2`, and ran a refresh (container about 310 MB at the model's peak, 99 MB right after). vps-deploy sets no memory cap on Shelfmark's stack. `npm run check` exit 0 (942 tests).


## [2026-11-23] todo | Enter waits for the keyboard to finish a word

From the modern-web-guidance research (my-personal-skills): `TagsField` and `ShelfPicker` act on Enter with no
composition check, so a phone keyboard's half-finished word may become a chip. Unverified; the
[todo](todos/enter-waits-for-the-keyboard-to-finish-a-word.md) starts with a check on Android.

## [2026-11-24] todo | Brief 17 from the infra review of 2026-11-24

Filed from the estate's infra review. The runtime stages move from trixie to `node:24.22.1-bookworm-slim`, the
base the other Debian images share (about 230 MB of unshared base off the box), after checking that the model
loads and the CIP parse matches; trixie stays if either fails. The `deps` stage installs only the server's
closure (about 196 MB less build cache per cold build), the alpine base is pinned to `node:24.22.1-alpine`, and
the toolchain line matches the other Debian images. Ships with `node cli.ts shelfmark server`.

## 2026-11-24 brief 17
The image moved to node:24.22.1-bookworm-slim (runtime) and a pinned alpine (build); the build installs only the server closure (915 to 721 MB). Model and CIP parse verified on bookworm. 488 MB to 463 MB. Ready for deploy.

## 2026-11-24 Similar books kept
The owner tried Similar books on the real library and kept it as built ("Lgtm. I tested it. I like it."): the tab stays, the model stays on the server, and the image size and a refresh's short memory peak are fine for the box. Brief 16's two questions answered on the board.

## 2026-11-24 brief 18
`npm run check` now runs through `scripts/check.mjs` (copied from lantern): every step runs after a failure, one line per step, the whole output in `node_modules/.cache/check/last.log`. Prettier and dependency-cruiser got caches; `scripts` joined the ESLint scripts option. Done, nothing to deploy.

## 2026-11-24 brief 19
Enter in the Tags field and the shelf picker now waits while the keyboard is composing a word (`isComposingKey`, `web/src/lib/ime.ts`). Ready for deploy (web client only); the Android phone check is the owner's.

## [2026-11-25] todo | Task 20: The web build prints no warnings

Filed from the owner's ask to fix the build warnings in the most active repos (more than 10 commits outside the corpus
in two days). The web build prints three warnings: the 920 kB entry chunk, an export module imported both lazily and eagerly, and vite-plugin-pwa's deprecated inlineDynamicImports. The entry is split, the export module loads lazily in both places, and the service worker builds as IIFE, since upgrading the plugin doesn't help. Ships with `node cli.ts shelfmark deploy`.

## 2026-11-26 brief 20
The web build prints no warning. The entry chunk went from 920 kB to 378 kB: the Add, Wishlist, book, Import and Stats pages load lazily, `exportLibrary` loads on demand in Ask Claude as in the account menu, and the service worker builds as IIFE (`rollupFormat`), which drops vite-plugin-pwa's `inlineDynamicImports` deprecation. The update from the old ES worker, the offline shell, the OCR cache and both exports were checked in Chromium. The board was not updated: brief-board was not available in this session. Ready for deploy (web only).

## 2026-11-29 brief 21

Filed from the owner's ask of 2026-11-29: the page sits on neutral gray instead of beige, with a clearer gap between the page and the table box (5 OKLCH lightness points at least; today about 3).

Built the same day. Ground, surface and hairline come from the shared gray table, so the page to table gap is
5.2 OKLCH points in light (was 3.2) and 5.6 in dark. Control, field, row hover, outline and the dark cover
edge became grays at their old luminance, and the light shadows lost their warm tint. `DESIGN.md` has the new
values. Shots are in `verify/2026-11-29-gray-not-beige/`. Ships with `node cli.ts shelfmark deploy`. See
[briefs/done/21-the-page-sits-on-gray-not-beige.md](briefs/done/21-the-page-sits-on-gray-not-beige.md).

## [2026-12-01] todo | Task 22: Find the AI tells in Shelfmark's UI text

Filed from the owner's ask of 2026-12-01 to unslop the UIs, one research brief per project with an interface. It reads the UI text against the unslop skill's patterns, presents the findings in `wiki/ui-text.md`, and puts the proposed changes in a todo for the owner's go. No code changes. See [briefs/done/22-find-the-ai-tells-in-the-ui-text.md](briefs/done/22-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] todo | Task 22 widened to the look

The owner asked for the look as well as the words. The brief now also runs impeccable's detector over the UI source and reads the main screens against its product slop test; a change to an approved look is an Owner call. Its output moves to `wiki/ai-tells.md` and `todos/unslop-the-ui.md`. See [briefs/done/22-find-the-ai-tells-in-the-ui-text.md](briefs/done/22-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] done | Task 22: the AI tells in Shelfmark's UI text and look

Researched, nothing changed outside `corpus/`. Words: 39 findings (22 Change, 3 Owner, 14 Keep). Look: detector 0 hits
on 190 files; 15 judged findings (3 Change: text inputs that lost the 3:1 edge the redesign gave fields; 12 Keep). The
page is [wiki/ai-tells.md](wiki/ai-tells.md); the Change rows wait in [todos/unslop-the-ui.md](todos/unslop-the-ui.md)
for the owner's go. See [briefs/done/22-find-the-ai-tells-in-the-ui-text.md](briefs/done/22-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-02] todo | Tasks 23-28: the owner's asks of 2026-12-02

Six briefs from the owner's list: 23 always-visible column separators, a filled ISBN box and "Ask your AI" (the tab
becomes "From your AI"); 24 the Filter by list cut to 12 columns; 25 a Shelves… dialog that renames or merges a shelf;
26 recommendations only in Romanian, English or at most 3 French; 27 covers served as 160/320/640 px WebP from a separate
cache file with a 400 MB cap, recommendation covers cached once; 28 the "Close to" line becomes a source book's cover,
bold title and filled stars. The `Ask Claude` rename is promoted out of the unslop todo. See [briefs/todo/](briefs/todo/).

## 2026-12-02: task 23, three small fixes

Column separators are always drawn, the ISBN box takes the surface fill (5 points of OKLCH lightness off the ground in
both modes), and every Claude label on the Wishlist reads "your AI" (tab: From your AI). Web only; Ready for deploy.
[Outcome](briefs/done/23-three-small-fixes-separators-isbn-fill-ask-your-ai.md).

The Library's Filter by list keeps 12 columns (Shelf, Status, Authors, Language, Year, Tags, Rating, Publisher, Format, Condition, Signed, Added) in one `FILTERABLE` constant; the rest stay columns, sortable, and in saved views, where their filters still apply and show as chips. Web only; Ready for deploy.
[Outcome](briefs/done/24-the-filter-list-keeps-the-filters-worth-having.md).

## [2026-12-02] brief | Task 25 rewritten: picking some books and moving them is quick

The owner said they meant some books on a wrong shelf, not a whole shelf, when asked about task 25. The rename/merge
brief was replaced before anyone built it: [task 25](briefs/done/25-picking-several-books-and-moving-them-to-a-shelf-is-quick.md)
now adds Shift range ticks and a quick move from the Shelf cell that takes every ticked book. Ticks still clear on a
page turn (2026-11-04).

## 2026-12-02: task 25, quick shelf moves

Shift ticks a range of rows (Shift+click, Shift+Space; covers too), and an owned book's Shelf cell opens a combobox that
moves that book, or every ticked book when its row is ticked, to an existing or new shelf in one pick. Web only; Ready
for deploy. [Outcome](briefs/done/25-picking-several-books-and-moving-them-to-a-shelf-is-quick.md).

## 2026-12-02: task 26, recommendations in Romanian, English and a little French

Both sources keep only works whose first language is Romanian or English, with at most 3 French after the others; a
work with no language passes only on a Latin-script title. The rule runs before the model in Similar, after the Open
Library match on import, and on every read, so older rows in other languages stop showing without a migration. The
prompt asks for the same. Server and web; Ready for deploy.
[Outcome](briefs/done/26-recommendations-only-in-romanian-english-or-a-little-french.md).

## 2026-12-02: task 27, covers at the size the screen needs

Every cover is served at 160, 320 or 640 px as WebP from `cover-cache.db`, a second SQLite file beside
`shelfmark.db` (outside the backup, capped at 400 MB, least recently used first), made on first request with sharp
0.35.5, now a direct dependency. The web picks a width with `srcset` and `sizes`, so a table cover is 3-7 KB instead
of 47-93 KB. Recommendation covers are fetched once from Open Library and served from the same cache, no longer
hot-linked. The resize-and-store code is a self-contained folder, `server/src/domain/image-variants/`, for the
planned libraries repository. The covers section of metadata-lookup.md became [covers.md](wiki/covers.md). Server
and web; Ready for deploy (`node cli.ts shelfmark all`).
[Outcome](briefs/done/27-covers-load-fast-from-a-local-resized-copy.md).

## 2026-12-02: task 28, "Close to" a book shows its cover and its stars

A Similar row no longer ends in "Close to “The Devils”, rated 5." as plain text. It shows the library book it is
closest to as a strip on control grey: that book's 28 px cover (the 160 px variant, or its placeholder), "Close to"
and the title in semibold, and five stars filled to the household's best rating, or "on your wishlist" / "in your
library" when nobody rated it. The whole strip links to the book, and a screen reader hears the old sentence. Of three
drawn options (a strip, a chip, a quote line) the strip won the brief's rubric; the drawings, scores and shots are in
`verify/2026-12-02-close-to/`. Migration 6 adds `recommendations.close_to`, filled by the ranking from the best seed;
older rows and From your AI rows keep their sentence. Server and web; Ready for deploy (`node cli.ts shelfmark all`,
then Find again on the Similar tab). [Outcome](briefs/done/28-close-to-a-book-shows-its-cover-and-stars.md).

## [2026-12-05] done | Brief 29: the theme store comes from the vendored theme library

`web/vendor/theme/` holds theme 1.0.0; `web/src/theme/theme.ts` is its store with `{ app: "shelfmark" }`, keeping
`THEMES` and `resolveTheme`, and the boot script comes from its Vite plugin in place of the inline copy in
`index.html`. Same key, same dialog, light on a first visit; the tests moved to `localStorage` fakes. The floor spec's
"themes" tests fail on `main` with or without this change, as they still expect the beige ground from before brief 21:
filed as [a todo](todos/the-themes-test-reads-beige.md); a copy with today's colours passed. The copy is wicket's, as
the libraries repository was not reachable; the owner re-vendors to confirm it. Web only, not deployed. Not on
brief-board: it was not reachable from this session.
[Outcome](briefs/done/29-the-theme-store-comes-from-the-vendored-theme-library.md).

## [2026-12-05] done | The floor spec's themes tests read the gray page

On the owner's go, a follow-up from brief 29 in `3693e6e`: the "themes" tests in `web/e2e/floor.spec.ts` expected the
beige ground from before brief 21; their three colour literals now read the gray page and both pass against
`npm run dev` on a scratch library ([the todo](todos/the-themes-test-reads-beige.md), done). `npm run check` exit 0.
Pushed to `main` on the owner's call.

## [2026-12-05] done | Task 30: Unslop Shelfmark's UI text and look

The owner approved the unslop pass on 2026-12-05, each owner call at its recommendation. The 22 words rows are in: joined sentences split or say "because", both lookup retries are "Look up again", the "could not" errors match the rest, the 500 text reads "The server hit an error. Try again in a moment." The two strings the board drew curly are curly. Nine inputs got the 3:1 outline edge. The prompt dialog reads `RECOMMENDATIONS_MAX` and the password hint `MIN_PASSWORD_LENGTH`. The browser run found the wishlist's tab panel taking a Tab stop with no ring, on `main` too: [a todo](todos/the-wishlist-panel-takes-a-tab-stop-with-no-ring.md). See [briefs/done/30-unslop-the-ui.md](briefs/done/30-unslop-the-ui.md).

## [2026-12-09] done | Task 31: The wishlist's tab panel shows the focus ring

Dropped `outline-none` from the Recommendations `TabsPanel` so the base layer's `:focus-visible` ring shows. The floor spec's wishlist ring test failed before and passes after, on a local server with a scratch data folder. `npm run check` exit 0. Built on local `main`, web only, not deployed (`node cli.ts shelfmark deploy`). See [briefs/done/31-the-wishlists-tab-panel-shows-the-focus-ring.md](briefs/done/31-the-wishlists-tab-panel-shows-the-focus-ring.md).

## [2026-12-11] done | Task 32: dependency install scripts run only when approved

b9a5b36. house-style 1.7.0: `npm ci` fails on an install script `package.json` has not reviewed. root: denied `onnxruntime-node`, `better-sqlite3`, `esbuild`, `protobufjs`, `tesseract.js`. See [the brief](briefs/done/32-house-style-1-7-0-install-scripts-run-only-when-approved.md).

## [2026-12-12] todo | Task 33 filed, and TasteDive waits for the owner

[33](briefs/done/33-the-shelf-field-shows-its-focus-ring.md) brings back the shelf field's focus ring. The TasteDive half of the recommendations spike stays blocked, now until the owner has researched TasteDive.

## [2026-12-12] todo | Task 34 filed: security updates: Node 24.24.0, Debian 13 and SQLite

The owner asked for an audit of every dependency, not only npm's, with upgrades where there is a known fault, the end of support or a fix we need. Shelfmark's image runs a Node two security releases old on Debian 12, which left regular support on 2026-07-11. [Task 34](briefs/done/34-security-updates-node-24-24-0-debian-13-and-sqlite.md) has the versions, the reasons and the checks. The new versions were only resolved in a copy of the lockfile; nothing was installed or changed here.

## [2026-12-12] todo | Task 35 filed: Node 26.15.0 and npm 11.21.3

The owner asked to move every repo to Node 26, and npm with it. [Task 35](briefs/done/35-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md) has the files and the versions; it comes after Task 34. npm 11.21.3 comes with Node 26, and npm 12 waits for Node 27. A trial run in a container passed. No code or version changed here.

## [2026-12-14] done | Task 33: the shelf field shows its focus ring

a26e7fa. Dropped `outline-none` from the shelf field's classes; in the browser, light and dark, its outline is solid. `npm run check` exit 0. See [the brief](briefs/done/33-the-shelf-field-shows-its-focus-ring.md).

## [2026-12-14] done | Task 34: security updates, Node 24.24.0, Debian 13 and SQLite

c5994e9, a001aa1, 40bfd4f. `npm audit` 16 to 0; `better-sqlite3` 13.2.0; the image moves to `node:24.24.0` on Debian 13. `npm run check` exit 0 (1019 tests). Image build and the CIP and Similar books checks in it are the controller's. See [the brief](briefs/done/34-security-updates-node-24-24-0-debian-13-and-sqlite.md).

## [2026-12-14] done | Task 35: Node 26.15.0 and npm 11.21.3

3019122. `.nvmrc`, the image, `engines` and `@types/node` move to Node 26.15.0 (npm 11.21.3). `npm ci` and `npm run check` exit 0 on it, 1019 tests as before. Image build is the controller's. See [the brief](briefs/done/35-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md).

## [2026-12-21] done | Task 36: the sign-in words, form and origin check come from Ward 1.3.0

1bef985, 67a1722. ward-auth 1.3.0 vendored in the server and the web app; `authMessages`, `useSignInForm` and `sameOrigin` replace the local copies. `npm run check` exit 0 (1019 tests), `npm run build` exit 0. Image build is the controller's. See [the brief](briefs/done/36-the-sign-in-words-the-sign-in-form-and-the-origin-check-come-from-ward-1-3-0.md).

## [2026-12-21] done | Task 37: house-style 1.10.0, the vendored check and fast check

6b432c9. Synced house-style 1.10.0; the gate calls the vendored `check.mjs` and `check-fast.mjs`, and the two copies in `scripts/` are gone. `npm run check` exit 0. See [the brief](briefs/done/37-house-style-1-10-0-the-vendored-check-and-fast-check.md).

## [2026-12-22] security | Vite 8.3.8

From 8.3.5. GHSA-p4f5-76q4-ffq7 (critical): a dev server reachable from the network could be made to run code. Only the dev server and the build use Vite, so nothing needs a deploy. `npm run check` and the build pass.

## [2026-12-22] todo | Task 38 filed: a checked model of the scan queue, and charts of the main flows

My-personal-skills read this repo for code whose steps can happen in more than one order. What qualifies: the scan queue. The reading left four suspicions, none run yet. The brief also asks for `docs/user-flows.md` and takes house-style 1.11.0. See [the brief](briefs/done/38-a-checked-model-of-the-scan-queue.md).

## [2026-12-22] todo | Tasks 39 to 42 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Task 39](briefs/done/39-find-again-keeps-the-list-when-open-library-is-down.md), Find again keeps the list when
  Open Library is down: an outage emptied the Similar list and called it "nothing new".
- [Task 40](briefs/done/40-a-pick-nobody-could-check-is-not-called-missing.md), A pick nobody could check is not
  called missing: an outage made real books read as invented.
- [Task 41](briefs/done/41-an-unreachable-server-is-not-an-empty-wishlist.md), An unreachable server is not an empty
  wishlist: the wishlist and the stats say when the books couldn't be loaded.
- [Task 42](briefs/done/42-the-add-flow-has-no-import-cycles.md), The add flow has no import cycles: two cycles go,
  and the checks become errors again.

## [2026-12-22] done | Dependencies: faulty packages moved

From a dependency audit. `semver` 6.3.1 to 6.3.2 and 7.8.5 to 7.8.6 (GHSA-rfgr-cjwv-66j6), in the lockfile only. The 7.x copies reach the server under `fastify` and `sharp`, which compare plugin and library versions with them, not outside input, so it ships with the next deploy. `npm run check` passes (1019 tests) and the build.

## [2026-12-22] todo | Tasks 43 to 46 filed: what the model of the scan queue found

In the order to build them. Each fix passed the model alone and with the others.

- [Task 43](briefs/done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md), A second copy is saved only when you
  ask for one: a lost answer, a second tab, a book scanned again, a page left while it saves or a refused lookup could
  put one book in the library twice.
- [Task 44](briefs/done/44-look-up-again-ends-the-scan-it-came-from.md), "Look up again" ends the scan it came from: the
  saved book stayed on the waiting list.
- [Task 45](briefs/done/45-a-book-waits-to-be-looked-up-once.md), A book waits to be looked up once: two presses or two
  tabs put it on the list twice.
- [Task 46](briefs/done/46-a-scan-that-is-done-stays-done.md), A scan that is done stays done: a failed or late removal,
  or another tab, brought it back.

## [2026-12-22] done | Task 38: a checked model of the scan queue, and charts of the main flows

`verify-scan-queue` is a TLA+ model with 20 configs, and `web/src/offline/queue.replay.test.ts` replays each broken path
on the real page, queue and server. All four suspicions were true, and the model found four more paths. No waiting scan
is lost. `docs/user-flows.md` has four charts. `check:conventions` now fails when a covered file changes and the model
hasn't been looked at again. No product code changed. See [the brief](briefs/done/38-a-checked-model-of-the-scan-queue.md).

## [2026-12-22] todo | Tasks 47 to 54 filed: a deeper improvements sweep

An agent read this repo and ran it on made-up data, and each finding was checked again in the code before it became a
brief. Nothing was built.

- [Task 47](briefs/done/47-shelfmark-opens-without-a-network.md), Shelfmark opens without a network and still answers:
  opened in a shop without a signal, the app now answers "do I own this?" from its own copy.
- [Task 48](briefs/done/48-an-import-can-be-run-twice.md), An import can be run twice without a second copy of every
  book: books without an ISBN are recognised in a second import, and a server that is down stops the import.
- [Task 49](briefs/done/49-a-waiting-scan-opens-with-todays-library.md), A scan that waited is checked against the
  library when it is opened: a queued scan says at once that you have the book by now, leaves the list when its book
  is saved another way, and keeps its shelf.
- [Task 50](briefs/done/50-a-refused-scan-is-tried-again.md), A waiting scan that met a busy server is tried again: a
  502, a 429 or an ended session no longer marks waiting scans as failed.
- [Task 51](briefs/done/51-a-page-left-open-sees-the-other-device.md), A library left open sees what the other device
  did: the list loads again when you come back to it, and saving tags keeps the tags another device added.
- [Task 52](briefs/done/52-the-offline-notice-takes-its-own-row.md), The offline notice stops covering the Add tabs:
  without a network, "Type ISBN" can be tapped on the phone again.
- [Task 53](briefs/done/53-arrow-keys-move-through-the-table-again.md), The arrow keys move through the table again:
  arrows, Page Down, Home and End work in the library table.
- [Task 54](briefs/done/54-only-your-own-books-hide-a-recommendation.md), Only your own books hide a recommendation:
  looking a book up without saving it no longer hides it from the recommendations.

## [2026-12-22] done | Task 43: a second copy is saved only when you ask for one

The page sends with each book how many copies of it you were shown, and the server refuses a book it has more of. The
five paths to a second copy are closed, and a save that gets no answer says that the book may be saved. Deploy `all`,
not done. See [the brief](briefs/done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md).

## [2026-12-22] done | Task 44: "Look up again" ends the scan it came from

A waiting scan that is found on the second lookup leaves the queue when its book is saved. Deploy web, not done. See
[the brief](briefs/done/44-look-up-again-ends-the-scan-it-came-from.md).

## [2026-12-22] done | Task 45: a book waits to be looked up once

Two presses of "Look it up later", or two tabs, now keep one scan: it is looked for and stored in one transaction.
Deploy web, not done. See [the brief](briefs/done/45-a-book-waits-to-be-looked-up-once.md).

## [2026-12-22] done | Task 46: a scan that is done stays done

A saved or removed scan no longer comes back after a refused delete, a page closed too early, or in another tab. Deploy
web, not done. See [the brief](briefs/done/46-a-scan-that-is-done-stays-done.md).

## [2026-12-22] done | Task 39: Find again keeps the list when Open Library is down

When Open Library answers no search, "Find again" fails, says so and keeps the list. Deploy server, not done. See
[the brief](briefs/done/39-find-again-keeps-the-list-when-open-library-is-down.md).

## [2026-12-22] done | Task 40: A pick nobody could check is not called missing

A pick whose lookup failed is listed as not checked, and no longer as not found. Deploy `all`, not done. See
[the brief](briefs/done/40-a-pick-nobody-could-check-is-not-called-missing.md).

## [2026-12-22] done | Task 54: Only your own books hide a recommendation

A book looked up and not saved no longer hides its recommendation. Deploy server, not done. See
[the brief](briefs/done/54-only-your-own-books-hide-a-recommendation.md).

## [2026-12-22] done | Task 41: An unreachable server is not an empty wishlist

The wishlist and the stats say when your books didn't load and offer to try again. Deploy web, not done. See
[the brief](briefs/done/41-an-unreachable-server-is-not-an-empty-wishlist.md).

## [2026-12-22] done | Task 42: The add flow has no import cycles

The add flow's types live in one file, so no import cycle is left and both cycle and structure checks are strict.
Nothing to deploy. See [the brief](briefs/done/42-the-add-flow-has-no-import-cycles.md).

## [2026-12-22] done | Task 49: A scan that waited is checked against the library when it is opened

A waiting scan opens with what the library says now, a saved book ends every scan with its ISBN, and "Look up again"
keeps the shelf. Deploy web, not done. See
[the brief](briefs/done/49-a-waiting-scan-opens-with-todays-library.md).

## [2026-12-22] done | Task 50: A waiting scan that met a busy server is tried again

A 401, a 429, a status of 500 or more or a lost network leaves the scan waiting and stops the run, and the queue runs
only for somebody signed in. Deploy web, not done. See [the brief](briefs/done/50-a-refused-scan-is-tried-again.md).

## [2026-12-22] done | Task 51: A library left open sees what the other device did

The books load again when the page comes back, and saving an edit keeps the tags and subjects another device added.
Deploy web, not done. See [the brief](briefs/done/51-a-page-left-open-sees-the-other-device.md).

## [2026-12-22] done | Task 47: Shelfmark opens without a network and still answers

With no network, a 502 or no answer in five seconds, the app opens on a device where somebody is signed in and answers
from its copy. A mark in `localStorage` says who is signed in, and the copy opens only with it. Deploy web, not done. See
[the brief](briefs/done/47-shelfmark-opens-without-a-network.md).

## [2026-12-23] done | Task 47: A sign-out waits until the server has heard it

Sign out pressed without a network closes every tab, and the server hears it once when it answers again. The copy
carries the mark of its sign-in, a waiting scan belongs to the person who scanned it, and Ward out of reach leaves both
on the device. Deploy web, not done. See [the brief](briefs/done/47-shelfmark-opens-without-a-network.md).

## [2026-12-23] todo | Tasks 55, 56 and 57, from the owner's answers

- [55](briefs/done/55-back-closes-what-is-open.md): Android's Back closes the open dialog, menu or Filter panel first.
- [56](briefs/done/56-back-asks-before-it-drops-typed-text.md): Back asks before it drops typed text. The owner approved its
  drawing the same day.
- [57](briefs/done/57-a-slow-lookup-shows-the-phones-own-answer.md): on a weak signal the sheet shows what the copy on the phone
  says while the lookup goes on.
- [52](briefs/done/52-the-offline-notice-takes-its-own-row.md) also settles the notice's words for a page without the library.

## [2026-12-24] done | Task 52: The offline notice stops covering the Add tabs

On a phone the notice has a row of its own above the page and takes no tap; signed out it says only "You're offline.".
Deploy web, not done. See [the brief](briefs/done/52-the-offline-notice-takes-its-own-row.md).

## [2026-12-24] done | Task 53: The arrow keys move through the table again

The keys work in the library table again, and a reload that drops the focused row leaves the focus at its place. Deploy
web, not done. See [the brief](briefs/done/53-arrow-keys-move-through-the-table-again.md).

## [2026-12-24] done | Task 48: An import can be run twice without a second copy of every book

Rows without an ISBN are matched by title and first author, and a failing server stops the import. Deploy web, not done.
See [the brief](briefs/done/48-an-import-can-be-run-twice.md).

## [2026-12-24] todo | Two observers look for a page element that is gone

The table and the covers grid watch `closest(".page")`, which matches nothing since the move to Tailwind, and fall
back on the body. Filed as [a todo](todos/two-observers-look-for-a-page-element-that-is-gone.md), with what tasks 48
and 52 left untried.

## [2026-12-24] done | Task 55: Android's Back closes what is open

Back closes the open dialog, menu or Filter panel first, instead of leaving the page. Deploy web, not done. See [the brief](briefs/done/55-back-closes-what-is-open.md).

## [2026-12-24] done | Task 57: A slow lookup shows the phone's own answer

After 3.5 seconds the sheet says what the copy of the library on the phone knows, while the lookup goes on. Deploy web, not done. See [the brief](briefs/done/57-a-slow-lookup-shows-the-phones-own-answer.md).

## [2026-12-24] done | Task 56: Back asks before it drops typed text

On Android, Back on a changed edit form or by-hand form asks first. Deploy web, not done. See [the brief](briefs/done/56-back-asks-before-it-drops-typed-text.md).

## [2026-12-24] done | The note beside "Read the CIP block" keeps its width on a phone

Below 768 px the text takes the full width and the button stands under it; from 768 px nothing changes. Deploy web, not
done.

## [2026-12-24] todo | What the Back briefs left

On a computer a typed form is still dropped without a question, a subject or tag that is typed but not entered is
lost, and three smaller things. Filed as [a todo](todos/what-the-back-briefs-left.md), with what tasks 55 to 57 left
untried.

## [2026-12-24] todo | Tasks 58 to 63 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 58](briefs/done/58-the-table-and-the-covers-watch-the-body-by-name.md), The table and the covers watch the
  body by name: the library's two size observers name the body instead of a class that is gone.
- [Task 59](briefs/done/59-a-typed-tag-that-is-not-entered-counts-as-typed-text.md), A typed tag that isn't entered
  counts as typed text: Back asks before it drops a subject or a tag that was typed and not entered.
- [Task 60](briefs/done/60-leave-without-saving-leaves-when-there-is-no-page-before.md), Leave without saving leaves
  when there is no page before: Leave without saving goes to the Library when the form is the first page of the tab.
- [Task 61](briefs/done/61-a-link-asks-before-it-drops-a-typed-form.md), waits for its drawing, A link asks before
  it drops a typed form: the tab bar, the page's links and the browser's Back ask before they drop a typed form.
- [Task 62](briefs/done/62-a-number-typed-during-a-lookup-is-kept.md), A number typed during a lookup is kept: an ISBN
  typed while another is looked up isn't cleared by the first one's save.
- [Task 63](briefs/done/63-an-import-says-when-a-known-book-has-other-details.md), waits for its drawing, An import
  says when a known book has other details: the import preview marks a row whose book is in the library with other
  details, and says how rows are matched.

## [2026-12-24] done | Task 58: The table and the covers watch the body by name

The library's two size observers name the body instead of a class that is gone. Nothing changes on the screen. Deploy
web, not done. See [the brief](briefs/done/58-the-table-and-the-covers-watch-the-body-by-name.md).

## [2026-12-24] done | Task 59: A typed tag that isn't entered counts as typed text

On Android, Back asks before it drops a subject or a tag that was typed and not entered. Deploy web, not done. See
[the brief](briefs/done/59-a-typed-tag-that-is-not-entered-counts-as-typed-text.md).

## [2026-12-24] done | Task 60: Leave without saving leaves when there is no page before

On Android the button goes to the Library when the form is the first page of its tab; it used to do nothing there.
Deploy web, not done. See [the brief](briefs/done/60-leave-without-saving-leaves-when-there-is-no-page-before.md).

## [2026-12-24] done | Task 62: A number typed during a lookup is kept

The ISBN field is emptied only when it still holds the number of the sheet that closes. Deploy web, not done. See
[the brief](briefs/done/62-a-number-typed-during-a-lookup-is-kept.md).

## [2026-12-25] unblocked | Task 61: the owner's yes to the drawing

[Task 61](briefs/done/61-a-link-asks-before-it-drops-a-typed-form.md) is free to build. The pictures and their README
are in `design/61-a-link-asks-before-it-drops-a-typed-form/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] unblocked | Task 63: the owner's yes to the drawing

[Task 63](briefs/done/63-an-import-says-when-a-known-book-has-other-details.md) is free to build. The pictures and
their README are in `design/63-an-import-says-when-a-known-book-has-other-details/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] done | Task 61: A link asks before it drops a typed form

A changed edit form or by-hand form asks before a link or the browser's Back and Forward leaves it, on every device. The
router holds the page and puts the address back. Deploy web, not done. See
[the brief](briefs/done/61-a-link-asks-before-it-drops-a-typed-form.md).

## [2026-12-25] done | Task 63: An import says when a known book has other details

The import's preview marks a row whose book is already here when the file says something else, and says how rows are
matched. No saved book is changed. Deploy web, not done. See
[the brief](briefs/done/63-an-import-says-when-a-known-book-has-other-details.md).

## [2026-12-25] todo | What the question before leaving a form left

Sign out still drops a typed form, a held search keeps its letter, and the skip link adds a page to the history. See
[the todo](todos/what-the-leaving-question-left.md).

## [2026-12-25] build | The sign-out's turn, its limit and a full storage

A press on Sign out that waited for another tab asks whose session it is and ends only that person's. While Ward can't be
asked the sign-out is kept. Its request is given up after 30 seconds. In a full storage it takes the mark's room.
`/login` shows the sign-in page while the app is open on the copy and nobody is signed in. Deploy web, not done. See
[offline.md](wiki/offline.md).

## [2026-12-25] build | A sign-out that is kept while Ward can't be asked

The sign-in page is open meanwhile, and a password sign-in finishes the sign-out, since the server ends the session that
it replaces. A press on a page whose mark isn't the device's asks whose session it is. A sign-out is forgotten only for
its own person, and the mark and the copy of somebody who has signed in since stay. A refusal is given up after 30
seconds when its text doesn't come. Deploy web, not done. See [offline.md](wiki/offline.md).

## [2026-12-25] build | A page after a sign-out that waited

The page forgets the scans it lists when it shows the sign-in page, and starts over when somebody else is signed in. Only
the mark of the person who leaves goes with a sign-out. "Check a book without signing in" isn't offered while a sign-out
waits. Deploy web, not done. See [offline.md](wiki/offline.md).

## [2026-12-25] maintenance | ward-auth 1.4.0

`server/vendor/ward/` and `web/vendor/ward/` hold ward-auth 1.4.0, byte for byte the libraries repository's copy. No
code of Shelfmark changed: its one public route is named by its pattern. It deploys with the next change.

## [2026-12-25] filed | Task 64: The saved library has a way to sign in

The owner's yes to the drawing in `design/64-the-saved-library-has-a-way-to-sign-in/`: somebody who is signed out and looks at the library this device keeps
gets a small notice, "You’re not signed in." with "Sign in". [Task 64](briefs/done/64-the-saved-library-has-a-way-to-sign-in.md) is free to build.

## [2026-12-25] done | Task 64: The saved library has a way to sign in

On the copy, signed out, a notice at the top of every page leads to the sign-in page, and the sign-in ends on the page
where it was pressed. Deploy web, not done. See
[the brief](briefs/done/64-the-saved-library-has-a-way-to-sign-in.md) and [offline.md](wiki/offline.md).

## [2026-12-27] todo | Tasks 65 to 66 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-27 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 65](briefs/done/65-sign-out-and-a-search-wait-for-the-question.md), Sign out and a search ask before they drop
  a typed form, and "Keep editing" leaves the search field as it was: Sign out asks before it drops a typed form, and
  a search that was held leaves no letter behind.
- [Task 66](briefs/done/66-skip-to-content-adds-no-page-to-the-history.md), "Skip to content" adds no page to the
  history, so Back leads to the page before: "Skip to content" moves the focus and leaves the history alone.

## [2026-12-27] done | Task 65: Sign out and a search wait for the question

Sign out in the account menu asks before it drops a typed form, and nothing is sent or cleared until the answer. A search
that was held leaves no letter in the field. Deploy web, not done. See
[the brief](briefs/done/65-sign-out-and-a-search-wait-for-the-question.md).

## [2026-12-27] done | Task 66: "Skip to content" adds no page to the history

The link moves the focus and scrolls to the content by itself, so the next Back leads to the page before. Deploy web, not
done. See [the brief](briefs/done/66-skip-to-content-adds-no-page-to-the-history.md).

## [2026-12-28] build | The end of a session is the same for everybody on a device

An answer that nobody is signed in clears the mark and the copy, whoever they belong to. The answer to a press on Sign
out leaves the mark of somebody who has signed in since. A page keeps the name of its person, and loads itself anew when
somebody else signs in on it. See [offline.md](wiki/offline.md).

## [2026-12-28] build | A sign-out names the person it is for

The page sends the id with every sign-out, in the header `x-shelfmark-person`, and the server ends a session only for its
own person. It answers 409 otherwise, and the page lets its sign-out go without a message. Without the header the server
ends the session of the cookie. See [offline.md](wiki/offline.md).

## [2026-12-29] build | ward-auth 1.5.0: ending a session leaves its cookie

Both vendored copies are on 1.5.0. The server deletes a session that ends, and its cookie stays in the browser, where it
opens nothing until the next sign-in writes over it. No route, answer body or word changes. Deploy all, not done. See
[offline.md](wiki/offline.md).

## [2026-12-29] build | ward-auth 1.5.0: an answer that ends its session renews no cookie

Both vendored copies hold the build in which unlinking Ward from a session that began there, and a sign-out of Ward, set
no session cookie, also when the session was due for its hourly renewal. Deploy all, not done. See
[offline.md](wiki/offline.md).

## [2026-12-31] maintenance | mise.toml beside .nvmrc

`mise.toml` names Node 26.15.0 beside `.nvmrc`, because mise doesn't read that file by itself. `mise install` and
`nvm install` now give the same Node, and a change of the version changes both files.
