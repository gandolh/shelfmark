---
name: verify-scan-queue
description: Model-checks the scan queue and the save of a scanned book, so that no scan is lost and no book is added twice unasked. Use before and after a change to queueStore, queue.ts, the add page's save, openQueued or discard, flowReducer's queued field, or POST /api/books, and when check-models.mjs says verify-scan-queue failed.
---

# Verify the scan queue

A small TLA+ model of one book that is scanned, kept for later, looked up and saved, in one tab or in two, by one person
or by two who sign in one after the other. TLC checks it in every order the steps can happen, and a test replays each
broken path on the real page, queue and server.

| Rule | The harm when it breaks |
|---|---|
| `NoScanIsLost`: a scan that was kept is in the browser's database until its book is saved or you remove it | A book you scanned in the shop is gone, and nobody says so |
| `NoCopyNobodyAskedFor`: the library has one copy, and one more for each "Add another copy" | One book twice in the library |
| `WhatThePageSaysIsTrue`: when the page says "Not saved", the server doesn't have the book | You add it again, or go looking for a book you have |
| `ABookWaitsOnce`: one book waits once for a person to be looked up | The same ISBN twice on the list |
| `ADoneScanStaysDone`: a scan the page called done is never offered again | A book you saved or removed asks for you again |
| `AScanIsItsOwners`: a person neither sees nor sends what somebody else scanned | Your list holds a stranger's books, and the server looks them up in your name |

## What it found

**`NoScanIsLost` holds** in the code of 2026-12-22 (`Queue.today-waits.cfg`): closed pages, lost answers and failed
removals included. It would break if the scan left before its book is saved (`Queue.take-first.cfg`).

Five broke and are fixed:

- **`NoCopyNobodyAskedFor` and `WhatThePageSaysIsTrue`.** The server never compared, and the page saved on the word of a
  lookup that could be old. Five ways led there: a lost answer, two tabs, a waiting book that was scanned again, a page
  that was left while it saved, a refused lookup. Now the page sends how many copies it showed, and the server refuses a
  book it has more of ([task
  43](../../../corpus/briefs/done/43-a-second-copy-is-saved-only-when-you-ask-for-one.md)). Knowing a repeated save by
  its name leaves the book that is scanned again and the refused lookup open (`Queue.knows-a-repeat.cfg`). Refusing
  until "Add another copy" is pressed stores that copy twice when its answer is lost (`Queue.asks-for-a-word.cfg`).

- **`ADoneScanStaysDone`, one tab, nothing went wrong.** "Look up again" found the book of a waiting scan, and the scan
  stayed after the save. Now the sheet keeps its scan, and leaving ends it only from a sheet with an answer ([task
  44](../../../corpus/briefs/done/44-look-up-again-ends-the-scan-it-came-from.md)). Keeping the scan through every step
  loses it on the offline answer (`Queue.keeps-it-all-the-way.cfg`).

- **`ABookWaitsOnce`.** "Look it up later" pressed twice, or pressed in two tabs, stored the book twice. Now the scan
  is looked for and stored in one transaction ([task
  45](../../../corpus/briefs/done/45-a-book-waits-to-be-looked-up-once.md)). Looking in the tab's own list breaks it
  (`Queue.looks-in-its-list.cfg`).

- **`ADoneScanStaysDone`, the rest.** The browser refused to delete the scan, the page was closed before it was
  deleted, or another tab still listed it. Now a scan leaves the store before the list, "Saved" comes after that, and
  "Review" asks the store first ([task 46](../../../corpus/briefs/done/46-a-scan-that-is-done-stays-done.md)). Both
  halves are needed (`Queue.takes-list-first.cfg`, `Queue.opens-from-its-list.cfg`).

