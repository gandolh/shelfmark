---
summary: What an unslop pass would change in Shelfmark's UI text and look, researched 2026-12-01 (brief 22, nothing changed). The words are nearly clean (22 Change, 3 Owner, 14 Keep of 39 findings; no AI vocabulary, no exclamation mark, no emoji, no em dash). The look is clean to the detector (0 hits on 190 files, with and without config); 15 judged findings, 3 Change (borderless inputs that drifted from the approved 3:1 edge), 12 Keep, 0 Owner. Built 2026-12-05 as task 30, the three owner calls kept and the two drawn strings taken curly.
updated: 2026-12-05
---

# AI tells in Shelfmark's text and look

Research for [brief 22](../briefs/done/22-find-the-ai-tells-in-the-ui-text.md). Nothing outside `corpus/` changed. The 22 words rows and the 3 look findings (9 rows)
are in [the todo](../todos/unslop-the-ui.md). The owner approved them on 2026-12-05 and
[task 30](../briefs/done/30-unslop-the-ui.md) built them with each owner call's recommendation. Strings below are copied from the
source as of 2026-12-01 and keep its apostrophes (straight in most places, curly in a few).

## Summary

| Part | Measure | Count |
|---|---|---|
| Words | UI string rows read (script-extracted from the AST, then read by hand; each ternary branch, template literal and JSX text piece once, repeats counted) | 1,215 in 93 files |
| Words | Files read | 137 non-test files in `web/src/` (the OCR folder and `test-books.ts` left out), `web/index.html`, `web/vite.config.ts`; 10 server files read at their message sites |
| Words | Findings | 39: 22 Change, 3 Owner, 14 Keep (a Keep row is a family of lines) |
| Words | Change, by pattern | 14 (colon as connector): 8. 11 (one thing, two wordings): 12. 29 (passive): 1. 25/27 (no cause, no next step): 1 |
| Words | Owner | 3 (curly or straight quotes; one drawn vague fallback; field names in server messages) |
| Look | Files given to the detector (all kinds it scans) | 190 (73 `.tsx`, 115 `.ts`, 1 `.css`, 1 `.html`); 44 of them tests |
| Look | Detector hits, by rule | 0 (none in any rule), with config and with `--no-config` |
| Look | Judged findings | 15: 3 Change, 12 Keep, 0 Owner |

Shelfmark has almost no slop in words. Messages name a cause and a next step, there is no puffery and no cheerful call.
The tells that remain are mechanical: eight sentences joined with a colon, nine failure messages that say "could not"
where the rest of the app says "couldn't", and a lookup button with three names. The look is the 2026-11-13 redesign, built close to
the board. One real drift: eight text inputs and a textarea lost the 3:1 edge the board and `wiki/decisions.md` give
fields.

## What was searched

- **Words.** `web/src/` (not `ocr/` or `library/test-books.ts`, not tests), `web/index.html`, `web/vite.config.ts` (the
  manifest names), and the server's message sites: `plugins/errors.ts`, `features/{backup,books,covers,lookup,views}/`,
  `features/recommendations/` (`job.ts`, `routes.ts`, `similar/job.ts`, `similar/rank.ts`). Not searched: tests,
  comments, seed data, book data.
- **Greps** (on the source and on the extracted strings): `—`, `–`, `…`, curly quotes, `!` inside strings, emoji ranges,
  the skill's vocabulary lists (patterns 1, 4, 7, 8, 9, 26, 31 and the filler words of 23 and 24), and `Oops|Whoops|Uh
  oh|Successfully|Something went wrong|Please |Welcome to|Get started|Let's|Click here`. The vocabulary, emoji,
  exclamation marks and chatbot phrases matched nothing. `Something went wrong` matched `web/src/library/LibraryPage.tsx:228`
  and the server's 500 text. Title case matched only proper names (`Link Ward`, `Ask Claude`, `From Claude`, `Open Library`).
  Then every string row was read, and every thing the interface names was listed with its names.
