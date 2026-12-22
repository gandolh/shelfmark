# Task 45: A book waits to be looked up once

**Depends on:** none.

**Builder:** Sonnet: one function that does its two steps in one transaction.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by [task 38](../done/38-a-checked-model-of-the-scan-queue.md), which checked the scan queue in every
order of its steps and replayed what broke.

## Context

When you keep a book for later that is waiting already, the page says so and doesn't keep it twice. It looks for the
book in the list this tab has in memory, and stores the scan after that. Two paths get past it:

1. "Look it up later" is pressed twice before the first scan is stored. That takes a few milliseconds, or longer while
   the phone writes a big library to its offline copy.
2. Two tabs, or the installed app and a tab, each keep the book. Neither knows the other's list.

**What it costs you:** the same ISBN twice under "Waiting to look up". Until [task
43](../done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md) is in, saving both makes two copies. After it, the second
one says "Already in your library".

The model is `Checks` in the [verify-scan-queue skill](../../../.claude/skills/verify-scan-queue/SKILL.md).

## Decisions

All settled. None is open.

- **`addScan` looks and stores in one `readwrite` transaction.** The browser runs those one after the other for all tabs
  of the app. No index and no new database version.
- **When the store has the book already, the answer is "already",** and the scan it found joins this tab's list, so the
  page shows what it says.
- **The scan that waited first stays,** with the shelf picked for it.

## Files you OWN

- `web/src/offline/queue.ts` (`addScan`), `web/src/offline/queueStore.ts` (`queueScan`)
- `web/src/offline/queue.replay.test.ts`: only `.fails`, as below
- `.claude/skills/verify-scan-queue/`

## Files you must NOT touch

- `web/src/offline/db.ts`: its version stays 2

## What to do

1. In `addScan`, read all scans and add the new one from that request's `onsuccess`, unless one has the ISBN. Say which
   of the two happened.
2. In `queueScan`, answer "already" for a scan that was there.
3. Follow "When a finding is fixed" in the skill for `ABookWaitsOnce`.

## Acceptance

- "two presses keep it once" and "two tabs keep it once" in `queue.replay.test.ts` lose their `.fails` and pass.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 45)".

- "two presses keep it once" and "two tabs keep it once" lost their `.fails` and pass.
- `addScan` answers `{ added, scan }`: `added` is false when the book waited already, and `scan` is the one that waited
  first.
- The `today` configs of `verify-scan-queue` check the store. `Queue.looks-in-its-list.cfg` keeps the old check and
  breaks `ABookWaitsOnce`.
- Deploy: web only, not done.
