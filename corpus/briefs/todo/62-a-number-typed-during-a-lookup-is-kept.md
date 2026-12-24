# Task 62: A number typed during a lookup is kept

**Depends on:** none.

**Builder:** Sonnet: one condition where the field is cleared, and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The ISBN field can be typed in while a lookup runs. When the answer comes and its book is saved or closed, the field
is
emptied, and a next number that was typed there in the meantime is lost.

`web/src/add/IsbnField.tsx:40-51` keeps its text to itself. `web/src/add/AddBookPage.tsx:216`, `:240` and `:254` call
`reset()` after a save, a buy and a Cancel, and `reset()` (`web/src/add/IsbnField.tsx:47-51`) empties the field
whatever is in
it. The sheet under the field is replaced by the answer to the number that was asked (`web/src/add/flow.ts:372-374`),
and it
names that book. Read in the code; typing during a lookup was never tried.

## Decisions

All settled. None is open.

- **The answer still replaces the sheet.** It belongs to the number that was looked up, and the sheet shows which one.
  A lookup
  that ended because somebody typed would throw away an answer that is almost there.
- **The field is emptied only when it still holds the number of the sheet that closes.** Any other text stays, with
  the cursor
  where it is.
- **The comparison is on the parsed number** (`parseIsbn` from `@shelfmark/shared`), so hyphens and an ISBN-10 of the
  same book
  still count as the same.
- **Saved books, the scan queue and the lookup's answers aren't touched.** Only the text in the field is.

## Files you OWN

- `web/src/add/IsbnField.tsx`, `web/src/add/AddBookPage.tsx`, one new test beside them

## Files you must NOT touch

- `web/src/add/flow.ts`, `web/src/offline/`, the server

## What to do

1. Show it first: a test on the real field that submits one ISBN, types another, and then resets as a save does. If
   the second
   number survives, stop, write down why, and change nothing.
2. Give `reset` the number of the sheet that closes, and keep other text.
3. The lookups in the test and in the walk are answered by a stand-in. No call goes to a book source.

## Acceptance

- A number typed during a lookup is still in the field after the first book is saved, after it is bought from the
  wishlist,
  and after Cancel.
- With nothing else typed, the field is empty and has the focus after each of the three, as today.
- In a browser against a server stand-in that holds the lookup for five seconds, the builder types the second number,
  saves the
  first book, and presses Look up for the second.
- `npm run check` exits 0.