- **Look.** On 2026-12-01, from the repo root:
  `node <run folder>/impeccable/scripts/detect.mjs --json web/src web/index.html`. Stderr was empty, so it did not run
  degraded. Result `[]`. Again with `--no-config --no-design-system --no-inline-ignores`: `[]`. The repo has no
  `.impeccable/config.json`; it has `DESIGN.md` and `.impeccable/design.json`, which the first run could load, and
  the second skipped, so they changed nothing. Kinds: it reads `.ts`, `.tsx`, `.css` and `.html`, so all 190 files were
  in scope; Shelfmark has no PHP or other template. The JSON stayed in the session scratchpad. Then the stylesheet, the
  Library, Add, Book, Wishlist, Stats, Import and sign-in components were read against the product slop test, and
  `design/estate-redesign/` (README, critique, board notes, the seven canvases) and `DESIGN.md` for rulings.
- **Left out, and why.** `web/src/scanner/ScannerDemo.tsx` (loaded only when `import.meta.env.DEV`), the `NotYet`
  class (`web/src/account/actions.ts:13`, never thrown), the parsers at `web/src/add/shelves.ts:19` and
  `web/src/library/search.ts:8` (they match a dash, they don't show one), the `?camera` readout lines
  (`web/src/scanner/camera.ts:128,136`, a diagnostic shown only with that URL flag). Rendered checks (contrast at real
  sizes, overflow, motion) need a running app.

## The words, before and after

All 22 Change rows are in the todo. The ones that show each pattern best:

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/add/ResultSheet.tsx:757` (also 758, 759) | `Add a cover: take a photo of the front.` | `Add a cover. Take a photo of the front.` | 14 |
| `web/src/book/EditForm.tsx:184` | `Several authors: put & between them.` | `For several authors, put & between them.` | 14 |
| `web/src/library/bulk.ts:50` | `…wishlist books: only owned books sit on shelves.` | `…wishlist books, because only owned books sit on shelves.` | 14 |
| `web/src/import/ImportPage.tsx:277` | `The lookups stopped: the server can't be reached. Try again in a moment.` | `The lookups stopped because the server can't be reached. Try again in a moment.` | 14 |
| `web/src/book/EditForm.tsx:230` | `ISBN-10 or ISBN-13; the ISBN-10 is worked out from it.` | `ISBN-10 or ISBN-13. Shelfmark works out the ISBN-10 from it.` | 29 |
| `web/src/book/BookPage.tsx:142` | `Re-run lookup` | `Look up again` | 11 |
| `web/src/add/ResultSheet.tsx:749` | `Look it up again` | `Look up again` | 11 |
| `web/src/wishlist/Recommendations.tsx:316` | `The book did not save. Try again.` | `Not saved. Try again.` | 11 |
| `web/src/wishlist/useRecommendations.ts:62` | `The recommendations did not load.` | `The recommendations didn't load.` | 11 |
| `web/src/account/actions.ts:87` | `The backup could not be made. Try again.` | `The backup couldn't be made. Try again.` | 11 |
| `server/src/plugins/errors.ts:53` | `Something went wrong on the server.` | `The server hit an error. Try again in a moment.` | 25, 27 |

- **Colons.** Skill pattern 14 allows a colon before a list or an example. These eight put a reason or a second
  clause after one. The "Not saved: <cause>" and "The lookup didn't work: <cause>" prefixes are a label, kept (below).
- **One lookup, three names.** The Add screen's first button is `Look up` (`web/src/add/IsbnField.tsx:31`, used by
  `web/e2e/shots.spec.ts:35`), its retry is `Look it up again`, and a saved book's is `Re-run lookup`. The glossary's
  word is Lookup, and its `_Avoid_` line rules out "search, fetch, sync", not these. `Look up again` follows the
  first button. `web/src/book/BookDetails.tsx:131` names the button, so it moves with it.
- **Could not, did not.** Nine failure messages are written out in full where the rest of the app uses contractions. The proposal also
  folds `The book did not save.` into the app's own `Not saved. Try again.` (`web/src/add/words.ts:244`). These are the
  weakest rows: consistency only, and they can be dropped without losing a real tell.
- **The 500 text** is the one place that says where but not what to do. The new text adds the next step.

## The look, before and after

The detector had nothing to rule on, so these are the hand-read findings.

