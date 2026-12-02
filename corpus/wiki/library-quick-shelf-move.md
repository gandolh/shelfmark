---
summary: How Shift ticks a range of rows in the Library and how the Shelf cell moves one book, or every ticked book, to another shelf in one pick (task 25, 2026-12-02): the anchor rules, the combobox, the ticked-row rule and the result line.
updated: 2026-12-02
---

# Range ticks and the quick shelf move

Shift ticks a range: Shift+click on a row's box, or Shift+Space on a focused box (and Shift+click on a
cover once one is ticked, on the desktop), sets every row between the anchor and this one to the anchor's state, on the
page on show ([selection.ts](../../web/src/library/selection.ts) `toggleRange`). The anchor is the last box clicked
without Shift; it resets when the selection clears, and an anchor off the page leaves a Shift-click a plain tick. The
Shelf cell of an owned book is a quick move on the desktop
([ShelfCell.tsx](../../web/src/library/ShelfCell.tsx), Base UI's Combobox in
[ShelfCombobox.tsx](../../web/src/library/ui/ShelfCombobox.tsx)): hover or focus shows a chevron, and the popup lists
the shelves with their counts, filters as you type and offers "Move to “name”" for a new one (a name that matches an
existing shelf in another case lands on that shelf, `matchShelf`). One pick sends the bulk request at once. On a ticked
row it moves every ticked book ("Move 8 selected books to…"); on an unticked row only that book, and the selection stays.
Wishlist books show no button and are reported as left out. Ticks still clear on a page turn, sort, filter, search or tab
change. On the phone the Actions menu's Move to shelf stays the way.

Selection itself (the boxes, the header box, the Select all band and the bulk bar) is in
[library-table.md](library-table.md).
