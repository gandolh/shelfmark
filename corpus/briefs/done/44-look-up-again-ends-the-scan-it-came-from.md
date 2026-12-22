# Task 44: "Look up again" ends the scan it came from

**Depends on:** none. [Task 43](../done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md) goes first: until then this
fault also ends in a second copy.

**Builder:** Sonnet: a few lines in one reducer and one handler.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by [task 38](../done/38-a-checked-model-of-the-scan-queue.md), which checked the scan queue in every
order of its steps and replayed what broke.

## Context

A scan waits, and its lookup finds nothing because Open Library didn't answer. You press "Review", and the by-hand form
offers "Look up again". This time it finds the book, and you save it. "Ready to confirm (1)" is still there: the scan
didn't leave with its book. When you review it, it says again that there is no match.

`flowReducer` forgets which scan a sheet came from at each new step, except for "Edit details" and "Add another copy".
So the save after "Look up again" has no scan to take off the queue.

**What it costs you:** a list that asks you to confirm a book you have saved, and a form to fill in for it.

The model is `LookAgain` in the [verify-scan-queue skill](../../../.claude/skills/verify-scan-queue/SKILL.md). The first
fix that comes to mind loses scans: when the lookup is offline again, the sheet says "Already waiting to be looked up",
and its "Scan the next one" would take the scan away (`Queue.keeps-it-all-the-way.cfg`).

## Decisions

All settled. None is open.

- **A sheet keeps its scan through "Look up again"** and what follows from it: looking, found, already in your library,
  on your wishlist, the by-hand form, offline, failed, and "Add by hand".
- **Leaving ends the scan only from a sheet with an answer:** found, by hand, already in your library, on your wishlist.
  "Cancel" while it looks, and every button on the offline and failed sheets, leave the scan in the queue.
- **Every other way out forgets the scan,** as today: another mode, another ISBN.

## Files you OWN

- `web/src/add/flow.ts` (`flowReducer`), `web/src/add/AddBookPage.tsx` (`discard`), `web/src/add/flow.test.ts`
- `web/src/offline/queue.replay.test.ts`: only `.fails`, as below
- `.claude/skills/verify-scan-queue/`

## Files you must NOT touch

- `web/src/offline/queueStore.ts`

## What to do

1. Keep `queued` for the events `retry`, `looked-up`, `lookup-failed`, `answered-offline` and `by-hand`.
2. Let `discard` take the scan only from a sheet with an answer.
3. `flow.test.ts`, "is forgotten by every other way out, so the scan stays queued", pins today's fault in its last line.
   Change that line. Add a test for a second lookup that is offline: the scan is still in the queue after "Scan the next
   one".
4. Follow "When a finding is fixed" in the skill for `Queue.today-again.cfg`.

## Acceptance

- "the scan doesn't wait any more" in `queue.replay.test.ts` loses its `.fails` and passes.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 44)".

- "the scan doesn't wait any more" lost its `.fails` and passes.
- Which sheets end their scan is `endsQueuedScan` in `web/src/add/flow.ts`, so `discard` and `flow.test.ts` ask the
  same question.
- The model has one new config that keeps the old value: `Queue.forgets-the-scan.cfg`. All 23 give their recorded
  result.
- `npm run check` exit 0.
