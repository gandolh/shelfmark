# Task 59: A typed tag that isn't entered counts as typed text

**Depends on:** none.

**Builder:** Sonnet: one callback from the field and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

On Android, Back asks before it drops what was typed on a book's edit form. It doesn't ask for a subject or a tag that
was
typed and not yet entered, so that word is lost without a question.

`web/src/book/TagsField.tsx:17` keeps the typed text to itself until Enter, a comma or a blur makes it a value.
`web/src/book/EditForm.tsx:123` compares only the form's values with their start, and `LeaveGuard` at line 315 gets
that
answer. Closing the phone's keyboard leaves the focus in the field, so no blur comes before Back. Seen by the builder
of
brief 56, who left it because that brief is about values.

## Decisions

All settled. None is open.

- **The question, its words and its place are the approved ones** (`design/56-back-asks-before-it-drops-typed-text/`).
  It
  was drawn for "asks before it drops typed text", and a typed tag is typed text. Nothing new is shown.
- **`TagsField` tells its form whether text is waiting,** with one optional callback. The form keeps one answer per
  field
  and adds it to `changed`. The text itself stays in the field.
- **Text of only spaces doesn't count,** because entering it adds nothing.
- **Enter, a comma and a blur make the word a tag as today.** When the question opens, the focus leaves the field and
  the
  word becomes a tag by the blur that is there already. "Keep editing" then shows it as a tag.
- **Nothing is saved by itself.** Save sends what it sends today.

## Files you OWN

- `web/src/book/TagsField.tsx`, `web/src/book/EditForm.tsx`, `web/src/components/LeaveDialog.test.ts`
- `corpus/wiki/overlays.md`, the sentence that says such text doesn't count

## Files you must NOT touch

- `web/src/components/LeaveDialog.tsx`, `web/src/router.ts`

## What to do

1. In `web/src/components/LeaveDialog.test.ts`, type a word into the Tags field of the real edit form and send Back.
   See the page left.
2. Add the callback, then the same for Subjects.
3. Correct the sentence in `corpus/wiki/overlays.md`.

## Acceptance

- With a fake `CloseWatcher` and an Android browser name: a word typed in Subjects or in Tags brings the question,
  spaces
  alone don't, and after "Keep editing" the word is there.
- The tests already in `web/src/components/LeaveDialog.test.ts` pass unchanged.
- In Chrome with an Android browser name, the word is typed, Back is sent, and the builder looks at the question and
  at the
  tag after "Keep editing".
- `npm run check` exits 0.

## Outcome (2026-12-24)

`TagsField` has an optional `onWaiting`, told true while its text is more than spaces and false once the text is entered or
gone. The edit form keeps one answer for Subjects and one for Tags and adds them to `changed`. Nothing new is shown.

In `web/src/components/LeaveDialog.test.ts` the word in Subjects and the word in Tags left the page before the change. The
other new tests hold the edges: spaces alone, text deleted again, and a comma after a word the book has already.

In Chrome at 390 px, with an Android browser name and Esc standing in for Back: "myth" typed in Tags (light) and in
Subjects (dark) brings the approved question, and by then the word is a tag, because the focus left the field. It is
still there after "Keep editing", with the focus back in the field. "Leave without saving" sent nothing to the server.

A word the book has already counts as typed text until it is entered. Not tried: a real phone.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
