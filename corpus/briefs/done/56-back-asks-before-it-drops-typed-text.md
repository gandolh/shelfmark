# Task 56: Back asks before it drops typed text

**Depends on:** 55, for `useCloseRequest`.

**Builder:** Sonnet: one dialog and two places that open it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "Android's Back closes an open panel first, and asks before it drops
typed text". This is the second half. It adds a dialog. The code was read before filing. Line numbers are from that day.

## Context

Two forms hold text that a person typed: the edit form on a book's page (`web/src/book/EditForm.tsx:115`) and the by-hand form
on Add a book (`web/src/add/ManualForm.tsx:99`). Android's Back leaves the page, and the text is gone without a word.

## Decisions

All settled. None is open. The look is the drawing in `design/56-back-asks-before-it-drops-typed-text/`, which the owner
approved on 2026-12-23.

- **It asks only when something changed.** The edit form compares `values` with its `baseline`, the by-hand form with its
  `initial`, and a chosen photo counts as a change. An untouched form lets Back through as today.
- **The words,** on the edit form: title "Leave without saving?", text "Your changes to this book aren't saved.", buttons
  "Keep editing" and "Leave without saving". On the by-hand form the text is "This book isn't saved yet."
- **"Keep editing" has the focus,** and Back or Esc on the dialog means "Keep editing", so a second press can't drop the text.
- **It uses the `Dialog` wrapper** (`web/src/components/ui/Dialog.tsx`) with `DialogActions`. No new frame.
- **A form that is saving isn't asked about.** Back waits until the save has an answer.
- **Only Back on Android asks.** Cancel on the edit form drops the changes at once, as today: it says so. Links and a reload
  stay as they are.

## Files you OWN

- `web/src/book/EditForm.tsx`, `web/src/add/ManualForm.tsx`, one new component for the dialog in `web/src/components/`
- `corpus/wiki/overlays.md`, `design/56-back-asks-before-it-drops-typed-text/` (the approved drawing)

## Files you must NOT touch

- `web/src/router.ts`, `web/src/add/flow.ts`

## Acceptance

- With a fake `CloseWatcher` and an Android browser name: an untouched form lets the request through, a changed one shows the
  dialog, "Keep editing" keeps every typed character, and "Leave without saving" goes where Back would have gone.
- The dialog looks like the drawing at 390 px, in light and dark.
- `npm run check` exits 0. Deploy step: `node cli.ts shelfmark deploy`, the owner's.

## Outcome (2026-12-24)

`LeaveGuard` (`web/src/components/LeaveDialog.tsx`) is used by `EditForm` and `ManualForm`. Its tests render the two real
forms on a fake `CloseWatcher`; seven of eleven failed with the forms as they were.

Compared with the drawing at 390 px in light and dark in Chrome: the same sheet, words and button order; the one
difference is the focus ring on "Keep editing", which the brief asks for. With an Android browser name and Esc standing in
for Back: the question, then Keep editing on the next one, asked again on the one after with no press between, and "Leave
without saving" went to the Library.

On a computer nothing changes: a tab of the tab bar and the browser's Back leave a typed by-hand form without a word,
and the text is gone on the way back. Not changed, the brief does not name them.

**Noticed, not changed:** a subject or a tag typed and not yet entered is not a value, so Back asks nothing for it.

Not tried: a real phone. **Owner:** on Android, open a book, press Edit details, change the title and press Back.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
