# Task 48: An import can be run twice without a second copy of every book

**Depends on:** none.

**Builder:** Sonnet: one flag, one stop condition and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

An import that breaks halfway can't be repeated safely. Books without an ISBN come in a second time, already ticked.

`web/src/import/rows.ts:140-162` calls a row "already in your library" only by its ISBN. Many older Romanian books
have none. And `saveRows` (`rows.ts:271-293`) stops for a lost network or a lost session, but not for a server that
answers 502, so each row that is left is sent and fails.

Measured with 300 rows without an ISBN and a server that answers 502 after the first 100: 100 saved, 200 failed, 300
calls. The same file read again flagged 0 rows as duplicates and ticked all 300. Saving it left 400 books where the
file has 300, with two copies of the first hundred.

## Decisions

All settled. None is open.

- **A row without an ISBN is "already in your library" when a book there has the same title and the same first
  author,** without looking at case, diacritics or extra spaces. A row without an author matches only a book without
  one.
- **The same rule finds a repeat inside the file,** and it looks at the same collections as the ISBN rule.
- **It only unticks.** The person can tick the row again, as with an ISBN.
- **A row with a valid ISBN keeps today's rule.** Two editions of one title are two books.
- **A status of 500 or more, or 429, stops the import** like a lost network, and the rows after it count as not tried.
  A 400 still fails only its own row.

## Files you OWN

- `web/src/import/rows.ts`, `web/src/import/rows.test.ts`
- `web/src/import/ImportPage.tsx`, only for the sentence that counts repeats, if it needs a change

## Files you must NOT touch

- The server, `web/src/add/`, `web/src/library/`

## What to do

1. Write the tests first: the second import from above, "Baltagul" beside "BALTAGUL ", a row with a title and no
   author, two editions with different ISBNs.
2. Fold the text with the helper the library's search uses (`web/src/library/search.ts`), don't write a second one.
3. Add the stop condition and a test with a 502, a 429 and a 400.

## Acceptance

- After an import that stopped, the same file read again has the saved rows unticked and the rest ticked. Saving it
  gives each book once.
- With a server that answers 502 after row 100, one more call is made and the report says 199 rows weren't tried.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-24)

A row without a valid ISBN is matched by title and first author, folded as the library's search folds, with runs of
spaces as one. An import stops at anything that can work later (no network, a lost session, 429, 500 and up); a 400 fails
its own row. `ImportPage.tsx` needed no change. Five new tests in `rows.test.ts` failed before the change.

**Two copies of one book in a file** are still two books: the second row comes in unticked as a repeat, as the brief
says, and saves a second book when it is ticked. So a second try leaves it unticked even when only the first was saved.

**A file changed between the two tries:** a row whose title or first author was edited no longer matches the saved book
and comes in ticked, which makes a second book. A row edited anywhere else still matches and stays unticked, so the edit
doesn't reach the saved book.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
