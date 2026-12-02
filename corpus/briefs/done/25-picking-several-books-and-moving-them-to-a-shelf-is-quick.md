# Task 25: Picking several books and moving them to a shelf is quick

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task, Shift ticks a range of rows in one go, and the Shelf cell moves a book, or every ticked book, to
another shelf in one step, without opening the bulk bar's dialog.

## Context

On 2026-12-02 the owner said: "Create a way to change shelfs quickly in a bulk (e.g someone used the wrong shelf for
sometimes and now they want to move it)." The first version of this brief read that as renaming or merging a whole
shelf. Asked the same day, the owner said they meant **some books**: a few books on a shelf are wrong and must move.

Today ([library-table.md](../../wiki/library-table.md), "Selection and the bulk bar"): a box before the columns ticks a
row ([BookTable.tsx](../../../web/src/library/BookTable.tsx) `SelectCell`), the header box ticks the page, a band offers
"Select all" across pages (Gmail's pattern), and the bulk bar's Move to shelf… opens `ShelfDialog`
([BulkDialogs.tsx](../../../web/src/library/BulkDialogs.tsx)). The selection lives in
[selection.ts](../../../web/src/library/selection.ts) and clears on a page turn, sort, filter, search or tab change;
the owner confirmed that on 2026-11-04 and it stays. Every tick is one click, and there is no range tick, so picking
eight scattered rows on a page is eight clicks, then three more for the dialog. A shelf is the plain text column
`books.shelf`; `POST /api/books/bulk` with `{ ids, change: { kind: "shelf", shelf } }` is one transaction and skips
wishlist books. `shelfChoices` ([bulk.ts](../../../web/src/library/bulk.ts)) counts owned books per shelf and
`matchShelf` ([shelves.ts](../../../web/src/add/shelves.ts)) matches a name case-insensitively.

## Decisions

All settled. None of them is open.

- **Shift ticks a range.** Shift+click on a row's box, or Shift+Space on a focused box, sets every row between the
  last box clicked without Shift (the anchor) and this one to the anchor's new state, on the page on show. The same in
  Covers with Shift+click once a cover is ticked. Gmail, Finder and GitHub all do this. The anchor resets when the
  selection clears. A plain click still toggles one row. The header box, the band and "Select all" are unchanged.
- **The Shelf cell is a quick move.** On an owned book, the Shelf cell gets a small button on hover and focus (the
  shelf name plus a chevron, the estate's select look) that opens a combobox: the existing shelves with their counts
  (`shelfChoices`, natural sort as in the Filter panel), a text field at the top that filters them, and "Move to
  “<typed>”" for a new name, matched case-insensitively with `matchShelf` so "living room" lands on "Living room".
  Picking one sends the bulk request at once; no second confirmation, because the change is one field and the result
  line says what happened. It is Base UI's Combobox under the base-ui skill's conventions.
- **If the row is ticked, the move takes every ticked book.** The combobox's title then reads "Move 8 selected books
  to…", and the request carries the reached books (`reachedBooks`), the same set the bulk bar would send. On an
  unticked row it moves only that book, and the selection is left alone. Wishlist books show no button (a shelf
  applies to owned books only), and a mixed selection says how many wishlist books it leaves out, as `ShelfDialog`
  does.
- **The result line and the selection behave as after a bulk change today:** the line under the tabs says "Moved 8
  books to “Living room · A2”.", and the selection stays so another change can follow.
- **Phone:** the Shelf cell shows only where the Shelf column is on show; on the phone layout the Actions menu's Move
  to shelf stays the way, and a long press still starts a selection. Range ticks are a desktop feature.
- **Nothing on the server changes.** No new route, no shelves table.

## Files you OWN

- `web/src/library/BookTable.tsx`, `web/src/library/CoversGrid.tsx`, `web/src/library/selection.ts` (a range
  helper) and their tests
- a new `web/src/library/ShelfCell.tsx` (the cell button and its combobox) and its test
- `web/src/library/bulk.ts` only if a helper needs exporting
- `corpus/wiki/library-table.md` (the selection section), `DESIGN.md` if it lists the cell controls, this brief's
  outcome, `corpus/log.md`

## Files you must NOT touch

- The server, `BulkBar.tsx` and `ShelfDialog`'s behaviour, the rule that ticks clear on a page, sort, filter, search or
  tab change.

## Steps

1. Before shots: the library at 1280x800 light with three rows ticked, and the Shelf column on show.
2. Add the range helper to `selection.ts` with tests (forward, backward, unticking a range, an anchor off the page
   after a page change resets).
3. Wire Shift+click and Shift+Space in `SelectCell` and the covers.
4. Build `ShelfCell` with the combobox; wire it for owned rows; the ticked-row rule; the result line.
5. After shots: a range ticked with Shift, the combobox open on a ticked row ("Move 8 selected books to…"), and the
   result line, at 1280x800 light and dark; the phone layout at 390x844 dark showing nothing new.

## Acceptance

- [ ] Shift+click and Shift+Space tick and untick a range on the page; tests cover both directions and the anchor reset.
- [ ] The Shelf cell moves one book, or every ticked book when its row is ticked, in one pick; a new name and a
      case-different existing name both land correctly (tests).
- [ ] Wishlist rows show no shelf button, and a mixed selection reports the wishlist books it left out.
- [ ] Before and after shots are in `corpus/verify/2026-12-02-quick-shelf-move/`.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the after shots.
- `node cli.ts shelfmark deploy` from the vps-deploy checkout (web only).

## Owner decisions

- Asked 2026-12-02 (owner): "change shelfs quickly in a bulk (e.g someone used the wrong shelf for sometimes and now
  they want to move it)". Asked back the same day whether a whole shelf or some books: "Some books". Range ticks, the
  Shelf cell's quick move and the ticked-row rule are the controller's calls. The 2026-11-04 rule that ticks clear on
  a page turn stays.

## Outcome (2026-12-02)

- `toggleRange` in `selection.ts` (forward, backward, unticking a range, no anchor or an anchor off the page falls back
  to one row); `LibraryPage` keeps the anchor in a ref and drops it when the selection clears. Shift+click and
  Shift+Space work on the table's boxes; Shift+click on a cover (desktop) once a cover is ticked.
- `ShelfCell.tsx` plus `ui/ShelfCombobox.tsx` (the Base UI import has to sit in a `ui` folder: check-base-ui rule 3).
  The pure parts are in `shelfMove.ts` (`shelfOptions`, `shelfMove`, `moveTitle`) with tests. `LibraryPage` sends the
  bulk request and writes the result line; a stale-book error says so as `BulkBar` does.
- The result line reads "Moved 8 books to Living room · A1." as after a dialog move: `describeResult` is unchanged, so
  it has no curly quotes round the shelf name (the brief's example had them).
- `onRowClick` now ignores clicks that bubble from a portal (the popup), or a pick would have opened the book.
- Shots in `corpus/verify/2026-12-02-quick-shelf-move/` on a scratch library of 27 made-up books; no lookups made.
  Taken before the last refactor (moving the Base UI import into `ui/`, no change in behaviour).
- `npm run check` exits 0. Web only: `node cli.ts shelfmark deploy`.
