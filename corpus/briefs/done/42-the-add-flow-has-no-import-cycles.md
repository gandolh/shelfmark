# Task 42: The add flow has no import cycles

**Depends on:** none.

**Builder:** Sonnet: types move to one file.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

The code that adds a book holds the last two import cycles in Shelfmark's web app. They go, and the check that watches
for them becomes strict again.

`web/src/add/flow.ts` imports from `words.ts` and `form.ts`, `words.ts` imports `FlowState` and `Notice` from
`flow.ts`, and `form.ts` imports `isbnProblem` from `words.ts`. For them `.dependency-cruiser.cjs` splits the rule and
lowers it to a warning for `web/` ("until its shared types move out"). `check:conventions` also still runs
`check-structure` with `--warn-only`, although it reports no error.

## Decisions

All settled. None is open.

- **The flow's types move to `web/src/add/types.ts`:** `FlowState`, `Notice`, `Step`, `Mode` and what they need.
  `flow.ts` keeps the reducer.
- **Then `.dependency-cruiser.cjs` drops both of its own rules**, so the house preset's `no-circular` applies as it
  is.
- **`--warn-only` goes from `check:conventions`.**
- **A pure move:** no name, value or behaviour changes.

## Files you OWN

- `web/src/add/`, `.dependency-cruiser.cjs`, `package.json` (the one script)

## Files you must NOT touch

- `vendor/house-style/`

## What to do

1. Move the types, fix the imports, delete the two rules and the flag.
2. Add a cycle on purpose, see the check fail, and take it out again.

## Acceptance

- `npm run check` exits 0 with no cycle reported.
- The diff in `web/src/add/` is imports and moved lines only. Nothing to deploy.

## Note from task 38 (2026-12-22)

`web/src/add/flow.ts` is one of the files the checked model of the scan queue covers. After the move,
`check:conventions` fails until you follow "When you change the code" in `.claude/skills/verify-scan-queue/SKILL.md` and
run `node vendor/house-style/bin/check-models.mjs sync verify-scan-queue`, which needs Java 11. Moving types changes no
step of the model.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 42)".

- `web/src/add/types.ts` holds the flow's types. `Failure` (from `words.ts`) and `FormValues` (from `form.ts`) moved
  with them, or the types file would have been in a cycle itself. `FlowEvent` stays with the reducer.
- Outside `web/src/add/`, only the imports of `book/useLookup.ts` and `offline/queue.replay.test.ts` changed.
- `.dependency-cruiser.cjs` has no rule of its own and `check-structure` runs without `--warn-only`. A cycle added on
  purpose failed the check.
- The scan queue model was synced after `flow.ts` changed. No step of the model changed.
- Nothing to deploy.
