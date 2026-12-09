# Task 31: The wishlist's tab panel shows the focus ring

**Depends on:** task 30 (it found the failure).
**Builder:** Sonnet. One class list in one file.
**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Promoted 2026-12-09 from [the todo](../../todos/the-wishlist-panel-takes-a-tab-stop-with-no-ring.md).

## Context

`web/e2e/floor.spec.ts`'s "every Tab stop on /wishlist shows a ring" fails on `main`. The stop is the Recommendations
`TabsPanel` (`web/src/wishlist/Recommendations.tsx:63`). Base UI makes a tab panel focusable so a keyboard user can
reach a panel's text, and this panel holds text with no focusable content. Its `className="outline-none"` sets
`outline-style: none`, which beats the base layer's ring (`web/src/styles/index.css:270`, `:focus-visible` with a 2px
`--color-focus-ring` outline) that every other Tab stop gets. The only other `TabsPanel`, in
`web/src/add/AddBookPage.tsx:333`, sets no outline class and shows the ring.

## Decisions

All settled, none open. The controller's calls, 2026-12-09:

- **Keep the panel focusable and give it the ring.** The `outline-none` goes, so the panel takes the base layer's
  `:focus-visible` ring like the tabs and the Add page's panel. No new token and no new class; `TabsPanel` in
  `web/src/components/ui/Tabs.tsx` is a bare re-export and stays.
- **The spec stays as written.** It fails today (the fail-first) and passes after.
- Change nothing else.

## Steps

1. Run the spec's wishlist test against a local server with a scratch `DATA_DIR`; see it fail on the panel.
2. Remove `className="outline-none"` from the `TabsPanel` in `Recommendations.tsx`.
3. Run the test again; it passes.

## Files you OWN

- `web/src/wishlist/Recommendations.tsx`.
- Corpus: the todo, `wiki/status.md` (its todo catalog line), `log.md`.

## Acceptance

- [ ] "every Tab stop on /wishlist shows a ring" fails before the change and passes after, spec untouched.
- [ ] `npm run check` exits 0; `bash corpus/lint.sh` exits 0.

## Owner steps

- `node cli.ts shelfmark deploy` from vps-deploy: the web bundle changed, the server did not.

## Outcome (2026-12-09)

Built as briefed: `outline-none` is gone from the Recommendations `TabsPanel`, so the panel takes the base layer's ring.
The wishlist ring test failed before (`div Shelfmark’s own model co`) and passes after, run against a local dev server
on a scratch data folder; the spec is untouched.

**Ticket:** moved to ready_for_deploy.
**Commits:** `31ea276` (promotion), `3bb1e6d` (the fix) and this commit (corpus).
**Checks run:** `npm run check` (exit 0); the one e2e test; `bash corpus/lint.sh` (exit 0).
**Checks skipped:** the rest of `floor.spec.ts`.
**Owner steps:** `node cli.ts shelfmark deploy` from vps-deploy.
