# Task 66: "Skip to content" adds no page to the history, so Back leads to the page before

**Depends on:** none.

**Builder:** Sonnet: one handler on one link and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

After "Skip to content" the browser's Back seems to do nothing. The link leads to a place on the same page, so the
browser adds an entry for it, and the next Back only takes that one away.

The link is `web/src/layout/AppShell.tsx:57-62`, `href="#main"`. Its target is `main` at line 64, which takes the
focus (`tabIndex={-1}`). Seen by the builder of brief 61. The router gives the extra entry a depth when it is shown
(`showEntry`, `web/src/router.ts:226`), so nothing breaks.

## Decisions

All settled. None is open.

- **A plain press moves the focus to `main`, scrolls it into view and stops the browser's own jump.** The focus is
  what the link is for.
- **The `href` stays,** so a press with Ctrl or a middle click, and a page whose script hasn't run, work as today.
- **The address loses its `#main`.** Nothing reads it.
- **The router keeps giving a depth to an entry it finds without one.** An address with a place in it can still be
  typed.
- **Nothing on the screen changes,** and no data is touched.

## Files you OWN

- `web/src/layout/AppShell.tsx`, a new test file beside it
- `corpus/wiki/overlays.md` (the line about the entry behind the link), `corpus/log.md`

## Files you must NOT touch

- `web/src/router.ts`, `web/src/router.test.ts`

## What to do

1. The test first: a press on the link leaves `history.length` and the address as they were, and `main` has the focus.
2. The handler, only for a press without a modifier key.
3. The wiki line. It names two entries that the browser makes by itself; one is left.

## Acceptance

- In a real browser, with the keyboard alone: Library, a book, Tab, Enter on "Skip to content", Back. The Library
  shows. Tab after the press goes to the first control inside the page's content.
- The same on a form with typed text: the press asks nothing, and Back asks once.
- `web/src/router.test.ts` passes unchanged.
- `npm run check` exits 0.
