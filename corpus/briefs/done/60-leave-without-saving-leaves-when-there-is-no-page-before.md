# Task 60: Leave without saving leaves when there is no page before

**Depends on:** 59, the same tests.

**Builder:** Sonnet: one condition and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

"Leave without saving" can do nothing. When the form is on the first page a tab opened, there is no page to go back
to, so
the button only closes the question and the form stays.

`web/src/components/LeaveDialog.tsx:26-30` calls `window.history.back()` and leaves its guard off, so the next Back
leaves
the app. One way there: open the address of Add a book in a new tab, choose By hand, type a title, press Back. Read in
the
code by the builder of brief 56, never seen.

## Decisions

All settled. None is open.

- **With no page before, the button goes to the Library.** The router's own back links do the same when they have
  nowhere
  to go back to (`web/src/router.ts:161-165`). The question then does what its button says.
- **"No page before" is asked of the browser's Navigation API:** `navigation.canGoBack` is false and
  `navigation.entries()` is as long as `history.length`. The second half keeps a tab that came from another site going
  back to that site. The guard runs only where `CloseWatcher` exists, and those browsers have the Navigation API.
Where it
  is missing, the button does what it does today.
- **The entry is replaced, not added,** so Back from the Library leaves the app as it would have.
- No word and no button changes.

## Files you OWN

- `web/src/components/LeaveDialog.tsx`, `web/src/components/LeaveDialog.test.ts`

## Files you must NOT touch

- `web/src/router.ts`, `web/src/components/ui/close-request.ts`

## What to do

1. Show it first, in Chrome with an Android browser name: a new tab on Add a book, By hand, a typed title, Back,
   "Leave
   without saving". If the form does go away, stop, write down why, and change nothing.
2. Write the test with a `navigation` that has one entry, see it fail, then add the condition.

## Acceptance

- In that browser walk the Library is shown after the button, and the next Back leaves the tab's page.
- With a page before the form, the button goes there, and the tests already in
  `web/src/components/LeaveDialog.test.ts` pass
  unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-24)

"Leave without saving" puts the Library in the form's place when the tab has no page before it, by the condition decided
above. Everywhere else it goes back, as before.

Seen first in Chrome at 390 px, with an Android browser name and Esc standing in for Back: a new tab on Add a book, By
hand, a typed title, Back, the button. The question closed and the form stayed. After the change the Library is shown,
the tab still has one entry, and the browser has nothing to go back to, so the next Back leaves the app. The edit form of
a book opened in a new tab does the same. From the Wishlist the button goes back there, and from another site to that
site.

**One line more than the condition:** the page is scrolled to the top. Without it the Library opened 334 px down, where the
form had been left.

The new test failed before the change. The tests that were in `web/src/components/LeaveDialog.test.ts` pass with their
cases unchanged; only the stand-in window around them grew. Not tried: a real phone.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
