# Task 41: An unreachable server is not an empty wishlist

**Depends on:** none.

**Builder:** Sonnet: two pages.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

When Shelfmark can't load your books, the wishlist and the stats say so and offer to try again.

Both pages handle "loading" and "empty" only. With the server down and nothing loaded yet,
`web/src/wishlist/WishlistPage.tsx:37` says "Your wishlist is empty" and offers to add a book, and
`web/src/stats/StatsPage.tsx:39-42` says "No owned books yet". The books store sets the status `error` in this case,
and the library page and the book page already show it.

## Decisions

All settled. None is open.

- **Both pages use the message and the retry button the library page has**, checked before the empty state.
- **With books already loaded, a failed refresh changes nothing** on these pages.

## Files you OWN

- `web/src/wishlist/WishlistPage.tsx`, `web/src/stats/StatsPage.tsx` and their tests

## Files you must NOT touch

- The books store

## What to do

1. Find the library page's error state and move it to a shared component if it is written in place.
2. Use it in both pages and test each with a failed first load.

## Acceptance

- Neither page shows its empty sentence after a failed load, and the button loads the books again.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 41)".

- The library page's error state is now `BooksLoadError` in `web/src/library/LibraryStates.tsx`; the library page, the
  wishlist and the stats use it.
- One test per page renders it after a failed first load; both failed without the change.
- In a browser, against a stand-in API whose first book list fails, the wishlist showed the message and "Try again"
  loaded the books. The stats page was not walked.
- Deploy: `node cli.ts shelfmark deploy`, not done.
