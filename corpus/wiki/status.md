---
summary: Snapshot as of 2026-11-04, per area (Similar books judged 2026-11-24: kept); the Covers, typeset redesign (brief 09) built on local main 2026-11-13, web only, not deployed; each reader their own status and rating (briefs 11, server, and 12, web) built on local main 2026-11-17, not deployed; Similar books (brief 16) built on local main 2026-11-23, not deployed. v1 built 2026-10-14/15; Romanian catalogs and the CIP index 2026-10-17; the scanning changes to 2026-10-21; Base UI and the v1.x set 2026-10-23; change the username 2026-10-24; pages in the Library 2026-11-02 (pushed); ten a page, the page's tick box, the full width and a header card 2026-11-04 (built, not deployed); the toolbar on the card and "Export library" in the account menu 2026-11-04 (built, not deployed). Deployed 2026-10-24 and pushed. What waits on the owner (a lookup check, the phone checks on the scanner and the camera readout, the CIP photos, the owner-setup checks).
updated: 2026-12-27
---

# Status

_2026-11-04_. Pushed through `306793a` (2026-11-03), which includes brief
01, [pages in the Library](../briefs/done/01-library-pages.md). Deployed on
2026-10-24 with everything through the change of username; the owner's
2026-11-04 screenshots were of the live Library. Brief numbering restarted
at 01 on 2026-11-02 (see [log.md](../log.md)). Brief 02,
[ten a page, the page's tick box, the full width, a header card](../briefs/done/02-library-page-and-width.md),
was built on 2026-11-04 on local `main`, not pushed and not deployed, and so
was brief 03, [the toolbar in groups](../briefs/done/03-library-toolbar-groups.md),
the owner's pick of its alternatives. Brief 04,
[Wishlist, with recommendations](../briefs/done/04-wishlist-with-recommendations.md), was filed on
2026-11-09 and rewritten on 2026-11-10 after the owner's grilling (the third
place is Wishlist); briefs 05-08 (the house style harness, Base UI by the conventions, the web app to
Tailwind, the server in feature folders), filed on 2026-11-10 from the owner's
estate calls of 2026-11-09. The product calls are in
[decisions.md](decisions.md), the look in [design.md](design.md) and
`DESIGN.md`, and the run's rulings in [log.md](../log.md).

## By area

- **The redesign, "Covers, typeset"** (2026-11-13, brief 09). Tokens, the shell, the Library, a book and Add a book in the new look, the other screens restyled by the tokens; Public Sans and Literata self-hosted; Playwright (`web/e2e/`) checks focus rings, reduced motion, 390 px overflow and targets, and the themes. Built on local `main`, not pushed, not deployed (web client only: `node cli.ts shelfmark deploy`). See [DESIGN.md](../../DESIGN.md) and [decisions.md](decisions.md).

