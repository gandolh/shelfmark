# Task 52: The offline notice stops covering the Add tabs

**Depends on:** 47 first, because both change what shows offline.

**Builder:** Sonnet: one component and its place in the layout.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Without a network the phone shows "You're offline" at the top, over the tabs of Add a book. "Type ISBN" and "By hand"
can't be tapped there, and offline is when typing an ISBN is needed most.

`web/src/pwa/OfflineNotice.tsx:23-29` is fixed 8 px under the top of the window on a phone, and it takes the taps. At
390 by 844 it covers y 8 to 57, from x 16 to 374. The three tabs are at y 20 to 60, and 10% of each is free. On the
other pages it sits over the title and the back link.

## Decisions

All settled. None is open.

- **On a phone the notice takes a row of its own above the page,** so the page moves down and nothing is under it. It
  keeps its look.
- **Its words stay for somebody who is signed in.** On the sign-in page and on the closed screen after a sign-out it says only
  "You're offline.", because the library doesn't come back there by itself (added 2026-12-23, after task 47).
- **It never takes a tap,** on any width.
- **On a wide screen it stays where it is,** under the top bar.
- **The line in `DESIGN.md` about the notice says the new place.**

## Files you OWN

- `web/src/pwa/OfflineNotice.tsx`, `web/src/App.tsx`, `web/src/layout/AppShell.tsx`, the "Offline notice" line of
  `DESIGN.md`
- `web/e2e/floor.spec.ts` for one check

## Files you must NOT touch

- `web/src/add/`, `web/src/offline/`

## What to do

1. Move the notice into the flow of the page on a phone, inside the safe area.
2. Check Add a book in its three modes, the library, a book and the login page at 390 px, offline, light and dark.
3. Add a check to `floor.spec.ts`: offline at 390 px, the element at the middle of each Add tab is that tab.

## Acceptance

- Offline at 390 px the three tabs of Add a book can be tapped, and the camera view still fits without scrolling.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-24)

On a phone the notice is in the flow of the page, above it, with the safe area under its top margin, and it takes no tap
on any width. The page and the sign-in screens share one screen of height with it, so the camera view still fits at 390 by
844. Without the app open (sign-in page, loading and unreachable screens) it says only "You're offline.". Two checks in
`web/e2e/floor.spec.ts` failed before the change and pass after it. The words are chosen with the gate's own `screenFor`,
read by the notice; `web/src/auth/` is not changed.

**Noticed, not changed:** in "By hand" at 390 px the text beside "Read the CIP block" is squeezed into a narrow column.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
