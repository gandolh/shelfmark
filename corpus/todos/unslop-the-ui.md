---
title: Unslop Shelfmark's UI text and look
created: 2026-12-01
status: promoted (task 30, [30-unslop-the-ui](../briefs/done/30-unslop-the-ui.md))
tags: [web, server, research]
---

The findings and the reasons are in [the wiki page](../wiki/ai-tells.md). Promoted 2026-12-02: the `Ask Claude` / `From Claude` names (task 23 renames them; no row here). This todo waits for the owner's go on it
and on its three owner calls. No brief is filed yet. Quoted strings keep the source's apostrophes. Proposed text is
written with straight apostrophes; it follows owner call 1.

## The words

### Add a book

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/add/ResultSheet.tsx:757` | `Add a cover: take a photo of the front.` | `Add a cover. Take a photo of the front.` | 14 |
| `web/src/add/ResultSheet.tsx:758` | `Add a cover: take a photo of the front.` | `Add a cover. Take a photo of the front.` | 14 |
| `web/src/add/ResultSheet.tsx:759` | `Add a cover: take a photo of the front.` | `Add a cover. Take a photo of the front.` | 14 |
| `web/src/add/ResultSheet.tsx:749` | `Look it up again` | `Look up again` | 11 |
| `web/src/add/words.ts:232` | `This is the offline answer: Shelfmark can't be reached, so it comes from the copy of your library on this device, as of ${asOf(answer.savedAt)}.` | `This is the offline answer. Shelfmark can't be reached, so it comes from the copy of your library on this device, as of ${asOf(answer.savedAt)}.` | 14 |

### Book page

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/book/EditForm.tsx:184` | `Several authors: put & between them.` | `For several authors, put & between them.` | 14 |
| `web/src/book/EditForm.tsx:230` | `ISBN-10 or ISBN-13; the ISBN-10 is worked out from it.` | `ISBN-10 or ISBN-13. Shelfmark works out the ISBN-10 from it.` | 29 |
| `web/src/book/BookPage.tsx:142` | `Re-run lookup` | `Look up again` | 11 |
| `web/src/book/BookDetails.tsx:131` | `Nothing recorded about this book yet. Edit adds details; Re-run lookup finds them from the ISBN.` | `Nothing recorded about this book yet. Edit adds details, and Look up again finds them from the ISBN.` | 11 (names the renamed button) |

### Library

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/library/bulk.ts:50` | `…wishlist books: only owned books sit on shelves.` (asserted by `web/src/library/bulk.test.ts:45`, which moves) | `…wishlist books, because only owned books sit on shelves.` | 14 |
| `web/src/library/BulkDialogs.tsx:84` | `as {wishlist === 1 ? "it is" : "they are"}: only owned books sit on shelves.` | `as {wishlist === 1 ? "it is" : "they are"}, because only owned books sit on shelves.` | 14 |

### Import

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/import/ImportPage.tsx:123` | `column of ISBNs works: the details can be looked up afterwards.` | `column of ISBNs works too, and the details can be looked up afterwards.` | 14 |
| `web/src/import/ImportPage.tsx:277` | `The lookups stopped: the server can't be reached. Try again in a moment.` | `The lookups stopped because the server can't be reached. Try again in a moment.` | 14 |
| `web/src/import/ImportPage.tsx:484` | `{plural(report.untried, "row", "rows")} not tried: the server stopped answering` | `{plural(report.untried, "row", "rows")} not tried because the server stopped answering` | 14 |

### Account, wishlist and failure wording (the weakest rows: consistency only)

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/account/actions.ts:81` | `The backup could not be downloaded. Check the connection and try again.` | `The backup couldn't be downloaded. Check the connection and try again.` | 11 |
| `web/src/account/actions.ts:87` | `The backup could not be made. Try again.` | `The backup couldn't be made. Try again.` | 11 |
| `server/src/features/backup/routes.ts:43` | `The backup could not be made. Try again.` | `The backup couldn't be made. Try again.` | 11 |
| `web/src/wishlist/AskClaudeDialog.tsx:61` | `The library could not be downloaded. Try again.` | `The library couldn't be downloaded. Try again.` | 11 |
| `web/src/wishlist/AskClaudeDialog.tsx:92` | `The prompt could not be copied. Select it here and copy it by hand.` | `The prompt couldn't be copied. Select it here and copy it by hand.` | 11 |
| `web/src/wishlist/Recommendations.tsx:316` | `The book did not save. Try again.` | `Not saved. Try again.` | 11 |
| `web/src/wishlist/useRecommendations.ts:62` | `The recommendations did not load.` | `The recommendations didn't load.` | 11 |
| `web/src/wishlist/useRecommendations.ts:91` | `The import did not start.` | `The import didn't start.` | 11 |
| `web/src/wishlist/useRecommendations.ts:100` | `Finding similar books did not start.` | `Finding similar books didn't start.` | 11 |

### Server

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `server/src/plugins/errors.ts:53` | `Something went wrong on the server.` (`server/src/plugins/errors.test.ts:8` holds it as a fixture and moves) | `The server hit an error. Try again in a moment.` | 25, 27 |

### Found while reading (no pattern; outside the counts)

- `web/src/wishlist/AskClaudeDialog.tsx:85` says `up to 30 books`; use `RECOMMENDATIONS_MAX` from `shared/src/recommendations.ts:3`.
- `web/src/auth/messages.ts:73` says `Use at least 8 characters.`; `web/src/account/ChangePassword.tsx:24` already has `MIN_PASSWORD_LENGTH`.

## The look

| File and line | Today | Fix | Rule |
|---|---|---|---|
| `web/src/auth/Field.tsx:24` | `rounded-field bg-field`, no border | add `border border-outline`, use `rounded-control` | Mismatched controls; `wiki/decisions.md` 2026-11-13 (3:1 field edge) |
| `web/src/add/ManualForm.tsx:36` | same | same | same |
| `web/src/book/TagsField.tsx:62` | same | same | same |
| `web/src/book/EditForm.tsx:93` | same, plus `h-10.5 h-auto` and `px-3 px-3` | same, and drop the repeated classes | same |
| `web/src/add/CipReader.tsx:280` | textarea `rounded-field bg-field`, no border | same | same |
| `web/src/library/FilterPanel.tsx:332` | `rounded-control bg-field`, no border | add `border border-outline` | same |
| `web/src/library/FilterPanel.tsx:374` | same | same | same |
| `web/src/library/FilterPanel.tsx:481` | same | same | same |
| `web/src/library/FilterPanel.tsx:499` | same | same | same |