- **Wishlist and recommendations** (2026-11-11, brief 04). Wishlist is the third place; Library holds owned books only; the Claude import path, the dedup and the three tables are built on local `main`, not deployed. The embedding half of the spike became brief 16 (below); TasteDive is still open ([recommendations.md](recommendations.md), [todo](../todos/blocked/recommendations-spike.md)).
- **Similar books** (2026-11-23, brief 16). A second source of recommendations: all-MiniLM-L6-v2 through transformers.js on the server, in a child process per refresh, ranks Open Library's books by the library's authors and subjects. The Recommendations card has a tab per source (Similar books, From Claude); Ask Claude is one dialog in three steps. The runtime image moved to Debian slim (onnxruntime needs glibc): 488 MB, up from 278 MB. Built on local `main`, not pushed, not deployed ([recommendations.md](recommendations.md), [decisions-engineering.md](decisions-engineering.md)).
- **Image on Debian 13** (2026-11-24, brief 17; moved 2026-12-14, briefs 34 and 35). Runtime stages on `node:26.15.0-trixie-slim` (Debian 12 left regular support on 2026-07-11), build stage on `node:26.15.0-alpine`, server-scoped install; poppler-utils 25. `better-sqlite3` 13.2.0 (SQLite 3.54.1); `npm audit` reports 0. Ready for deploy.
- **Covers at the size the screen needs** (2026-12-02, brief 27). 160, 320 and 640 px WebP variants in `cover-cache.db` (capped at 400 MB, outside the backup), picked by `srcset` and `sizes`; recommendation covers fetched once instead of hot-linked. Ready for deploy (`node cli.ts shelfmark all`); after it, check the size of `cover-cache.db` in the data folder ([covers.md](covers.md)).
- **Recommendation languages** (2026-12-02, brief 26). Both sources keep Romanian and English works and at most 3 French after them; the read filter hides older rows in other languages. Ready for deploy (`node cli.ts shelfmark all`) ([recommendations.md](recommendations.md#languages)).
- **Close to, with its cover and stars** (2026-12-02, brief 28). A Similar row shows the library book it is closest to as a strip: its 28 px cover, its title in semibold and five stars, or the collection word when unrated; migration 6 adds `recommendations.close_to`. Ready for deploy (`node cli.ts shelfmark all`, not `deploy` alone), then press Find again on the Similar tab ([recommendations.md](recommendations.md#the-page)).

- **The server in feature folders** (2026-11-12, brief 08). `server.ts` / `app.ts` / `config.ts`, `plugins/` and `features/<name>/`, a response schema on every route but the two byte routes, `check-structure` strict; built on local `main`, not pushed and not deployed. Owner steps: the deploy and the container checks in [the brief](../briefs/done/08-the-server-in-the-code-structure.md).

- **A stop aborts lookups** (2026-11-13, brief 10). A `preClose` hook aborts every outbound lookup in flight (fetches, Z39.50 sockets, queue pauses); the route answers 503. Built on local `main`, not deployed (`node cli.ts shelfmark server`). The recommendations feature's Open Library calls and the CIP refresh have no signal yet.

- **Each reader their own status and rating** (2026-11-17, brief 11, the server). A `readings` table, one row per book and account; migration 5 moved every stored status and rating to the earliest-created owner account and dropped the columns from `books`. Book replies carry the caller's own `status` and `rating` and the others in `readers`. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark server`; the migration is one-way, so a backup first). The board asks the owner to confirm which account took the old statuses.

- **Each reader on the page** (2026-11-17, brief 12, the web). "Your status" and "Your rating" on every control, filter and header; the other readers under them on the book page, one line each; a Readers column in the Library, on by default, that neither sorts nor filters. Built on local `main`, not pushed, not deployed: `node cli.ts shelfmark server` built from this commit (the saved views' column list is shared), then `node cli.ts shelfmark deploy`. Readers joins a saved column order after Your status (brief 15, 2026-11-19).

- **One-pass check** (2026-11-24, brief 18). `npm run check` runs every step through `scripts/check.mjs` and keeps its log in `node_modules/.cache/check/last.log`; local `main`, nothing to deploy.
- **Enter and the keyboard** (2026-11-24, brief 19). Tags and the shelf picker ignore an Enter that belongs to a composing keyboard; local `main`, web client only (`node cli.ts shelfmark deploy`); owner step: the Android check in [the brief](../briefs/done/19-enter-waits-for-the-keyboard-to-finish-a-word.md).
- **Quiet web build** (2026-11-26, brief 20). `npm run build` prints no warning: pages other than the Library load lazily (entry 920 to 378 kB), `exportLibrary` is lazy in Ask Claude too, and the service worker is an IIFE; local `main`, web client only (`node cli.ts shelfmark deploy`).
- **House style** (2026-11-11). Prettier at 120, house ESLint, knip, dependency-cruiser, `npm run check` and `check:fast`, the root `CLAUDE.md` and `.claude/rules/`; built on local `main`, not deployed ([decisions.md](decisions.md)).

- **v1** (2026-10-14/15). The book store and API, ISBN utilities, the app
  shell, the lookup and covers, the camera scanner, accounts and sign-in, the
  Library, Add a book, the book page, export and backup, the PWA, the design
  finish and the deploy; a three-finder review and two fix rounds
  ([architecture.md](architecture.md), [features.md](features.md)).
- **Romanian books** (2026-10-17). Three library catalogs over Z39.50 and the
  CIP index from the national bibliography PDFs
  ([metadata-lookup.md](metadata-lookup.md)).
- **Scanning** (2026-10-17 to 2026-10-21). One lookup per ISBN, scan on a
  press, the first read wins, read until the ISBN is found, a sharper camera
  and the `?camera` readout ([scanning.md](scanning.md)).
- **Widgets** (2026-10-23; by the conventions 2026-11-11). Base UI under the
  menus, panels, dialogs, tabs, toggles and the update prompt, imported only
  under `ui/` folders; built, not deployed ([overlays.md](overlays.md)).
- **Tailwind and the theme** (2026-11-12). The web app is on Tailwind 4: one stylesheet,
  `web/src/styles/index.css`, holds the tokens as `@theme`; no other CSS file. A Light / Dark /
  System choice (account menu, Theme) is kept on the device; light on a first visit. The dark set
  is a first pass for the redesign. Built, not deployed.
- **v1.x** (2026-10-23). Wishlist, offline "do I own this?", the offline scan
  queue, bulk edit from the table, saved views, CSV import, stats, a CIP
  block read from a photo ([cip-photo.md](cip-photo.md)), a subtitle field on
  the by-hand form.
- **Change the username** (2026-10-24), on ward-auth 0.4.0; ward-auth is 1.1.0 since 2026-11-19 (below).
- **ward-auth 1.1.0, Ward link and unlink ask for the password** (2026-11-19, brief 14). Both vendored copies are on 1.1.0. The account menu's Sign in with Ward opens a dialog with a Current password field (`web/src/account/WardLinkDialog.tsx`); a wrong password or too many tries shows beside the field. A rename onto a look-alike (`AIice` for `alice`) answers `username_taken`. The first boot runs the library's username-key migration, and there is no step back without a backup. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark all`).
- **ward-auth 1.3.0, shared words, form hook and origin check** (2026-12-21, brief 36). Both vendored copies are on 1.3.0. `web/src/auth/messages.ts` is `authMessages("Shelfmark")` plus `MIN_PASSWORD_LENGTH`; `LoginView` takes its state from `useSignInForm`; `crossOriginWrite` in `server/src/plugins/auth/guard.ts` calls Ward's `sameOrigin`. A cancelled Ward sign-in reads "Sign-in cancelled.". Built on local `main`, not deployed (`node cli.ts shelfmark all`).
- **ward-auth 1.4.0** (2026-12-25). Both vendored copies are on 1.4.0, with no change to Shelfmark's own code. Not deployed (`node cli.ts shelfmark all`).
- **ward-auth 1.5.0** (2026-12-29). Both vendored copies are on 1.5.0: ending a session leaves its cookie in the browser, where it opens nothing. No change to Shelfmark's own code. Not deployed (`node cli.ts shelfmark all`) ([offline.md](offline.md)).
- **A checked model of the scan queue** (2026-12-22, brief 38). `verify-scan-queue` in `.claude/skills/`, replayed on the real code in `web/src/offline/queue.replay.test.ts`: no waiting scan is lost, but one book can be saved twice. Four fixes are filed, [task 43](../briefs/done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md) first, then 44 to 46. The main flows are charts in [user-flows.md](../../docs/user-flows.md). house-style is 1.11.0. No product code changed, nothing to deploy.
- **A second copy only when you ask** (2026-12-22, brief 43). `POST /api/books` takes `knownCopies` and answers 409 when the library has more books with the ISBN; the add page then shows the sheet of a book you have, and a save with no answer no longer says "Not saved". Built on local `main`, not deployed (`node cli.ts shelfmark all`).
- **"Look up again" ends its scan** (2026-12-22, brief 44). The sheet keeps the waiting scan it came from through a second lookup, so saving the book takes it off the queue. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`; brief 43 needs `all`, which covers both).
- **A book waits once** (2026-12-22, brief 45). Two presses or two tabs keep one scan of an ISBN: the queue looks and stores in one IndexedDB transaction, still at database version 2. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`; brief 43 needs `all`, which covers it).
- **Back closes what is open** (2026-12-24, brief 55). On Android the open dialog, menu or Filter panel closes first, by `CloseWatcher`. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark deploy`); owner step: Back with the Filter panel open on a phone ([overlays.md](overlays.md)).
- **A slow lookup shows the copy** (2026-12-24, brief 57). After 3.5 seconds the sheet says what the copy on the phone knows, and the server's answer still wins. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark deploy`) ([offline.md](offline.md)).
- **Back asks before it drops typed text** (2026-12-24, brief 56). On Android, a changed edit form or by-hand form asks before Back leaves. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark deploy`) ([overlays.md](overlays.md)).
- **A typed tag counts as typed text** (2026-12-24, brief 59). A subject or a tag that is typed and not entered brings the same question. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark deploy`) ([overlays.md](overlays.md)).
- **Leave without saving always leaves** (2026-12-24, brief 60). On Android, when the form is the first page of its tab, the button goes to the Library. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark deploy`) ([overlays.md](overlays.md)).
- **A link asks before it drops a typed form** (2026-12-25, brief 61). A changed edit form or by-hand form asks before a link or the browser's Back and Forward leaves it, on every device. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`) ([overlays.md](overlays.md)).
- **Sign out and a search wait for the question** (2026-12-27, brief 65). Sign out asks before it drops a typed form too, and a search that was held leaves no letter in the field. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`) ([overlays.md](overlays.md)).
- **"Skip to content" adds no page to the history** (2026-12-27, brief 66). The next Back leads to the page before. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`) ([overlays.md](overlays.md)).
- **A number typed during a lookup is kept** (2026-12-24, brief 62). The ISBN field is emptied only when it still holds the number of the sheet that closes. Built on local `main`, not pushed, not deployed (`node cli.ts shelfmark deploy`) ([design.md](design.md)).
- **A finished scan stays finished** (2026-12-22, brief 46). A scan leaves the phone's storage before the list, "Saved" comes after that, and "Review" and "Add by hand" ask the store first. Every finding of the checked model is now fixed. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`; brief 43 needs `all`, which covers it).
- **A waiting scan opens with today's library** (2026-12-22, brief 49). An opened scan is compared with the book list the app has, or with the phone's copy without a network. A save or "I bought it" on the add page ends every waiting scan with that ISBN, and the shelf stays with the scan through "Look up again". Built on local `main`, not deployed (`node cli.ts shelfmark deploy`; brief 43 needs `all`, which covers it).
- **A scan refused for now waits** (2026-12-22, brief 50). A 401, a 429 or a server error no longer marks waiting scans as failed; they are looked up again after a sign-in or when Add a book or the page is opened again. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`).
- **An open page sees the other device** (2026-12-22, brief 51). The books load again when the page comes back and the list is older than 30 seconds, and saving tags or subjects keeps what another device added. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`).
- **Opens without a network** (2026-12-22, brief 47). With no network, a server error or no answer in five seconds, the app opens on a device that has the library's copy and the signed-in mark, and Add a book answers from the copy. The session is asked again by itself. A sign-out waits until the server has heard it, Ward out of reach keeps the copy, and a waiting scan is its owner's (2026-12-23, [offline.md](offline.md)). Not deployed: `node cli.ts shelfmark server` first, then `node cli.ts shelfmark deploy`.
- **Offline notice** (2026-12-24, brief 52). On a phone it has its own row above the page and takes no tap, so it covers nothing; signed out it says only "You're offline.". Web only; not deployed (`node cli.ts shelfmark deploy`).
- **The saved library has a way to sign in** (2026-12-25, brief 64). Signed out on the device's copy, a notice says "You’re not signed in." with "Sign in", which ends on the page where it was pressed. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`) ([offline.md](offline.md)).
- **Table keys** (2026-12-24, brief 53). The arrows, Page Up and Down, Home and End move through the table's rows again, and the focus survives a reload of the list. Web only; not deployed (`node cli.ts shelfmark deploy`).
- **An import marks other details** (2026-12-25, brief 63). A row whose book is already here gets "Other details" when the file says something else, and a sentence says how rows are matched. No saved book is changed. Built on local `main`, not deployed (`node cli.ts shelfmark deploy`) ([import.md](import.md)).
- **Import twice** (2026-12-24, brief 48). A row without an ISBN counts as already there by title and first author, and an import stops at a 429 or a server error. Web only; not deployed (`node cli.ts shelfmark deploy`).
- **Pages in the Library** (2026-11-02). The table and the covers show one
  page at a time, with a pager under the list
  ([library-table.md](library-table.md)).
