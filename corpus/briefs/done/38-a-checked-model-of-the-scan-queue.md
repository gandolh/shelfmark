# Task 38: a checked model of the scan queue, and charts of the main flows

**Depends on:** my-personal-skills task 79 (house-style 1.11.0 and plugin 0.98.0).

**Builder:** Opus: it reads code where the order of steps matters, writes a model of it and judges what a broken rule
costs.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by my-personal-skills after reading this repo's code (its wiki page `state-machines-2026-12-22.md`).
Nothing was run here.

## Context

A book scanned without a network waits in the browser's database until it can be looked up and saved. Saving it is two
steps in two places: the server gets a book, then the scan leaves the queue. Anything that stops between them leaves a
book twice, or a scan that comes back.

The tests run this code in one order. A model runs it in every order: `create-formal-verification-skill` describes the
steps in TLA+, a small language for this, and its checker, TLC, tries each order and prints the shortest path that
breaks a rule. `statechart` draws a user flow as a checked Mermaid chart. Both come with the personal-skills plugin.
The rules for using them are one page, the house-style skill's `references/state-machines.md`. Read it first.

## Decisions

All settled. None is open.

- **One skill per subsystem:** `verify-scan-queue`, in `.claude/skills/`.
- **"Suspected" means read, not run.** It is a bug once TLC finds the path and a test replays it on the real code. One
  that doesn't happen is written down too, with the reason.
- **A rule that holds is a result.** The model stays, with a second config that breaks the rule, so that a later
  change to the code is checked against it.
- **No product code changes.** Each bug gets its own brief with the path, the harm and a fix the model has already
  passed. Its replay is a test that is expected to fail, so `npm run check` stays green until the fix is in.
- **TLC stays out of `npm run check`,** because it needs Java. `check-models.mjs` goes in: it fails when code changes
  under a model.

## `verify-scan-queue`: the scan queue

**What can happen at the same time.** Two tabs with one queue. Two quick scans of one book. A save whose answer is
lost. The page closed between the save and the removal of the scan. The network that comes back while a person is
saving.

**The rules it must keep**

1. Every scan ends as one book, or as something the person removed or kept on purpose.
2. One scan never makes two books, unless the person asked for a second copy.
3. A scan that waits outlives a closed page and a restart of the phone.
4. What the page says happened to a book is what the server has.

**Read first**

- `web/src/offline/queueStore.ts`: `startScanQueue`, `queueScan`, `takeScan`, `clearScanQueue`, `drain`
- `web/src/offline/queue.ts`: `addScan`, `removeScan`, `isQueued`
- `web/src/add/AddBookPage.tsx`: `save` and `buy`; `web/src/add/flow.ts`: what a failed save offers
- `POST /api/books` in `server/src/features/books/`: what it does with an ISBN the shelf already has

**Suspected**

1. When the answer to `createBook` is lost, the server has the book and the page says it failed. Trying again makes a
   second copy.
2. Each tab reads the queue once and keeps it in memory. A scan saved in one tab stays in the other, and can be saved
   again there.
3. `queueScan` checks `isQueued` and then waits for `addScan`, so two quick scans of one book can both be stored.
4. `takeScan` doesn't look at the result of `removeScan`. If the removal fails, the saved scan is back at the next
   start.

**Where a replay gets in.** `web/src/offline/queue.test.ts` shows how the browser's database is stood in for. Two
copies of the module (`vi.resetModules()`) over one database are two tabs.

## The user flows

`docs/user-flows.md`, one chart for each, 20 arrows or fewer, in the words on the screen. Under each chart: what it
leaves out, and the commit it was read from.

| Flow | Chart these too |
|---|---|
| Scan a book and add it | A book you already have, an ISBN nobody knows, a save that fails |
| Scan in a shop without a network, look up later | The queue, a scan that was refused |
| From the wishlist to bought | What happens to the wish |
| "Do I have this one?" without a network | A library that was never loaded on this phone |

## Files you OWN

