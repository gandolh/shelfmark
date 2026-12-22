# Task 54: Only your own books hide a recommendation

**Depends on:** tasks 39 and 40 change the same feature. Build one after the other, in any order.

**Builder:** Sonnet: one query and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A recommendation disappears when you look the book up and don't save it. Checking a book in a shop and putting it back
removes it from the list for good, and nothing says so.

`server/src/features/recommendations/store.ts:100-102` collects the works you "have" from every answer that Open
Library ever gave, not only from the answers for books in the library. `corpus/wiki/recommendations.md` describes the
second rule for repeats as a work "resolved for a library book".

Measured on the built server: a recommendation was on the list, another edition of the same work was looked up and not
saved, and the recommendation was gone. No book in the library had either ISBN.

## Decisions

All settled. None is open.

- **Only the cached answers whose ISBN is on a book in the library count.** Both collections count, as today.
- **Deleting a book brings its recommendation back,** unless it was dismissed.
- **Lookups stay cached.** Only the reading changes.

## Files you OWN

- `server/src/features/recommendations/store.ts` and its test

## Files you must NOT touch

- `server/src/features/lookup/`, the web app, `dedup.ts`

## What to do

1. Write the test: a recommendation, a cached answer for another edition, no book. It must be on the list. Then add
   the book, and it must be off the list.
2. Join `lookup_cache` with `books` on the ISBN in the prepared statement.

## Acceptance

- Both halves of the test pass, and the tests that are there still pass.
- `npm run check` exits 0. Deploy step: the server, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 54)".

- The statement that reads cached Open Library answers now joins `books` on the ISBN, so only a library book's answer
  counts.
- The test failed first: the list was empty with no book in the library. It also deletes the book and finds the
  recommendation back.
- Deploy: the server, not done.