- **Ten a page, the page's tick box, the full width, a header card**
  (2026-11-04). 10, 25, 50 or 100 a page, 10 by default; the header's box
  ticks the page and a band offers "Select all"; a bulk change never reaches
  a book off the page otherwise; the Library fills the desktop window under
  a white header card; the phone's sort picker sits under "Sort by" again.
  Web only; not deployed.
- **The toolbar in groups** (2026-11-04). The card holds the Table / Covers
  switch and, behind a thin rule, Views, Filter and Columns as quiet
  icon-and-text buttons; Add a book and Export left it. "Export library" in
  the account menu writes every book as Excel or CSV
  ([export.md](export.md)); the filtered "This view" export is gone. Web
  only; not deployed.
- **The theme store from the vendored theme library** (2026-12-05, brief 29). `web/vendor/theme/` holds theme 1.0.0
  (never edited; a newer version is vendored over it). `web/src/theme/theme.ts` is its store with
  `{ app: "shelfmark" }` and keeps `THEMES` and `resolveTheme`; the boot script comes from its `themeBoot` plugin
  in `web/vite.config.ts`, in the page's `<head>`, in place of the inline copy in `web/index.html`. Same key, same
  dialog, light on a first visit. Web only; not deployed (`node cli.ts shelfmark deploy`).