- `.claude/skills/verify-scan-queue/`
- The replay: `web/src/offline/queue.replay.test.ts`
- `docs/user-flows.md`, and its row in `docs/README.md`
- `vendor/house-style/` (the sync writes it) and `check:conventions` in `package.json`
- `corpus/`

## Files you must NOT touch

- Product code, and the tests that are there already
- Google Books: no test, model or replay calls it

## What to do

1. `npm run house-style:sync -- house-style-v1.11.0`, then `npm run check:conventions`. A new finding sits on a line
   with an apostrophe in its text and was always there: fix it in a commit of its own, the one change to product code
   this brief allows. If the tag doesn't exist, stop and tell the owner.
2. Read the files above, then write the skill by `create-formal-verification-skill`. Each step of the model has the
   name of its function. `<Model>.today.cfg` is the code as it is.
3. Write `model.json`: the files the model covers, and for each config `holds` or the rule it breaks. For a rule that
   holds today, add a config that breaks it. `node vendor/house-style/bin/check-models.mjs run` tells whether TLC
   agrees.
4. Replay each path on the real code, in the file named above.
5. For each bug: put the fix in the model, run it again, and file a brief in `corpus/briefs/todo/`.
6. `node vendor/house-style/bin/check-models.mjs sync <skill>`, then add
   `&& node vendor/house-style/bin/check-models.mjs` to the end of `check:conventions`.
7. Draw the flows by the `statechart` skill's `SKILL.md`.
8. In the wiki: a line in `status.md`, and in the page that describes this code what the model says about it.

## Acceptance

- `npm run check` passes.
- `node vendor/house-style/bin/check-models.mjs run` gives the recorded result for every config, and at least one
  config breaks a rule.
- Every suspicion above has an answer: a replay and a brief, or the reason it can't happen.
- With one line changed in a covered file, `check-models.mjs` fails. Undo the line.
- `git diff` shows no change to product code outside step 1.
- Every chart in `docs/user-flows.md` shows on GitHub.

## Owner steps

- Before: merge my-personal-skills' branch, push the tag `house-style-v1.11.0`, update the plugin to 0.98.0.
- Before: Java 11 or later on the machine that builds this (`java -version`). TLC downloads itself.
- After: read what broke, if anything did, and say which fix goes first.

## Outcome

Done 2026-12-22, in two commits: the house-style 1.11.0 sync (no new finding, so no product line to fix), and the one
ending in "main flows (brief 38)".

| Suspicion | Answer |
|---|---|
| 1. A lost answer to `createBook`, then a second copy | True. [Task 43](../todo/43-a-second-copy-is-saved-only-when-you-ask-for-one.md) |
| 2. A scan saved in one tab can be saved again in the other | True. Task 43 stops the second copy, [task 46](../todo/46-a-scan-that-is-done-stays-done.md) stops the offer |
| 3. Two quick scans of one book are both stored | True, but only in the few milliseconds before the first is stored. Two tabs that each keep the book are the likelier way. [Task 45](../todo/45-a-book-waits-to-be-looked-up-once.md) |
| 4. A failed `removeScan` brings the scan back | True, and so does a page closed before the removal. Task 46 |

The model found four more. Three end in a second copy (task 43): a waiting book scanned again with a network, a page
left while it saves, and "Add by hand" after a refused lookup. The fourth is "Look up again", which forgets the scan it
came from ([task 44](../todo/44-look-up-again-ends-the-scan-it-came-from.md)). Rule 3 holds: a scan that waits is never
lost.

- `verify-scan-queue` has 20 configs: 12 break a rule in today's code, 1 holds in it, 4 are half or wrong fixes that
  break, and 3 hold with all four fixes. All run in about two minutes.
- `queue.test.ts` doesn't stand in for the browser's database, as this brief says it does. The replay has its own
  stand-in, and calls `AddBookPage` through a small driver for React's hooks, because the repo has no DOM for tests.
- With one line changed in `queue.ts`, `check-models.mjs` exited 1. The line was undone.
- `npm run check` exit 0: 1030 tests pass and 12 are expected to fail (1019 before).
- The charts were drawn with Mermaid in a browser. Nobody has looked at them on GitHub, because nothing is pushed.
