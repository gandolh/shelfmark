# Task 47: Shelfmark opens without a network and still answers

**Depends on:** none. Build it before 52. Task 41 (an unreachable server is not an empty wishlist) goes first, because
this brief makes those pages reachable offline.

**Builder:** Opus: it decides what shows while the session is unknown.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A phone that opens Shelfmark without a network gets one screen that says the app can't be reached. The copy of the
library that answers "do I own this?" is on the phone, but nothing can reach it.

`web/src/auth/AuthGate.tsx:13-14` shows that screen for every session with the status `error`, and `web/src/App.tsx`
keeps every page inside the gate. So the offline answer and the scan queue work only when the app was already open
before the signal went. Android closes an app in the background often, so the usual case in a shop is the one that
fails.

Measured in the production build with its service worker: opened offline, 3 of 3 times, only "Shelfmark can't be
reached" and no ISBN field. The same screen shows when the server answers 502, and it was still there 3 seconds after
the server came back. Nothing tries again until the button is pressed. On a connection that is there but carries
nothing, as in a cellar shop, it said "Loading…" for the 20 seconds that were measured.

The README says "Answers 'do I own this?' offline" and `corpus/wiki/features.md` says the app shell works offline.

## Decisions

All settled. None is open.

- **With a library copy on the device, a session with the status `error` opens the app.** The copy is cleared at sign
  out, so having one means that a person signed in on this device and didn't sign out.
- **A session that hasn't answered after 5 seconds counts as the same,** and its late answer is still used.
- **Without a copy, today's screens stay.**
- **The pages stay as they are.** The library shows its own "didn't load" message, and Add a book answers from the
  copy as it does today when the signal goes.
- **The session is asked for again by itself** on the `online` event and when the page comes back to the front, on
  both screens. The button stays.
- **When the session answers "signed in", the open page keeps its state,** so a half-typed ISBN is not lost, and the
  books load. "Signed out" shows the login page as today.
- **No password, change or export works from this state.** The server refuses each call without a session, as it does
  now.

## Files you OWN

- `web/src/auth/AuthGate.tsx`, `web/src/auth/session.ts`, `web/src/auth/auth.test.ts`, `web/src/App.tsx`
- `web/src/books/store.ts` and its test, only for loading again after the session returns
- The Offline part of `corpus/wiki/scanning.md`

## Files you must NOT touch

- `web/vendor/ward/`, `web/src/offline/`, `web/src/add/`, the server

## What to do

1. Put the choice in one plain function (session status, "has a copy" and "waited 5 seconds" in, screen out) and test
   every case.
2. Read the copy once when the status is `error`. Show the loading screen until that answer is there.
3. Add the two events that ask for the session again.
4. Load the books again when the status goes from `error` to `signed_in`.

## Acceptance

- In the built app, with the network off: open it, go to Add a book, type an ISBN you own, and read "Already on" with
  the shelf.
- The same with a server that answers 502, and with one that never answers, after 5 seconds. When the server is back,
  the library loads without a press after the page returns to the front.
- On a device that never signed in, or signed out, the screen is today's.
- `npm run check` exits 0. Deploy step: web only, the owner's.
