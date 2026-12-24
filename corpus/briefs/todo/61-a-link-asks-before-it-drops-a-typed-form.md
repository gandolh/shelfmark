# Task 61: A link asks before it drops a typed form

**Drawing:** design/61-a-link-asks-before-it-drops-a-typed-form/, approved 2026-12-25. Where a number here and the
drawing differ, the drawing wins.

**Depends on:** 60, the same dialog.

**Builder:** Opus: the router holds a page while a question is open, and a mistake there breaks every Back.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

On a computer a form that a person typed into is dropped without a question. The links to Library, Add a book and
Wishlist
and the browser's own Back leave the by-hand form and a book's edit form, and the text is gone on return.

Seen in Chrome by the builder of brief 56, which asks only on Android's Back: `web/src/components/LeaveDialog.tsx:19`
listens through `web/src/components/ui/close-request.ts:15`, and that is Android only. Links go through `navigate`
(`web/src/router.ts:142-153`), which asks nobody. The browser's Back reaches the app as `popstate`
(`web/src/router.ts:168`),
after the address has changed. The phone's tab bar uses the same links, so it drops the text there too. Read in the
code.

## To draw first

The question itself is drawn and approved in `design/56-back-asks-before-it-drops-typed-text/`: "Leave without
saving?" with
"Keep editing" and "Leave without saving". What is new is where it comes up, so the drawing shows:

- at 1280 px, light and dark: the question over the by-hand form after a press on Library in the top bar;
- at 1280 px: the same over a book's edit form after the browser's Back, with the address bar still on the book;
- at 390 px: the same after a press on Wishlist in the tab bar.

The words don't change. A form without a change leaves at once, as today.

## Decisions

All settled. None is open.

- **Links inside the app and the browser's Back and Forward ask, on every device.** Brief 56 left links alone on
  purpose; the
  approval of this drawing is what changes that.
- **Cancel, a reload, a closed tab and a link opened in a new tab stay as they are.** Cancel says what it does, and
  brief 56
  decided the reload.
- **The router gets one check that a form sets while it holds something,** and `navigate` asks it before it moves.
  There is
  one form on a page, so there is one check, not a list.
- **For the browser's Back the router puts the address back first.** `popstate` can't be refused, so the router goes
  to the
  entry it came from with `history.go`, counted with the depth it already keeps in each entry. `usePathname` keeps the
old
  path until the question has its answer, so the form isn't taken off the page and keeps its text.
- **"Leave without saving" then does the move that was asked for,** the same link or the same number of steps.
- **While a save is on its way a link goes through as today:** the save goes on without the page.
- **The Navigation API's own way to refuse a move isn't used:** Safari and Firefox have it only in their newest
  versions.
- **Nothing is stored.** The text lives in the form as today.

## Files you OWN

- `web/src/router.ts`, `web/src/router.test.ts`, `web/src/components/LeaveDialog.tsx`,
  `web/src/components/LeaveDialog.test.ts`
- `corpus/wiki/overlays.md`, and a design folder for this brief's drawing

## Files you must NOT touch

- `web/src/components/ui/close-request.ts`, `web/src/add/flow.ts`, `web/src/library/scroll.ts`

## What to do

1. The router's tests first: a held `navigate`, a held `popstate` one and three steps back, a Forward, a second press
   while the
   question is open.
2. The check in the router, then `LeaveGuard` sets it beside its close request, so one question serves both.
3. Walk it in a browser on both forms, with the mouse, the keyboard and the browser's Back.

## Acceptance

- The built page or window is captured beside the pictures in `design/61-a-link-asks-before-it-drops-a-typed-form/`,
  and the outcome names every difference.
- On both forms with typed text: each link and the browser's Back bring the question, "Keep editing" leaves the
  address and
  every typed character as they were, "Leave without saving" goes where the press would have gone.
- After "Keep editing" the browser's Back and Forward buttons lead to the same pages as before the question.
- An untouched form never asks, and the tests already in `web/src/router.test.ts` pass unchanged.
- The captures at 1280 px and 390 px look like the drawing, in light and dark.
- `npm run check` exits 0.
