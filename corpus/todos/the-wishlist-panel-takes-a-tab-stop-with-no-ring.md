---
title: The wishlist's tab panel takes a Tab stop with no ring
created: 2026-12-05
status: promoted (task 31, [31-the-wishlists-tab-panel-shows-the-focus-ring](../briefs/done/31-the-wishlists-tab-panel-shows-the-focus-ring.md))
---

Found by task 30 on 2026-12-05. `web/e2e/floor.spec.ts`'s "every Tab stop on /wishlist shows a ring" fails on `main`,
before task 30 and after it: one Tab stop is the `div` whose text starts "Shelfmark’s own model co". It is the
`TabsPanel` at `web/src/wishlist/Recommendations.tsx:63`, which Base UI makes focusable and whose `className` sets
`outline-none`.

Either give the panel the ring the other stops have, or take it out of the Tab order if the tabs alone are enough
(Base UI's panel is focusable so a keyboard user can reach a panel with no focusable content). The spec then passes
as written.
