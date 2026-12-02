# Task 24: The filter list keeps the filters worth having

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task the Library's "Filter by" list shows 12 columns, not about 29, and the other columns can still be
sorted, shown and saved in views as before.

## Context

On 2026-12-02 the owner said: "Can we extract only the filters that are interesting for filters and keep them in the
dropdown. I can see someone filtering by author but not by Notes or series."

Today [FilterPanel.tsx](../../../web/src/library/FilterPanel.tsx) builds one `LIST` of every column (the eight in `FIRST`,
then 21 more sorted by label) and uses it twice: as the "Filter by" rows and, through `SORTABLE`, as the "Sort by"
options. [library-table.md](../../wiki/library-table.md) says every column gets a filter type (text, pick-list, number,
date, yes/no). The panel is a list of rows, each opening that column's editor.

## Decisions

All settled. None of them is open.

- **Filter by keeps 12 columns, in this order:** Shelf, Status, Authors, Language, Year, Tags, Rating, Publisher, Format,
  Condition, Signed, Added. Reason: these are the questions a home library gets asked ("what is on this shelf", "what
  haven't I read", "all by this author", "which are in Romanian", "my 5-star books", "signed copies"). A pick-list or
  a short text search over a field with a small set of values is useful; a free-text field nobody searches by is not.
- **Dropped from Filter by:** Book (the title; the search box already finds it), Subtitle, Series, Series number, ISBN,
  Barcode, Pages, Notes, Description, Subjects, Acquired on, Acquired from, Price, Currency, Cover, Source, Changed. They
  stay as columns, stay sortable, and the search box still reads the text columns as it does today.
- **Data and saved views are untouched.** A saved view or the remembered layout that already holds a filter on a
  dropped column keeps working: the filter still applies, still shows as a chip in `FilterChips`, and can be removed
  from the chip. Only the way to start a new filter on that column goes. Do not migrate or clear saved views.
- **Sort by keeps every column.** Split `SORTABLE` from `LIST`: build it from all columns as today, not from the
  filter list.
- **Where the order lives:** one `FILTERABLE` constant (an ordered `ColumnId` list) replaces `FIRST` plus the long
  list, so the next change is a one-line edit. A test pins its contents and that every id exists in `columns.ts`.
- Overrides nothing in the approved design; [library-table.md](../../wiki/library-table.md) lists the filter types per
  column, so update it to say which columns offer a filter.

## Files you OWN

- [FilterPanel.tsx](../../../web/src/library/FilterPanel.tsx), [filters.test.ts](../../../web/src/library/filters.test.ts) or a new test beside it
- `corpus/wiki/library-table.md` (the filter paragraph), `DESIGN.md` only if it lists the filters, the outcome, `log.md`

## Files you must NOT touch

- `columns.ts`, `filters.ts` logic, `FilterChips.tsx`, saved-view code, the server, the column picker.

## Steps

1. Before shot: the Filter panel, 1280x800 light and 390x844 dark.
2. Replace `FIRST` and the long list with `FILTERABLE`; build `SORTABLE` from every column in `columns.ts`.
3. Test: the panel lists exactly the 12; a saved filter on `notes` still produces a chip and still filters.
4. After shots, same sizes. Update the wiki.

## Acceptance

- [ ] The "Filter by" list shows exactly the 12 columns above, in that order, for Owned; Wishlist shows those that apply
  to it (`columnsIn`).
- [ ] "Sort by" still offers every column it offered before (compare the two lists in the test).
- [ ] A saved view with a filter on Notes still loads and filters, and its chip removes it.
- [ ] Before and after shots are in `corpus/verify/2026-12-02-filter-list/`.
- [ ] `npm run check:fast` and the changed test files pass; run `npm run check` once at the end.

## Owner steps

- Look at the after shots.
- `node cli.ts shelfmark deploy` from the vps-deploy checkout (web only; carries tasks 23 and 24 together).

## Owner decisions

- Asked 2026-12-02 (owner): keep only the interesting filters in the dropdown. Which 12 is the controller's call
  (owner may overrule): add or drop a column by editing `FILTERABLE`.

## Outcome

- `FILTERABLE` (an ordered `ColumnId` list in `FilterPanel.tsx`) replaces `FIRST` and the long list: Shelf, Status,
  Authors, Language, Year, Tags, Rating, Publisher, Format, Condition, Signed, Added. `SORTABLE` is built from every
  column that is not `showOnly` (Readers), sorted by label, as before: the test compares it with the 29 ids the old list held.
- Saved filters on dropped columns are untouched; the test checks a Notes filter still yields a chip and still filters.
  `FilterPanel.test.ts` also pins the 12 and that each id exists, and that Wishlist drops Shelf and Condition.
- Shots: `corpus/verify/2026-12-02-filter-list/` (before and after, the Filter panel at light 1280 and dark 390, taken
  on a scratch library of six books). `npm run check` exits 0. Web only; Ready for deploy.