| File and line | What is there | Verdict | Rule or test point |
|---|---|---|---|
| `web/src/auth/Field.tsx:24`, `web/src/add/ManualForm.tsx:36`, `web/src/book/TagsField.tsx:62`, `web/src/book/EditForm.tsx:93`, `web/src/add/CipReader.tsx:280` | Text inputs and textareas with `rounded-field bg-field` and no border: a grey fill on white, about 1.2:1 | Change: add `border border-outline` and `rounded-control` (8 px), as `web/src/add/IsbnField.tsx:92` and `web/src/layout/SearchField.tsx:39` already do | Mismatched form controls; drift from `wiki/decisions.md` (2026-11-13: fields get a 3:1 `outline` edge), DESIGN.md "Inputs / Fields", board notes line 13 and the canvases' `.field` |
| `web/src/library/FilterPanel.tsx:332,374,481,499` | The Filter panel's four value inputs: `rounded-control bg-field`, no border | Change: add `border border-outline` | Same, one control styled two ways |
| `web/src/book/EditForm.tsx:93` | `h-10.5 h-auto` and `px-3 px-3` in one class string | Change: drop the repeats | Dead classes in a drifted control |
| `web/src/add/AddBookPage.tsx:335` | A radial gradient vignette over the camera stage | Keep: DESIGN.md "The camera stage" draws it so the sheet holds its edge over a bright picture | Glows and radial halos |
| `web/src/add/CipReader.tsx:95` | `shadow-[0_0_0_9999px…]` dimming outside the crop box | Keep: a crop scrim, not decoration | Border and shadow |
| `web/src/styles/index.css:128` | `--shadow-float`: a 12 px 32 px soft shadow plus a 1 px hairline | Keep: floating menus and sheets only; DESIGN.md "Float", and cards carry no shadow | Thin border with a wide soft shadow |
| `web/src/book/BookDetails.tsx:55,100`, `web/src/layout/Page.tsx:70` | Flat white islands on the ground, none inside another | Keep: the board's round 2 put the islands back; the critique's `nested-cards` hits were specimen panels (`design/estate-redesign/critiques/shelfmark.md:52`) | Cards in cards |
| `web/src/styles/index.css:32` | Cool gray ground `#eceef1`, not warm paper | Keep: the owner's call of 2026-11-29, in `log.md` (line 917 on) and brief 21, not `decisions.md` | Drift, ruled |
| `web/src/styles/index.css:153`, `web/src/add/ResultSheet.tsx:223` | An infinite sliding progress bar; the Library skeleton is still (`web/src/library/LibraryStates.tsx:4`) | Keep: `ease-out`, no bounce, no pulse; DESIGN.md "Motion" collapses it under reduced motion | Gratuitous motion, pulsing dots |
| `web/src/layout/TabBar.tsx:18` | An icon over a label | Keep: drawn, a standard phone tab bar | Icon tile over heading |
| `web/src/stats/StatsPage.tsx:114` | Three count cards with a large figure | Keep: the page's content, not a hero-metric template; the page isn't drawn | Slop test |
| `web/src/library/LibraryStates.tsx:53`, `web/src/wishlist/Recommendations.tsx:36` | Literata on page and section heads | Keep: owner-approved type (board ask 1) | Display font in labels |
| `web/src/wishlist/AskClaudeDialog.tsx:13` | Numbered circles 1 to 3 on the three steps | Keep: a real sequence the reader follows in order | Numbered section labels |
| `web/src/add/words.ts:104` and `web/src/add/ResultSheet.tsx:261` | The draft's meta line reads `Polirom · 2021 · 218 pages` (middle dots) | Keep: brief 09 recorded it as a deviation ("the draft's meta line keeps "Penguin Classics · 2003" (the copy rule), only the book page splits publisher and year", `briefs/done/09-a-redesign-with-hallmark-on-the-estate-board.md:95`) | Dot-joined line |
| `web/src/library/LibraryStates.tsx:50`, `web/src/wishlist/WishlistPage.tsx:39` | Empty states are a heading, a sentence and a button | Keep: no illustration, no icon tile | Decorative illustration |

Searched and not found: gradient text, purple-to-blue palette (the accent is a teal, `web/src/styles/index.css:45`),
glows, eyebrow chips, bounce or pulse, all-caps body text (no `uppercase` class), emoji used as icons
(`web/src/components/icons.tsx` is hand-drawn SVG).

## Keep rows, words

