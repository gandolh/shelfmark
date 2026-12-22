# Task 49: A scan that waited is checked against the library when it is opened

**Depends on:** tasks 42 to 46. They change the same files, and task 43 builds the piece that this one uses. Build it
after all of them.

**Builder:** Opus: three paths of one state machine that has a checked model.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A scan made without a signal waits in a list and is looked up later. When you open it, the app says what is true now,
not what was true when it was looked up.

Task 43 keeps a second copy out of the library: the server refuses it when you press Save. Three smaller things are
left.

1. **The sheet still offers a book you have.** The answer sits in memory (`web/src/offline/queueStore.ts:89`) and
   `open-queued` shows it as it is (`web/src/add/flow.ts:403`). When the book was saved in between, by hand or on the
   other phone, the sheet says "found" and lets you pick a shelf. Only after Save do you read that you have it.
2. **The scan stays in the list after its book is saved another way.** `save` in `web/src/add/AddBookPage.tsx:185`
   removes a scan only when the book was opened from the list.
3. **"Look up again" loses the shelf.** The scan was queued with a shelf. `retry` (`flow.ts:383-388`) starts a plain
   lookup, and the book is saved without one. Task 44 keeps the scan through "Look up again", but says nothing about
   its shelf.

All three were run against the real modules on 2026-12-22, before tasks 43 to 46 were built. Case 1 gave `step:
"found"` for a saved book with 1 scan left, and case 3 gave the shelf as not set.

## Decisions

All settled. None is open.

- **Opening a scan compares its answer with the book list the app has now,** with the same function that task 43 uses
  after a refusal. A book you have by now shows "Already in your library" or "On your wishlist". There is no new
  lookup.
- **Without a network the same comparison is made** with the copy on the phone.
- **Saving a book removes every waiting scan with its ISBN,** however the book was saved. This is the rule in
  `corpus/wiki/scanning.md`: a scan leaves the list when its book is saved. It goes through task 46's removal, so the
  store comes first there too.
- **The shelf stays with the scan** through "Look up again" and everything that follows from it.
- **Leaving the sheet keeps or ends the scan as task 44 says.**

## Files you OWN

- `web/src/add/flow.ts`, `web/src/add/AddBookPage.tsx`, `web/src/offline/queueStore.ts` and their tests
- `.claude/skills/verify-scan-queue/`, and the scan queue part of `corpus/wiki/scanning.md`

## Files you must NOT touch

- `web/src/add/words.ts` beyond a needed import, the server, `web/src/offline/db.ts`

## What to do

1. Follow the verify-scan-queue skill: these files are covered by its model. Read what tasks 43 to 46 changed first.
2. Write the three cases as tests of `flowReducer` and of the queue.
3. Carry the shelf where task 44 carries the scan.
4. Add a function to the queue that removes scans by ISBN, and call it after a save and after "I bought it".

## Acceptance

- Queue a scan, let it be answered, save the same ISBN by typing it: the list is empty.
- Queue a scan with a shelf, get "nothing found", press "Look up again", save: the book is on that shelf and the list
  is empty.
- Queue a scan, save the book on another device, open the scan after the book list has loaded: it says that you have
  it and on which shelf.
- The model's runs give their recorded results. `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 49)".

- `open-queued` carries the page's book list and, without a network, the phone's answer. `lookupNow` in
  `web/src/add/flow.ts` compares with `lookupFromLibrary`, the function of task 43. The list only adds to the answer: it
  can be older, and then it would hide a book the lookup had just found. So a book you deleted after the lookup still
  opens as "Already in your library", as before.
- The phone's copy has no ids, so a book that only it knows opens as the offline answer. Leaving that sheet keeps the
  scan, as task 44 says.
- `takeScansOf` in `web/src/offline/queueStore.ts` ends a saved book's scans. It reads the store first, because a tab
  doesn't list what another tab kept.
- `queued` in `FlowState` is now `{ id, shelf }`. The shelf also reaches "On your wishlist", which took one line in
  `ResultSheet.tsx`, and "Add another copy".
- A wish added from the recommendations, and "I bought it" on a book's own page, don't end a waiting scan. It opens
  with what the library says.
- The replay "a book that waits is scanned again with a network" expected the old list, so it now expects an empty one.
- The model has a new constant, `SaveEnds`, and three new configs. All 29 give their recorded result.
- `npm run check` exit 0. Deploy: web only, not done.
