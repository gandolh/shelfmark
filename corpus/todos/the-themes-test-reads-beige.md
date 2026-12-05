---
title: The floor spec's themes tests still expect the beige page
created: 2026-12-05
status: done
---

Found by brief 29 on 2026-12-05. The "themes" tests in `web/e2e/floor.spec.ts` expect the page colour
`rgb(246, 243, 239)` light and `rgb(20, 19, 16)` dark, the beige ground from before
[brief 21](../briefs/done/21-the-page-sits-on-gray-not-beige.md). The page has been gray since then
(`rgb(236, 238, 241)`, `rgb(17, 19, 22)`), so both tests fail on `main`, before brief 29 and after it, at their first
colour check.

With those three colour literals changed, both pass on a scratch library (brief 29 ran such a copy once and deleted
it). The fix is the literals; nothing else in the two tests is stale.

Done 2026-12-05 in `3693e6e`, on the owner's go: the three literals now read `rgb(236, 238, 241)` and `rgb(17, 19, 22)`,
and both tests pass against `npm run dev` on a scratch library.
