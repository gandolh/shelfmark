# Task 53: The arrow keys move through the table again

**Depends on:** none.

**Builder:** Sonnet: one selector and its check.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

In the library table the arrow keys, Page Up, Page Down, Home and End do nothing. The page scrolls or stays, and the
focus stays on the first book.

`web/src/library/BookTable.tsx:373` looks for the next row by the classes `.library-tick input` and
`.library-book__title`. No element has these classes since the styles moved to Tailwind. The covers view uses a
`data-book-index` attribute and is not affected.

Measured with 40 books: from the first title, Down, Down, End and Home each left the focus on the first title. From
the first checkbox, the same.

## Decisions

All settled. None is open.

- **Rows are found by a data attribute,** set on the checkbox and on the title link, as the covers view does.
- **Behaviour stays as task 1 (the library's pages) settled it:** the keys move within the page and stop at its first
  and last row.

## Files you OWN

- `web/src/library/BookTable.tsx`, `web/e2e/floor.spec.ts`

## Files you must NOT touch

- `web/src/library/CoversGrid.tsx`, the styles

## What to do

1. Set the attribute on both elements and use it in the selector. Keep the name in one constant, so a rename can't
   miss a place.
2. Search `web/src` for other selectors by class. `closest(".page")` in `BookTable.tsx:337` and `CoversGrid.tsx:77` is
   one more that matches nothing. It falls back on the body and is harmless, so only name it in the closing note.
3. Add a check to `floor.spec.ts` that presses Down, End and Home in the table.

## Acceptance

- From the first title: Down goes to the second, End to the last row of the page, Home back to the first. The same
  from a checkbox, with the focus staying in that column.
- The row with the focus is on screen and not under the header or the tab bar.
- `npm run check` exits 0. Deploy step: web only, the owner's.
