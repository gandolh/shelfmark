# Task 63: An import says when a known book has other details

**Drawing:** design/63-an-import-says-when-a-known-book-has-other-details/, approved 2026-12-25. Where a number here
and the drawing differ, the drawing wins.

**Depends on:** none.

**Builder:** Sonnet: one more flag and one sentence, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A CSV file that was edited between two imports doesn't do what a person expects, and the page doesn't say so. A row
with a new
title comes in as a second book. A row with another edit stays unticked, and the edit never reaches the saved book.

`web/src/import/rows.ts:142-163` calls a row "already in your library" by its ISBN, or by its title and first author
when it has
none. That is what brief 48 decided. The preview then shows only "Already in your library"
(`web/src/import/ImportPage.tsx:29`)
and the count above the table (`web/src/import/ImportPage.tsx:314`). Found by the builder of brief 48.

## To draw first

The preview of an import, at 1280 px and at 390 px, light and dark:

- A second pill beside "Already in your library" on a row whose file gives something else than the saved book: "Other
  details".
- One sentence under the line that counts the repeats: "A row is matched by its ISBN, or by its title and first
  author. A book
  that is already here isn't changed."

## Decisions

All settled. None is open.

- **It only says it.** A saved book is never changed by an import, and a matched row stays unticked. Changing saved
  books from a
  file would be another feature.
- **"Other details" compares only what the file gives.** An empty cell or a column that the file doesn't have is no
  difference.
  Text is compared after trimming, numbers and dates by value.
- **The shelf, the status and the rating count too:** they are in the file, and the person may have edited exactly
  those.
- **A row with a changed title or first author gets no mark.** Nothing tells it from a new book, so the sentence
  covers it.
- **Stored data stays as it is:** no request is added, and the preview reads the list the page already has.

## Files you OWN

- `web/src/import/rows.ts`, `web/src/import/rows.test.ts`, `web/src/import/ImportPage.tsx`
- `corpus/wiki/import.md`, and a design folder for this brief's drawing

## Files you must NOT touch

- The server, `web/src/add/`, `web/src/library/`

## What to do

1. Tests first: the same row, a row with another publisher, a row with an empty publisher, a row with another shelf, a
   row
   matched by ISBN.
2. The flag, then the pill and the sentence as drawn.

## Acceptance

- The built page or window is captured beside the pictures in
  `design/63-an-import-says-when-a-known-book-has-other-details/`, and the outcome names every difference.
- The rows that are ticked by default are the same as before for every fixture in `web/src/import/rows.test.ts`, whose
  tests pass
  unchanged.
- An import of a file with an edited row on a throwaway library leaves the saved book's row in the database as it was.
- The captures look like the drawing.
- `npm run check` exits 0.
