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

## Outcome (2026-12-24)

`reset` of the ISBN field takes the number of the sheet that closes. The field is emptied when it holds that number, in any
way of writing it, or nothing; any other text stays, with the cursor where it was and with what the field says is wrong
with it. The field gets the focus either way, as before.

`currentIsbn` of the add flow knows no number for a lookup that failed, nor for the by-hand form opened from one. Those
two sheets would have left their own number in the field, so `AddBookPage` reads it from the sheet itself.

`web/src/add/AddBookPage.test.ts` is new: the real page, field and sheets, with a server that holds the lookup's answer
until the test gives it. Eleven of its 21 tests failed before the change: another number, or the start of one, was gone
after a save, a buy, a Cancel and the two ways to discard a failed lookup. The other ten passed before and after: the
same number leaves the field.

In Chrome at 1280 and at 390 px, with a stand-in that holds the lookup for five seconds: the second number was gone
after each of the three before the change, and is there after it. Then Look up asked for the second number. No request
went to a book source.

The checked model of the scan queue watches `AddBookPage.tsx`. The text in the field is not in the model, so the model did
not change; every run gave its recorded result, the replay passes, and the file is recorded again.

Not tried: a real phone, and a hand scanner that types into a field with text in it.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
