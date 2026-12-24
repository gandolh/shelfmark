---
title: Two observers look for a page element that is gone
created: 2026-12-24
status: promoted
tags: [web, cleanup]
---

# Two observers look for a page element that is gone

Promoted on 2026-12-24 to [task 58](../briefs/todo/58-the-table-and-the-covers-watch-the-body-by-name.md) and [task
63](../briefs/blocked/63-an-import-says-when-a-known-book-has-other-details.md) (waits for its drawing).

`web/src/library/BookTable.tsx` and `web/src/library/CoversGrid.tsx` each watch the size of
`closest(".page") ?? document.body`. No element has the class `page` since the move to Tailwind, so both watch the
body. Read in the code by the builder of task 53, not measured.

**To settle.** Whether the body is the right thing to watch (it changes size with every row that loads), or the
page's own frame, which would need a name the two can find. If the body is right, the selector goes.

## Also left by tasks 48 and 52

- **An import file changed between two tries.** A row whose title or first author was edited no longer matches the
  saved book and comes in ticked, so it makes a second book. A row edited in another column stays unticked, so the
  edit never reaches the saved book. Both follow from matching by title and first author; neither is told to the
  person.
- **Not tried by task 52:** the notice on a wide screen, and the closed "loading" and "unreachable" screens while
  offline. Only the sign-in page was looked at.
