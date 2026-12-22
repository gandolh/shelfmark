# Task 51: A library left open sees what the other device did

**Depends on:** none. Task 43 changes `web/src/books/store.ts` too: build one after the other.

**Builder:** Sonnet: one event and one merge, with tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A laptop with Shelfmark open doesn't show the books that the phone added, until somebody reloads the page. The app is
used by two people on several devices.

`web/src/books/store.ts` loads the list once. The saved views next to it do load again when the page comes back to the
front (`web/src/library/savedViewsStore.ts:152-156`). Measured: a book added on the phone was not on the laptop after
returning to it, the views were asked for a second time and the books were not. A reload showed it.

An old list also loses tags. The edit form sends the tags and the subjects as whole lists
(`web/src/book/patch.ts:126-128`). The phone adds "de împrumutat", the laptop has the page open from before and adds
"semnată", and the phone's tag is gone.

## Decisions

All settled. None is open.

- **The books load again when the page becomes visible,** if the last load is older than 30 seconds and the browser is
  online. The list stays on screen while it loads, and a failed load changes nothing.
- **An open edit form keeps what was typed.** It already compares with the values it opened with.
- **Tags and subjects are saved as a difference.** What the person added or removed since the form opened is applied
  to the newest list the app has. The server and its API stay as they are.
- **Two edits of one field in the same half minute are out of scope.** The last one wins, as today.

## Files you OWN

- `web/src/books/store.ts`, `web/src/books/store.test.ts`, `web/src/book/patch.ts`, `web/src/book/patch.test.ts`
- `web/src/book/EditForm.tsx`, only if the merge needs it

## Files you must NOT touch

- The server, `shared/`, `web/src/offline/`, `web/src/library/savedViewsStore.ts`

## What to do

1. Test the store with a clock: a return after 10 seconds, after 40 seconds, offline, and while a first load is
   running.
2. Test `buildPatch` with a list that changed under the form: one tag added on each side, one removed here, one
   removed there.
3. Before saving, refresh the list if it is older than 30 seconds, then build the patch. When that load fails, save as
   today.

## Acceptance

- A book added on another device shows after returning to the page, without a reload.
- With "roman" on a book, the phone adds "de împrumutat" and the laptop adds "semnată" from a page opened before: the
  book has all three.
- Ticks, the sort, the filters and the scroll position stay after the list loads again.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 51)".

- `refreshIfStale` in `web/src/books/store.ts` is the quiet load: it asks only for a list that was loaded before, is
  older than 30 seconds, and while the browser is online. A failure changes nothing, the error included.
- `EditForm` calls it before saving and builds the patch against the newest copy of the book. `buildPatch` applies what
  was added to and removed from the tags and subjects since the form opened.
- The same tag removed on one device and still there on the other: a removal made elsewhere stays, because the form
  only sends what the person changed since it opened. A tag removed here is removed, also if the other device still
  shows it. A removal made elsewhere inside the last half minute can come back, when this form changes the same list.
- A book deleted on the other device while the form is open: at the next load (coming back to the page after 30
  seconds, or saving) the page says "This book isn't in your library" and the form closes, with what was typed. Nothing
  brings the book back.
- "Look up again" still sends its subjects as a whole list.
- `npm run check` exit 0. Deploy: web only, not done.
