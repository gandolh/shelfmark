# Task 55: Android's Back closes what is open

**Depends on:** none.

**Builder:** Sonnet: one hook copied from Almanac, and three places that call it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "Android's Back closes an open panel first, and asks before it drops
typed text". This is the first half. The question about typed text is
[task 56](../blocked/56-back-asks-before-it-drops-typed-text.md). The code was read before filing. Line numbers are from that
day.

## Context

With a dialog, a menu or the Filter panel open, Android's Back leaves the page. The panel goes with it, and the person is on
another page or out of the app. Base UI 1.9.0 handles Back only in its drawer, and Shelfmark uses none.

Three wrappers hold everything that opens: `web/src/components/ui/Dialog.tsx:29`, `web/src/components/ui/Menu.tsx` and
`web/src/library/ui/Panel.tsx`. Almanac has the same three kinds and solved this in its brief 32 with one hook,
`useCloseRequest`, on the browser's `CloseWatcher`.

## Decisions

All settled. None is open.

- **`useCloseRequest` is copied from Almanac** (`web/src/components/ui/exit.ts`, the last function there) into
  `web/src/components/ui/close-request.ts`, with its tests. Not `useExit`: Shelfmark's wrappers close at once.
- **`CloseWatcher`, on Android only.** No made-up history entries, because the router counts its own
  (`web/src/router.ts:147`). A browser without `CloseWatcher` behaves as today.
- **Back does what Esc does.** A dialog that is saving or deleting stays open (`pending` in `dialog-logic.ts`). In the Filter
  panel one press closes the panel, also from a page inside it.
- **The answer on Add a book is part of the page,** not a panel, so Back leaves the page as today.

## Files you OWN

- `web/src/components/ui/close-request.ts` and its test, `Dialog.tsx`, `Menu.tsx`, `web/src/library/ui/Panel.tsx`
- `corpus/wiki/overlays.md`

## Files you must NOT touch

- `web/src/router.ts`, `web/src/book/EditForm.tsx`, `web/src/add/`

## What to do

1. The hook and its tests with a fake `CloseWatcher`: open, close, two on top of each other, one that refuses.
2. Call it in the three wrappers.
3. A paragraph in `overlays.md` under "Behaviours that needed code".

## Acceptance

- With a fake `CloseWatcher` and an Android browser name, a close request closes the topmost popup only and leaves the
  address as it is. A dialog with `pending` stays, and closes on the next request after it is done.
- On a computer no `CloseWatcher` is made, and Esc works as before.
- `npm run check` exits 0. Not checkable here: a real phone, so the closing note asks the owner to try Back with the Filter
  panel open.
- Deploy step: `node cli.ts shelfmark deploy`, the owner's.