| Where | Text | Reason |
|---|---|---|
| `web/src/library/LibraryPage.tsx:239`, `web/src/add/words.ts:92`, `web/src/add/ResultSheet.tsx:219`, `web/src/library/Pager.tsx:20` | `Every book you add lands here, ready to sort, filter and search.`, `Nothing found for ${isbn13}.`, `Still looking. Open Library can take a few seconds.`, "books 1 to 10 of 27" | Word for word on the board's canvases |
| `web/src/add/ResultSheet.tsx:68-70, 344, 362` | `Scan the next one`, `Add another copy`, `Already in your library`, `Discard this scan` | Named in `wiki/design.md` (lines 143-153) |
| `web/src/auth/messages.ts:3-103` | 26 sign-in and account messages | Each names the cause and the next step; `Wrong username or password.` |
| `web/src/add/words.ts:164,239-244` | `The lookup didn't work: ${error.message}`, `Not saved: ${error.message}` | A status label then the cause, one form app-wide; `web/src/add/words.test.ts:154,162` assert it |
| `web/src/library/BulkDialogs.tsx:49,184`, `web/src/library/ViewDialog.tsx:77`, `web/src/book/CoverPanel.tsx:15` | `The books weren't moved. Try again.`, `The view wasn't saved. Try again.`, `The cover wasn't changed` | Passive, but the actor is Shelfmark and the next step is stated (29: passive is fine when the actor doesn't matter) |
| `web/src/add/words.ts:78`, `web/src/scanner/CameraScanner.tsx:84` | `may still have it`, `Another app may be using it, or the barcode reader didn't load.` | Real uncertainty, not hedging (24) |
| `web/src/account/WardLinkDialog.tsx:29`, `web/src/wishlist/AskClaudeDialog.tsx:75`, `web/src/wishlist/Recommendations.tsx:20` | `Link Ward`, `Ask Claude`, `From Claude` | Proper names and a glossary term (17). `Ask Claude` and `From Claude` superseded 2026-12-02: renamed to "Ask your AI" and "From your AI" by [task 23](../briefs/done/23-three-small-fixes-separators-isbn-fill-ask-your-ai.md) |
| `web/src/book/EditForm.tsx:302`, `web/src/library/ViewDialog.tsx:111` and about 40 more | `Saving…`, `Deleting…`, `Signing in…` | Name a real wait; the `…` is progress, not a button that opens nothing |
| `web/src/library/BulkBar.tsx:101-112`, `web/src/library/ViewsMenu.tsx:73-81` | `Move to shelf…`, `Add tags…`, `Delete…`, `Rename…` | Menu items that open a dialog: the correct use of the ellipsis |
| `web/index.html:15`, `web/vite.config.ts:141`, `web/src/layout/Page.tsx:44` | `A catalog of the physical books at home.`, `${title} · Shelfmark` | One description in both places; a separator in a page title |
| `web/src/add/CipReader.tsx:42` | `No “Descrierea CIP” heading in this photo.` | Quotes a Romanian heading the book prints; the quotation is data (curly marks counted in Owner call 1) |
| `web/src/wishlist/Recommendations.tsx:127,184`, `web/src/account/ChangePassword.tsx:260` | `Shelfmark’s own model compares your books with Open Library’s and keeps the closest.` | Names the mechanism and the real wait |
| `web/src/wishlist/WishlistPage.tsx:46`, `web/src/book/DeleteBook.tsx:41,57`, `web/src/auth/LoginPage.tsx:71`, `web/src/pwa/OfflineNotice.tsx:27` | `Sign in to your library.`, `This can’t be undone.`, `Your library will be back when you are.` | Plain, one fact each |
| `web/src/import/ImportPage.tsx:55,56`, `web/src/add/ResultSheet.tsx:623` | `Not UTF-8, so read as windows-1250 (Central European). Check the accents below.` | A term of art with a next step |

## Owner calls

1. **Curly or straight quotes (pattern 19).** The estate-wide call, as it lands here. Counts: curly apostrophes on 10
   lines in 5 files (`web/src/book/BookPage.tsx:47,48,59`, `web/src/book/DeleteBook.tsx:57`,
   `web/src/pwa/OfflineNotice.tsx:27` as `&rsquo;`, `web/src/wishlist/Recommendations.tsx:127,184`,
   `web/src/wishlist/AskClaudeDialog.tsx:85,105,106`); curly double quotes on 18 lines in 12 web files and 4 lines in 2
   server files (`server/src/features/views/store.ts:16`, `server/src/features/recommendations/similar/rank.ts:22-24`);
   straight apostrophes in about 84 string rows in 26 files. The board's canvases draw curly apostrophes in five
   strings and no curly double quotes. Three of the five are curly in the code; two are straight:
   `web/src/library/LibraryPage.tsx:221` (`Your books didn't load`) and `web/src/add/words.ts:165` (`The lookup
   didn't work. Try again.`).
   - Keep the mix: the board's three strings stay curly and no pass is spent on the rest.
   - One rule, straight: follows the skill. Moves the 10 curly lines, the 22 double-quote lines and the board's five.
     Tests that assert curly: `web/e2e/shots.spec.ts:70,74`, `web/src/library/filters.test.ts:186`,
     `web/src/library/bulk.test.ts:56`.
   - One rule, curly: follows the board. Moves about 84 straight rows. Tests that assert straight:
     `web/e2e/ward-link.spec.ts:63,70,112`, `web/src/add/words.test.ts:165,253`, `web/src/auth/auth.test.ts:93`.
   - Recommendation: keep the mix, and take the two drawn-straight strings to curly only if the estate call is curly.
     No Change rows hang on it.
2. **`Something went wrong on the way.`** (`web/src/library/LibraryPage.tsx:228`) is the fallback under the
   Library's error title, drawn on the board. It shows only when the server sent no message.
   - Keep: the title (`Your books didn't load`) and the `Try again` button already give the cause and the step.
   - Reword to `The books couldn't be loaded. Try again.`, which repeats the title.
   - Recommendation: keep.
3. **Field names in server messages that reach the screen.** The reader can see `Not saved: isbn13: must be 13
   digits starting with 978 or 979` (`web/src/add/words.test.ts:162`; built at `server/src/plugins/errors.ts:11-13`),
   `isbn: …` (`server/src/features/lookup/routes.ts:64`), `ids: …`
   (`server/src/features/books/routes.ts:26`) and, after a cover pick, `The cover wasn't changed: url: the image is
   larger than 2 MB.` (`server/src/features/covers/service.ts:44`).
   - Keep: the client's forms catch nearly all of these first, and the prefix tells you which field.
   - Strip the prefix on the server and reword; tests in `server/src/features/covers/service.test.ts` and
     `words.test.ts` move.
   - Recommendation: keep.

## What the pass would do

- **Words.** `web/src/add/ResultSheet.tsx`, `web/src/book/{EditForm,BookPage,BookDetails}.tsx`,
  `web/src/add/words.ts`, `web/src/library/{bulk.ts,BulkDialogs.tsx}`, `web/src/import/ImportPage.tsx`,
  `web/src/account/actions.ts`, `web/src/wishlist/{AskClaudeDialog.tsx,Recommendations.tsx,useRecommendations.ts}`,
  `server/src/plugins/errors.ts`, `server/src/features/backup/routes.ts`.
- **Look.** `web/src/auth/Field.tsx`, `web/src/add/ManualForm.tsx`, `web/src/add/CipReader.tsx`,
  `web/src/book/{TagsField,EditForm}.tsx`, `web/src/library/FilterPanel.tsx`. The 42 px height stays.
- **Tests that move.** `web/src/library/bulk.test.ts:45` (the `Left out` line) and `server/src/plugins/errors.test.ts:8`
  (the 500 text, used by its other tests). `web/src/add/words.test.ts:208` still passes (`toContain("This is the offline
  answer")`). No e2e spec asserts a changed string; `web/e2e/shots.spec.ts:35` clicks `Look up`, which stays.
- **Found while reading, outside the counts.** `web/src/wishlist/AskClaudeDialog.tsx:85` says `up to 30 books` while
  `RECOMMENDATIONS_MAX` (`shared/src/recommendations.ts:3`) sets it; `web/src/auth/messages.ts:73` hardcodes `8` where
  `web/src/account/ChangePassword.tsx:24` has `MIN_PASSWORD_LENGTH`. Both are in the todo.
- **Deploy.** The server files change, so `node cli.ts shelfmark all` from vps-deploy (`deploy` alone if the owner drops
  the two server rows). It rebuilds the container, so it is an owner step.
- **Size.** Sonnet, three commits (the words in `web/`, the two server rows, the inputs). `npm run check` once at the end.
