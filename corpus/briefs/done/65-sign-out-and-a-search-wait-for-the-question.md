# Task 65: Sign out and a search ask before they drop a typed form, and "Keep editing" leaves the search field as it was

**Depends on:** none.

**Builder:** Sonnet: two calls put behind a function that is there, and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A typed form asks "Leave without saving?" before a link takes it away. Sign out in the account menu doesn't ask, so
the text is gone. A search does ask, but after "Keep editing" its first letter stays in the search field, and the
Library opens filtered later.

Seen by the builder of brief 61. Today's code:

- `web/src/layout/AccountMenu.tsx:92`: "Sign out" is `run(signOut)`. `signOut` (`web/src/account/actions.ts:98`)
  closes the app in its first line (`forgetDevice()`) and never goes through the router.
- `web/src/layout/SearchField.tsx:31-34`: `change` writes the search text first and calls `navigate(LIBRARY)` after
  it. Only the second one waits for the question.
- `leaveBy` (`web/src/router.ts:162-168`) makes any move wait for the page's question, and makes it at once on a page
  without one.

## Decisions

All settled. None is open.

- **Sign out goes through `leaveBy`,** around the whole press, so nothing is closed or sent before the answer. The
  question, its words and its two buttons are the ones that `web/src/components/LeaveDialog.tsx` has.
- **The question decides as it does for a link:** a form nobody changed asks nothing, and neither does one whose save
  is on its way.
- **A search that opens the Library writes its text inside the same move.** After "Keep editing" the field is as it
  was before the letter. In the Library, and when the text is cleared, it writes at once, as today.
- **The router and the question don't change.**
- **No drawing is needed:** the question exists, and Sign out was the one way out of a form that didn't show it.
- **What stays without a question:** Cancel, a reload and a closed tab, as brief 61 decided, and "Link Ward", which
  goes to another site.
- **Stored data stays as it is.** Until the answer, no sign-out is kept on the device and no copy is cleared.

## Files you OWN

- `web/src/layout/AccountMenu.tsx`, `web/src/layout/SearchField.tsx`, new test files beside them
- `corpus/wiki/overlays.md` (the line that says Sign out doesn't ask), `corpus/log.md`

## Files you must NOT touch

- `web/src/router.ts`, `web/src/components/LeaveDialog.tsx`, `web/src/auth/`, `web/src/account/actions.ts`

## What to do

1. Two tests that fail today, on a page made as `web/src/components/LeaveDialog.test.ts` makes one: Sign out on a
   changed form sends no request and leaves the form, and a letter typed in the search field on a changed form leaves
   the field empty after "Keep editing".
2. The two changes, then the tests for "Leave without saving": the sign-out goes out once, and the Library opens with
   the letter in the field.
3. The line in the wiki page.

## Acceptance

- Walked in a real browser on the edit form and the by-hand form, on a computer's width and a phone's, with an
  invented account and book: Sign out and a search each ask, "Keep editing" leaves text, field and address as they
  were, and "Leave without saving" does what was pressed. Captures of the question over both forms were looked at.
- On an unchanged form, and on a page without one, Sign out works at once as today.
- `web/src/router.test.ts` and `web/src/components/LeaveDialog.test.ts` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Sign out in the account menu asks "Leave without saving?" on a changed form. Until the answer nothing is sent, the app
stays open, and the device keeps its mark and its copy. A search writes its text in the move that opens the Library, so
after "Keep editing" the field is as it was: empty, or with the search that was there. An unchanged form, a form whose
save is on its way and a page without a form ask nothing. Clearing the field and typing in the Library work at once.

The tests beside the two files ran the real session, forms and question on a fake device and in a fake tab. The ones for
"Keep editing" failed before the change. Of ten breaks made on purpose, eight fail a test. The other two change nothing
anyone could see: a second sign-out in the same press is the same request, and in the Library the move goes nowhere.

**Walked** in headless Chromium on the built page, with a throwaway server, an invented account and invented books:

- At 1280 px, on the edit form and the by-hand form: Sign out, and a search by a key, a paste and a composed letter, each
  asked. "Keep editing" (Esc too, after Sign out) left the text, the field, the address, the place in the history and the
  scroll as they were. "Leave without saving" signed out with one request, or opened the Library with the letter, and the
  next letters went on in the field.
- At 390 px, on the edit form: Sign out did the same.
- **Not there to press at 390 px:** both forms have no search field, which only the Library has on a phone, and Add a book
  has no account menu.
- The pictures of the question over both forms show the same question in the same place as after a link.

Not tried: Safari, a real phone.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
