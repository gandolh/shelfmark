---
title: What the Back briefs left
created: 2026-12-24
status: promoted
tags: [web, forms]
---

# What the Back briefs left

Promoted on 2026-12-24 to [task 59](../briefs/done/59-a-typed-tag-that-is-not-entered-counts-as-typed-text.md), [task
60](../briefs/done/60-leave-without-saving-leaves-when-there-is-no-page-before.md), [task
61](../briefs/blocked/61-a-link-asks-before-it-drops-a-typed-form.md) (waits for its drawing) and [task
62](../briefs/done/62-a-number-typed-during-a-lookup-is-kept.md).

Seen or read by the builder of tasks 55, 56 and 57. None of it was changed.

**1. On a computer a typed form is dropped without a question.** Task 56 asks on Android's Back. The tab bar and the
browser's own Back on a computer leave a by-hand form that has text in it, and the text is gone on return. Seen in
Chrome.

**2. A subject or tag that is typed but not entered is not a value.** Back asks nothing and the word is lost
(`web/src/book/TagsField.tsx`). Task 56 compares the form's values, so this is outside it. Worth a small brief.

**3. "Leave without saving" with nowhere to go back to.** On a page opened straight on the form, the button only
closes the question, and the next Back leaves. Read in the code, not tried in a browser.

**4. A lookup with no server answer.** In one of five walks of task 57 the server's answer had not come 11.5 s after
the request; the four others showed it at 10 s. The cause was not found, and the machine was under load.

**5. The ISBN field stays editable during a lookup,** and the server's late answer still replaces the sheet under it.
Typing there during a lookup was not tried.

**Not tried by tasks 55 to 57:** a real phone, Esc on a computer with a dialog open, a stack of a menu inside a panel
inside a dialog in a browser (tests cover it), and `web/e2e/floor.spec.ts` after these changes.