## Next (owner)

1. **Deploy briefs 02 and 03** (web only, no server change), from
   `vps-deploy`: `node cli.ts shelfmark deploy`. It also brings brief 01's
   pages if they weren't live yet. Then on the Android phone: the white
   header card with Covers / Table and "Filter and sort", Views on the tabs
   row, "10 per page", a long press in Covers and the band's "Select all 10
   on this page" then "Select all", the sort picker under "Sort by", and
   "Export library" in the account menu (open the file). On the desktop at
   full width: the table with no sideways scroll.
2. **Say whether "Export library" should be one row**
   ([open-questions.md](open-questions.md)).
3. The Google Books key is in the deploy secrets, and the Romanian
   measurement ran on 2026-10-17 (Google found none of 80;
   [metadata-lookup.md](metadata-lookup.md)).
4. **Deployed 2026-10-24** with everything since v1 (the owner ran it; the deploy
   mirrors the local tree, so the unpushed commits went too). Checked read-only
   the same day: the container runs ward-auth 0.4.0 and the web release has
   Change username. The first CIP refresh found 82 issues and 0 to import.
   The container reaches all three libraries on port 9991, but BCU
   Timișoara took 5.2 s to connect, against a 10 s budget per library.
   Left for the owner: look up `9786068044873` in the app (it should say the
   Romanian Academy Library), and the phone checks below.
