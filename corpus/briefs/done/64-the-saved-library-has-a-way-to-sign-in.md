# Task 64: The saved library has a way to sign in

**Drawing:** design/64-the-saved-library-has-a-way-to-sign-in/, approved 2026-12-25. Where a number here and the drawing differ, the drawing wins.

**Depends on:** none. The sign-in page beside the copy, which this links to, is built.

**Builder:** Sonnet: one component and its conditions, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-25 with the owner's yes to the drawing. Line numbers are from that day.

## Context

Your session is over and the server can't check a new one. The sign-in page offers "Check a book without signing in",
and that opens the app on the library this device keeps. From there you want to sign in after all. A notice at the top
says "You’re not signed in." with "Sign in" beside it. You press it, sign in, and are back on the page where you were.

Today nothing on the screen leads there. `/login` opens the sign-in page beside the copy (`OpenApp` in
`web/src/auth/AuthGate.tsx:59`), but only for somebody who types the address. The copy opens on "Add a book", which has
no header on a phone, so the account menu isn't there either, and that menu offers "Sign out".

## Decisions

All settled. None is open.

- **It is a second notice in `web/src/pwa/OfflineNotice.tsx`,** in the place and with the classes of the offline one, so
  it stands on every page and the shell makes room for it as it does today (`web/src/App.tsx:15`,
  `web/src/layout/AppShell.tsx:56`, both by `data-offline-notice`).
- **It shows when all four are true:** the session's answer is "signed out", the open screen is the app (`screenFor` says
  "app"), the browser is online, and the page isn't `/login`. `screenFor` already gives the sign-in page while a sign-out
  waits, so the notice can't show then.
- **Offline wins.** Without a network only "You’re offline…" shows, because signing in needs one.
- **A press remembers the page** (`rememberReturnPath`, as `SignedOut` does), then opens `/login`. Without that the
  sign-in ends in the Library.
- **The button is the app's own quiet, compact `Button`.** Its press area is at least 44 px high on a phone. The notice
  itself takes no presses away from the page under it: only the button does.
- **"You’re not signed in." is read out once,** as a status. The button isn't part of the status.
- **A typed form is asked about as with any other link** (task 61): the press goes through the router.
- **What stays:** the account menu, the sign-in page, the words of the offline notice, what is stored on the device.

## The words, letter for letter

- "You’re not signed in."
- "Sign in"

## Files you OWN

- `web/src/pwa/OfflineNotice.tsx`, and a test beside it
- `corpus/`

## Files you must NOT touch

- `server/`, `web/src/auth/`, `web/src/layout/`, `web/src/router.ts`

## What to do

1. Take the condition out as a function that gets the four facts and says which notice shows (none, offline, not signed
   in). Its test comes first: every pair of a session answer and a screen, online and offline, at `/login` and elsewhere.
2. The notice as drawn.
3. A paragraph on `corpus/wiki/offline.md`, "Opened before the session answered": how somebody on the copy gets to the
   sign-in page.

## Acceptance

- The built page is captured beside the pictures in `design/64-the-saved-library-has-a-way-to-sign-in/`, at 390 px light and dark and at 1280 px, on "Add a
  book" and in the Library, and the outcome names every difference.
- In a browser with a throwaway server: signed in, during a waiting sign-out, on `/login` and offline there is no "You’re
  not signed in."; on the copy there is one, also at 320 px, where it fits.
- A press on the Wishlist page, then a sign-in, ends on the Wishlist page. A press with a typed by-hand form asks first,
  and "Keep editing" stays.
- With the keyboard the button can be reached and shows its focus ring.
- `npm run check` exits 0. Deploy step, the owner's: `shelfmark deploy`, web only.

## Outcome (2026-12-25)

Somebody who is signed out and looks at the library this device keeps sees "You’re not signed in." with "Sign in" at the
top of every page. The press opens the sign-in page, and the sign-in ends on the page where the button was pressed. A
typed by-hand form asks first, and "Keep editing" stays with the text.

`noticeFor` in `web/src/pwa/OfflineNotice.tsx` gets the four facts and says which notice shows. Its test goes through
every pair of a session answer and a screen. Three more tests press the button on a fake device with the real session,
gate and router.

**Beside the drawing** (Add a book at 390 px light and dark and at 1280 px, the Library at 390 and 1280 px): no
difference. The pictures are the same but for their compression. One thing differs that no picture shows: the drawn code
took the presses on the whole notice, and here only the button does, as decided.

**Looked at beyond the drawing:** the Wishlist, Stats and Import pages at 390 and 1280 px, light and dark, all at 320 px,
and the dark theme at 1280 px. The notice is one line and 215 px wide everywhere. With text twice as large, and with a
page zoomed to 195 px, its words take two lines and the button stays whole.

**Walked** in headless Chromium on the built page, with a throwaway server and a proxy that answered as the server does
when Ward can't be asked. There is no such notice signed in, on `/login`, offline, or while a sign-out waits, both when
the server can't be reached and when it can't ask Ward. The button's press area is 44 px high on a phone. Tab reaches it
and shows the ring, and Enter opens the sign-in page. The status holds the words without the button, and it stays the
same element from page to page, so it isn't read out again. Not tried: a screen reader, Safari, a real phone, a sign-in
through Ward itself.

**Left as it is:** at 1280 px the notice lies 14 px over the upper edge of the Library's and the Wishlist's header card,
where the offline one lies too. Its button comes before "Skip to content" in the tab order. DESIGN.md still says that the
offline notice never takes a tap, which holds for that one only.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
