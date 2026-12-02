# Task 25: Rename or merge a shelf in one step

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task the account menu has "Shelves…", a dialog that lists every shelf with its book count and lets the
owner rename one, or move all of its books onto another shelf, in one confirmation.

## Context

On 2026-12-02 the owner said: "Create a way to change shelfs quickly in a bulk (e.g someone used the wrong shelf for
sometimes and now they want to move it)."

Today the only way is the bulk bar: filter by Shelf, tick the page or "Select all", then Move to shelf… in
[BulkBar.tsx](../../../web/src/library/BulkBar.tsx) ([BulkDialogs.tsx](../../../web/src/library/BulkDialogs.tsx)
`ShelfDialog`). It works, and a typo in a shelf name ("Living room · A2" typed "Living rom · A2" on 40 books) is
exactly when it is slow: four steps and a selection that clears on every filter or page change
([library-table.md](../../wiki/library-table.md)). A shelf is a plain text column on `books.shelf`
([data-model.md](../../wiki/data-model.md)); there is no shelves table. The server's `POST /api/books/bulk` with
`{ ids, change: { kind: "shelf", shelf } }` is one transaction, takes up to 10,000 ids and skips wishlist books.
`shelfChoices` in [bulk.ts](../../../web/src/library/bulk.ts) already counts owned books per shelf and
`matchShelf` in [shelves.ts](../../../web/src/add/shelves.ts) matches a name case-insensitively.

## Decisions

All settled. None of them is open.

- **One dialog, "Shelves…", in the account menu** next to "Export library" in
  [AccountMenu.tsx](../../../web/src/layout/AccountMenu.tsx). Reason: the app keeps three places only (Library, Add a
  book, Wishlist; [decisions.md](../../wiki/decisions.md)), and this is a rare housekeeping job like Export. It works on
  the whole library, so it needs no selection.
- **The dialog is a list:** shelf name, count of books, a "Rename…" button per row. Sorted by name, numbers natural
  (`A2` before `A10`) with the same collator the Filter panel uses. A library with no shelves says "No book has a shelf
  yet."
- **Rename opens a small form in the same dialog:** one text field prefilled with the name, a "Save" button. The result
  line before saving says exactly what will happen: "Moves 40 books to “Living room · A2”." If the typed name
  matches another existing shelf (`matchShelf`, case-insensitive) the line says "Moves 40 books onto the shelf
  “Living room · A2”, which already holds 12." and the button reads "Merge". If the name is empty, the shelf is not
  cleared here (the bulk bar's "No shelf" stays the way to do that). Typed names go through `normalizeShelf`.
- **No server change.** The web sends one bulk shelf change with the ids of every owned book on that shelf, read from
  the books already in memory (`useBooks`), through the existing `bulkChangeBooks` (the same call the bar makes, with
  the same stale-ids handling). Reason: the bulk endpoint is already one transaction; a second endpoint would
  duplicate its rules. Compare shelf names exactly as stored when collecting ids, so "A2" and "a2" typed differently
  count as two shelves until merged.
- **After the change** the dialog stays open, shows the new list with the counts, and says "Moved 40 books." in a
  status line. Done closes it. A failure shows "The books weren't moved. Try again." (the same wording as the bar's
  dialog) and changes nothing.
- **Base UI dialog** through the repo's `Dialog` wrapper like the other dialogs; focus returns to the menu item.
- The bulk bar's "Move to shelf…" stays as it is.

## Files you OWN

- `web/src/library/ShelvesDialog.tsx` (new), [AccountMenu.tsx](../../../web/src/layout/AccountMenu.tsx) (one item), a
  small helper and test beside [bulk.ts](../../../web/src/library/bulk.ts) for the wording and the ids
- `corpus/wiki/library-table.md` (a paragraph on Shelves…), `DESIGN.md` if it lists the account menu, the outcome, `log.md`

## Files you must NOT touch

- The server, the shared schemas, `BulkBar.tsx`, `ShelfDialog`.

## Steps

1. Build the helper: shelves with counts and ids from `books`, the "what will happen" sentence, and its unit test
   (rename, merge onto an existing shelf case-insensitively, a wishlist book on a shelf name is not counted).
2. Build the dialog and the menu item.
3. Shots: the dialog with the list and with the merge line, 1280x800 light and 390x844 dark.
4. Walk it once on the dev server with `npm run seed -w @shelfmark/server`: rename one shelf, merge two.

## Acceptance

- [ ] Account menu → Shelves… lists every shelf of owned books with its count.
- [ ] Renaming a shelf to a new name moves all its books in one request and the library table shows the new name.
- [ ] Typing an existing shelf's name (any case) says it will merge, and merges.
- [ ] The helper's test passes; `npm run check` exits 0.
- [ ] Shots are in `corpus/verify/2026-12-02-shelves-dialog/`.

## Owner steps

- Try it on a copy first: rename a shelf and press Back to the library.
- `node cli.ts shelfmark deploy` from the vps-deploy checkout (web only).

## Owner decisions

- Asked 2026-12-02 (owner): a quick bulk way to change shelves. The place (account menu), the list-and-rename shape
  and the no-server-change route are the controller's calls (owner may overrule).