- **`ADoneScanStaysDone`, a book that was typed in.** A save ended only the scan its sheet was opened from, so a waiting
  book that you typed in and saved still asked to be confirmed. Now a save ends every scan with the ISBN ([task
  49](../../../corpus/briefs/done/49-a-waiting-scan-opens-with-todays-library.md)). They are looked for in the store: a
  tab doesn't list what another tab kept (`Queue.ends-its-own-scan.cfg`, `Queue.ends-its-list.cfg`).

**`AScanIsItsOwners` holds** ([task
47](../../../corpus/briefs/done/47-shelfmark-opens-without-a-network.md)). A session that the server ended leaves the
scans on the device, so the store keeps who scanned each one. A list without owners would show them to the next person
(`Queue.shows-everybodys.cfg`) and clear them with that person's sign-out (`Queue.clears-everybodys.cfg`). A page that
comes back after somebody else signed in sends nothing before it is loaded again (`Queue.sends-first.cfg`).
`web/src/auth/sharedDevice.test.ts` replays the three.

The four `Queue.fixed-*.cfg` hold with all the fixes. Each fix was also checked alone, in the model and on a copy of
the code.

## Run it

```sh
node vendor/house-style/bin/check-models.mjs run verify-scan-queue
npx vitest run web/src/offline/queue.replay.test.ts
```

The first needs Java 11 or later and takes one to three minutes. In the second, one test does the steps and the next
ones name the rules. A finding that isn't fixed yet is an `it.fails`: one that turns red means the bug is gone.

The replay calls the real `AddBookPage` with a small stand-in for React's hooks, because the repo has no DOM for tests.
A tab is a fresh copy of the modules, and two tabs share one stand-in for IndexedDB. The server is the real one, on a
database of its own. `/api/lookup` is a stand-in that counts the copies as the route does. No replay asks a catalog or
Google Books.

## When you change the code

1. Change the model in the same way. The comment over each action names its function. One action is the code between two
   `await`s, one IndexedDB transaction, one SQL transaction, or one request on its way.
2. Run both commands. Read a broken rule's path with `/statechart`, then find each of its steps in the code. If a step
   can't happen there, the model is wrong; if every step can, it is a bug, and a replay shows it.
3. `node vendor/house-style/bin/check-models.mjs sync verify-scan-queue` records the files' contents, once every run
   gives its recorded result. Run it only after steps 1 and 2.

## When a finding is fixed

1. Remove `.fails` from its replay.
2. Set the fixed value in every `today` config, because each of them describes the code as it is. In `model.json` the
   configs of the fixed path become `holds`.
3. Move "(the code today)" in the model's comment to the new value.
4. Keep one config with the old value that still breaks the rule: copy a `today` config first, under a name such as
   `Queue.adds-another.cfg`.
5. Move the finding's line above to the past tense, repoint its link to `done/`, and `sync`.

## What it covers, and what it doesn't

- One tab with three saves, two tabs with two, two scans of one book, and one thing that goes wrong at a time. Two
  people have two scans in one tab, or one scan in two tabs. Larger
  runs were tried once and changed nothing: two tabs with two scans and two saves, one tab with two scans.
- A save that gets no answer has reached the server, reaches it later, or never does.
- One person signs out or loses the session, and the other one signs in, or the same one again. Here the cookie and the
  mark in `localStorage` change in one step. In the app the answer of one request lies between them.
- An opened scan is compared with the tab's book list. The model lets that list be from any moment, so it shows
  anything from no copy to all the server has. A book that is deleted is not in the model.
- **"I bought it" is not in the model.** `buy` changes one book by its id, so pressing it twice gives the same book. It
  answers a lost answer with the same sentence as `save`, and ends the same scans.
- **Left out:** the sentences in `words.ts` and the buttons in `ResultSheet.tsx` (a change there doesn't ask for another
  look), the shelf of a scan, a sign-out that waits for the server (`web/src/auth/signOut.test.ts`), a scan without an
  owner from an older version (the first person who lists it gets it), a book without an ISBN, the lookups remembered by
  a tab, CSV import, the cover that is attached after a save, and a browser that clears its storage by itself.
