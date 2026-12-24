# Task 58: The table and the covers watch the body by name

**Depends on:** none.

**Builder:** Sonnet: two lines and the reason beside them.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The library's table and its covers grid each ask for the nearest element with the class `page`. No element has had
that
class since the move to Tailwind, so both have watched the body for weeks. The body is the right one, so the code
should
say so.

`web/src/library/BookTable.tsx:343-345` and `web/src/library/CoversGrid.tsx:75-77` hand `closest(".page") ??
document.body` to a `ResizeObserver`. A search of `web/src` finds no `page` class. Read in the code, not run.

What they need to know is where their rows start on the page, so that the rows on the screen are the ones that get
drawn.
Anything above the rows can move that place: the header card, the filter chips, the bar for ticked books, and the
offline
notice. The offline notice sits outside the page's own frame (`web/src/App.tsx:15`,
`web/src/pwa/OfflineNotice.tsx:30`),
so a watcher on that frame would miss it.

## Decisions

All settled. None is open.

- **Both watch `document.body`,** without the selector. The body is the only element that holds everything above the
  rows.
- **A row that loads costs one measurement and no render.** `measure` returns the old state when nothing moved, in
  both
  files, so watching the body is cheap. That stays.
- **No new name or data attribute** for the page's frame: nothing would use it.
- Nothing changes on the screen.

## Files you OWN

- `web/src/library/BookTable.tsx`, `web/src/library/CoversGrid.tsx`

## Files you must NOT touch

- `web/src/layout/Page.tsx`, `web/src/App.tsx`

## What to do

1. Search `web/src` for other selectors that look for a style class (`closest(".`, `querySelector(".`). Repair one of
   the
   same kind here, name any other in the outcome.
2. Observe `document.body` in both files, with one line that says why the body: the offline notice is outside the
   page.

## Acceptance

- `grep -rn 'closest("\.page")' web/src` finds nothing.
- In a browser with a seeded library of 200 books on one page: scroll halfway, cut the network so the offline notice
  comes,
  and the rows on the screen are still drawn with no empty band, in the table and in the covers. The builder looks at
both.
- `npm run check` exits 0.

## Outcome (2026-12-24)

`BookTable.tsx` and `CoversGrid.tsx` observe `document.body`, with the reason beside it. Nothing changes on the screen, so
no test could fail before and pass after; a walk in Chrome stands in for it.

With 200 invented books, 100 on the page (the app's largest page, not the 200 this brief names), scrolled halfway, then
offline: no empty band in the table or in the covers, at 1280 and at 390 px. The notice is short and eight rows are drawn
ahead, so the same walk ran with the notice made 1,400 px high: no empty band either. With `main` watched instead of the
body, that walk left bands of 370 to 630 px in all four.

No other selector in `web/src` looks for a style class. One does in a test: `web/e2e/floor.spec.ts:76` asks for `.sr-only`,
a class that exists.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
