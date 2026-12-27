---
title: What the question before leaving a form left
created: 2026-12-25
status: promoted
tags: [web, forms]
---

# What the question before leaving a form left

Promoted on 2026-12-27 to [task 65](../briefs/done/65-sign-out-and-a-search-wait-for-the-question.md) and [task
66](../briefs/done/66-skip-to-content-adds-no-page-to-the-history.md).

Seen by the builder of [task 61](../briefs/done/61-a-link-asks-before-it-drops-a-typed-form.md). None of it was changed.

**1. Sign out drops a typed form without a question.** Every link asks since task 61. Sign out in the account menu
(`web/src/layout/AccountMenu.tsx`) doesn't go through the router, so the text is gone. The question exists already:
`leaveBy` in `web/src/router.ts` makes any move wait for it.

**2. A search that was held keeps its letter.** The first letter typed in the search field opens the Library, and on a
typed form that move asks. After "Keep editing" the letter stays in the field, so the Library opens filtered later
(`change` in `web/src/layout/SearchField.tsx`).

**3. "Skip to content" adds a page to the history.** It is a link to `#main` (`web/src/layout/AppShell.tsx`), so the next
Back stays on the same page.
