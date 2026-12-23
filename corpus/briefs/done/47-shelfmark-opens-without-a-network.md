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

## Outcome (2026-12-22, and 2026-12-23 for the sign-out)

Built in the commit ending in "(brief 47)". It was stopped once before any code, because the first decision above takes the
copy itself for the sign that somebody is signed in. A mark of its own says that now. The controller of the brief run
decided the following.

**Decided by the controller**

- A mark "signed in on this device" in `localStorage`, with the person's id. The app opens offline only with the mark and
  a copy that was saved under it. The mark goes when Sign out is pressed, before the request, and when the server says
  that the session is over. The next "signed in" answer sets it. Without `localStorage` there is no mark, so the closed
  screens stay.
- A sign-out that the server hasn't heard is kept, and every tab stays closed until it is finished. The session is asked
  first, then the sign-out is sent, then the copy, the covers, that person's scans and the kept sign-out go. A 4xx drops
  it. A sign-in, by password or through Ward, settles it first.
- Ward out of reach is not the end of a session: the mark and the copy stay, and the sign-in page offers "Check a book
  without signing in".
- A waiting scan belongs to the person who scanned it. Nobody else on the device sees or sends it.
- API calls fail at once as `network` only until the session has first answered on the page. Later a 502 is a failed
  lookup, as before. A page that was signed in stays open when a later check of the session fails.
- "Try again" and "Try again online" ask for the session first in that state. A session request that hangs is given up
  and asked again.

**Where the copy is guarded**

- `screenFor` in `web/src/auth/AuthGate.tsx` is the only way in. Without a mark it opens nothing, and a sign-out that
  waits closes it whatever the session says.
- `loadLibraryCopy` in `web/src/offline/library.ts` returns nothing unless the copy carries the device's mark.
- `forgetDevice()` is the first line of `signOut` in `web/src/account/actions.ts`. It keeps the sign-out, then drops the
  mark, and gives up a session request on its way.
- `web/src/auth/session.ts` drops the mark when the session is over, asks again when an answer is from under another
  mark, and reloads a tab whose mark another tab took away or replaced. That tab also looks when it comes back from the
  background or the back/forward cache.
- `persist` in `web/src/books/store.ts` saves a list only under the mark it was asked under. It differs per sign-in.

**What happens when**

- **The session answers "signed out" while somebody types an ISBN offline.** The sign-in page comes, the copy and the
  mark go, and the typed ISBN is lost.
- **Somebody else signs in.** They get a mark of their own, and the copy of the one before answers for nobody. That
  person's scans stay in the store and are back at their next sign-in.
- **An answer that takes longer than five seconds.** It is used up to 30 seconds. The page stays as it is, and the books,
  the saved views and the waiting scans load. A return to the page or a "Try again" after five seconds replaces the
  request with a new one. After 30 seconds it is given up. A visible page asks again at once, a hidden one when it comes
  back.
- **Two tabs.** Signing out in one closes the other, which then shows the sign-in page.
- **Sign out pressed offline.** Every tab says "Your sign-out will be finished when Shelfmark can be reached again." The
  server hears it once when it answers, and the sign-in page comes.
- **A sign-out that the server refuses with a 4xx.** The app opens again and says that you're still signed in.

**Also changed, outside the list above:** `web/src/auth/device.ts` and `lateSignOut.ts` (new), the sign-in page,
`web/src/api.ts` (`holdCalls`), `web/src/account/actions.ts`, `web/src/offline/` (the mark in the copy, the owner of a
scan), the retry in `web/src/add/`, one line in `web/src/library/savedViewsStore.ts` (the saved views load again too),
and `docs/user-flows.md`. The Offline part of `corpus/wiki/scanning.md` is now `corpus/wiki/offline.md`, because the page
passed the 200 lines a page may have. The queue's checked model has two people now
([verify-scan-queue](../../../.claude/skills/verify-scan-queue/SKILL.md)). `web/src/testing/` is a device for tests: tabs
with the real React and the browser's real locks, one server and one disk.

**Measured** in the production build with its service worker, on a throwaway server. The app opened in 1.0 s with the
network off, in 0.7 s with a 502 and in 5.8 s with no answer. Each time an owned ISBN said "Already on" with its shelf and
nothing was sent. The books came back without a press. Signed out or never signed in, the screens are the old ones.
With two tabs and Sign out pressed offline, with a 502 and with no answer, both closed, the server got one sign-out when
it was back, and the copy, the scans, the marks and the cookie were gone. A page that came out of the browser's
back/forward cache after somebody else had signed in was loaded again and sent no lookup. With Ward out of reach an owned
ISBN was answered from the sign-in page and nothing was sent.

**Left:** the recommendations on a Wishlist page that was opened before the session answered keep their "can't be reached"
line until the page is opened again. A tab in front can wait up to 30 seconds for another tab whose request about the
sign-out gets no answer.

- `npm run check` exit 0. Deploy: `node cli.ts shelfmark server` first, then `node cli.ts shelfmark deploy`, because the page
  also brings briefs 40 and 43, which need the new server. Not done.