5. The checks no agent could run here, listed in owner-setup: the scanner on
   an Android phone and an iPhone, the PWA install, the local Ward round trip
   (needs Docker Desktop's WSL integration), the exports opened in Excel. The container build was checked locally
   on 2026-10-17, poppler-utils included.
6. **Phone checks on the scanner** (after the deploy):
   - Scan a book, scan another, then the first again: it shows at once, and
     the server log has no second `lookup` line for it.
   - Nothing beeps until you tap *Scan the barcode*. Bring a book in: it reads
     once the barcode is sharp, with no "nothing read" message in between,
     and stops there; *Stop reading* stops it. With a result open the button
     is gone; *Not this book* brings it back.
   - On Android, a "2×" chip under the torch: check whether 2× reads better
     than 1× from about 20 cm. On an iPhone a chip may show too; say if 2×
     looks worse there.
   - In the browser (not the installed app), open Add a book with `?camera` at
     the end of the address and send the readout's four lines: resolution,
     zoom range, focus modes, decode time. Over 150 ms is the cue to crop the
     frame.
7. **The CIP photo:** a few real photos of copyright pages, re-read with
   `web/src/ocr/fixtures/record.ts`, and a walk on the phone; the fixtures so far are
   renders ([cip-photo.md](cip-photo.md)).

## Todos

- [Enter waits for the keyboard to finish a word](../todos/enter-waits-for-the-keyboard-to-finish-a-word.md)
  (2026-11-23, unverified): the tags field and the shelf picker act on an Enter the phone keyboard is still
  composing. Confirm on Android first.
- [Unslop the UI text and look](../todos/unslop-the-ui.md) (2026-12-01): researched in [ai-tells](ai-tells.md); 22 words rows and 3 look findings (borderless inputs) built 2026-12-05 as [task 30](../briefs/done/30-unslop-the-ui.md), the three owner calls kept; `node cli.ts shelfmark all`.
- [The wishlist's tab panel takes a Tab stop with no ring](../todos/the-wishlist-panel-takes-a-tab-stop-with-no-ring.md) (2026-12-05): found by task 30; fixed by task 31 (2026-12-09, built, not deployed: `node cli.ts shelfmark deploy`).

The Atrium link and the pinned bulk bar were dropped on 2026-10-23 (their todos record why).
