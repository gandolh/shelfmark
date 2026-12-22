# Task 43: A second copy is saved only when you ask for one

**Depends on:** none. Build it before tasks 44 to 46.

**Builder:** Sonnet: the design is settled and modelled, and the tests are written.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by [task 38](../done/38-a-checked-model-of-the-scan-queue.md), which checked the scan queue in every
order of its steps and replayed what broke.

## Context

`POST /api/books` always makes a new book. Whether the library has the book already is asked only by the lookup before
it, and that answer can be old by the time you press Save. These paths each end with two copies of one book, and nobody
pressed "Add another copy":

1. The server stores the book, and its answer is lost on the way back. The page says "Not saved: saving needs the
   network". You press Save again.
2. Two tabs, or the installed app and a tab, have the same waiting scan. Both looked it up while the library didn't have
   it. You save it in one, and later in the other.
3. A book waits to be looked up. You are online again and scan it a second time, and save it. "Ready to confirm (1)" is
   still there with its old answer. You review it and save.
4. You press Save on a waiting scan, go to the library while it says "Saving…", come back, and save it again.
5. The library has the book, but the lookup is refused, for example during a restart of the server. You press "Add by
   hand" and save. Nothing says that you have it.

In path 1 the page also says "Not saved" about a book that is saved.

**What it costs you:** a book twice in the library, which you find by chance and delete by hand.

The model is `Copies` and `NoAnswer` in the [verify-scan-queue
skill](../../../.claude/skills/verify-scan-queue/SKILL.md). Two smaller fixes break: a name for each save, so that a
repeat is known (paths 3 and 5 stay), and a refusal that "Add another copy" lifts (that copy is stored twice when its
answer is lost).

## Decisions

All settled. None is open.

- **The page sends `knownCopies` with the book:** how many books with this ISBN it had shown you. That is `owned` plus
  `wishlisted` of the sheet's lookup when the ISBN is the same one, and 0 in every other case. Wishes count, so a wished
  book added by hand no longer leaves its wish behind.
- **The server refuses when it has more than that,** with the code `conflict` (409) and "This book is already in your
  library." It counts and creates with no `await` between the two. Without the field, or without an ISBN, it does what
  it does today, so CSV import and an app from before the update keep working.
- **After a refusal the sheet turns into the one for a book you have:** "Already in your library" or "On your wishlist",
  with "Add another copy" on it. The page builds it from a fresh book list, never from another lookup.
- **When a save gets no answer, the page doesn't claim to know.** For the codes `network` and `bad_response`: "Shelfmark
  didn't answer, so the book may be saved already. Save it again when you're online. A book that is there isn't added
  twice." For a book without an ISBN the second half is "Look in your library before you save it again."
- **Not here:** a cover photo taken on a sheet that ends in a refusal is dropped. The book's page takes one.

## Files you OWN

- `shared/src/book.ts`, `server/src/features/books/routes.ts`, `web/src/api.ts`, `web/src/books/store.ts`
- `web/src/add/AddBookPage.tsx` (`save`), `web/src/add/flow.ts` (one event), `web/src/add/words.ts` (`saveFailure`), and
  the tests beside all of these
- `web/src/offline/queue.replay.test.ts`: only `.fails`, as below
- `.claude/skills/verify-scan-queue/`

## Files you must NOT touch

- The lookup, the import, the recommendations

## What to do

1. Add `bookSaveSchema` in `shared/src/book.ts`: `bookCreateSchema` with an optional `knownCopies`. `POST /api/books`
   takes it, and takes the field off before `create`.
2. Send the field from `save`. On `conflict`, refresh the books and dispatch a new event that ends in `answered(...)`.
   It keeps the scan the sheet came from, as "Edit details" does, so "Scan the next one" ends that scan.
3. Write the two sentences. `words.test.ts`, "marks a lookup or save that never reached the server", changes with them.
4. Follow "When a finding is fixed" in the skill for `NoCopyNobodyAskedFor` and `WhatThePageSaysIsTrue`.

## Acceptance

- Six tests in `queue.replay.test.ts` lose their `.fails` and pass: "the library has one copy" five times, and "the page
  doesn't say that a stored book is not saved".
- A route test: the same body twice with `knownCopies: 0` answers 201, then 409, and the library has one book. With
  `knownCopies: 1` the second one is 201. Without the field both are.
- `npm run check` exits 0. Deploy step: `all`, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 43)".

- The six replays lost their `.fails` and pass. The route test is `server/src/features/books/routes.test.ts`.
- `saveFailure` takes the book being added as a second argument. The new sentences are for the add page's save and
  "I bought it" only: deleting, a cover or an edit keep their "Not saved" and the callers that rewrite it. So the old
  assertion in `words.test.ts` stays, and a new test covers the new sentences.
- After a refusal the page asks for a book list made after the refusal (`reloadBooks`). If that list fails and shows
  no copy, the sheet says "Not saved: This book is already in your library."
- The model has two new configs that keep the old values: `Queue.adds-another.cfg` and `Queue.says-not-saved.cfg`.
  All 22 give their recorded result.
- `docs/user-flows.md`, the scan chart, now shows the refusal.
