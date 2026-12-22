# Task 46: A scan that is done stays done

**Depends on:** none. Last of the four from task 38: it needs a browser that refuses to delete, a page closed at the
wrong moment, or two tabs.

**Builder:** Sonnet: two functions of the queue, and the calls to them.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by [task 38](../done/38-a-checked-model-of-the-scan-queue.md), which checked the scan queue in every
order of its steps and replayed what broke.

## Context

When a book is saved or you press "Remove", its scan leaves the list at once. Taking it out of the phone's storage comes
after that, and nobody looks at how it went. Three paths bring the scan back:

1. The browser refuses to delete it, because the disk is full or its database has a fault. The list is empty, and the
   scan is there again when the app starts.
2. The page is closed in the few milliseconds between the two.
3. Another tab read the list before. It still offers the scan, with the answer from before the book was saved.

**What it costs you:** a scan you removed or saved asks for you again. Until [task
43](../done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md) is in, path 3 also ends in a second copy.

The model is `Takes` and `Opens` in the [verify-scan-queue skill](../../../.claude/skills/verify-scan-queue/SKILL.md).
It needs both: reading the store first (`Opens`) doesn't help while a scan leaves the list before it leaves the store.

## Decisions

All settled. None is open.

- **A scan leaves the store first, then the list.** `removeScan` says whether it worked, as `saveLibraryCopy` does.
- **When it didn't work, the scan stays on the list and is looked up again,** so for a saved book it says "Already in
  your library". There is no message of its own.
- **"Saved" comes after the removal.** A page closed before that never said "Saved".
- **"Review" and "Add by hand" ask the store first.** A scan that is gone leaves this tab's list, and nothing opens.
  When the store can't be read, the list is believed: a fault there must not hide a scan that waits.

## Files you OWN

- `web/src/offline/queue.ts` (`removeScan`), `web/src/offline/queueStore.ts` (`takeScan`, and a function that finds a
  scan in the store)
- `web/src/add/AddBookPage.tsx`: the calls in `save`, `buy`, `discard`, `openQueued` and `removeQueued`
- `web/src/offline/queue.replay.test.ts`: only `.fails`, as below
- `.claude/skills/verify-scan-queue/`

## Files you must NOT touch

- `web/src/offline/db.ts`

## What to do

1. Let `removeScan` answer true or false. `takeScan` waits for it, then changes the list or starts the lookup again.
2. Wait for `takeScan` in `save` and `buy` before the "saved" event.
3. Look in the store in `openQueued`. `loadQueue` answers an empty list when it can't read, so it can't be used for this
   as it is.
4. Follow "When a finding is fixed" in the skill for `ADoneScanStaysDone`.

## Acceptance

- Three tests in `queue.replay.test.ts` lose their `.fails` and pass: "a scan that one tab finished isn't offered as new
  in the other", "the page said so when the browser refused" and "the page still showed it when it was closed".
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 46)".

- The three replays lost their `.fails` and pass. No `it.fails` is left in `queue.replay.test.ts`.
- `takeScan` is now async. `save` and `buy` wait for it inside the block that holds off a second save. `findScan` in
  `queueStore.ts` is what "Review" and "Add by hand" ask.
- The `today` configs of `verify-scan-queue` delete from the store first and open from the store.
  `Queue.takes-list-first.cfg` and `Queue.opens-from-its-list.cfg` keep each old half and still break
  `ADoneScanStaysDone`.
- No test covers a store that can't be read (the list is believed), or the second lookup after a refused delete: the
  brief limited the replay file to removing `.fails`.
- Deploy: web only, not done.
