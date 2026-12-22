# Task 50: A waiting scan that met a busy server is tried again

**Depends on:** tasks 43 to 46 and 49, which change the same file.

**Builder:** Sonnet: one condition and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Scans that wait for a network are looked up when it comes back. If the server is restarting at that moment, or the
session has ended, every one of them is marked as failed, and the app doesn't try again.

`web/src/offline/queueStore.ts:83-86` keeps a scan waiting only for the code `network`. A 401, a 429 or a 502 puts it
in `refused`. That set is cleared only by the `online` event (`:103-107`) or a reload, and a phone that has a network
gets no such event. Opening Add a book again doesn't help either. The list then offers "Add by hand" and "Remove" for
a book that the app never looked up.

Measured for 401, 429 and 502: failed after 1 call, still failed after Add a book was opened again, answered only
after an `online` event. The queue starts from `web/src/pwa/OfflineNotice.tsx:16`, which is outside the sign-in gate,
so a phone whose session has ended fails the whole list before the login page is filled in.

## Decisions

All settled. None is open.

- **A 401, a 429 and a status of 500 or more leave the scan waiting and stop the run,** like a lost network. No scan
  after it is sent.
- **Other refusals still mark the scan as failed** and offer "Add by hand".
- **The run starts again** when Add a book opens, when the page comes back to the front, after a sign-in and on
  `online`. There is no timer.
- **Nothing is looked up while nobody is signed in.**

## Files you OWN

- `web/src/offline/queueStore.ts` and its tests, `web/src/pwa/OfflineNotice.tsx` (only the line that starts the
  queue), and the place that starts it after a sign-in
- `.claude/skills/verify-scan-queue/`, because its model covers `queueStore.ts`
- The scan queue part of `corpus/wiki/scanning.md`

## Files you must NOT touch

- `web/src/add/flow.ts`, the server, `web/vendor/ward/`

## What to do

1. Write tests with a 401, a 429, a 502 and a 400, each with two scans waiting.
2. Add one helper for "try later" beside `isApiError` and use it in `drain`.
3. Move the start of the queue inside the gate.
4. Follow the verify-scan-queue skill for the change in `drain`: a lookup that is refused for now is one more step of
   its model.

## Acceptance

- After a 401, a 429 or a 502 both scans still wait and one call was made. Opening Add a book again looks both up.
- After a 400 that scan is failed and the next one is looked up.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 50)".

- `isTryLater` in `web/src/api.ts` is the helper. `drain` stops on it and marks the other refusals as failed.
- `startScanQueue` now runs from the signed-in half of `web/src/auth/AuthGate.tsx`, and no longer from
  `OfflineNotice`. Signing out calls the new `stopScanQueue`, so nothing is looked up until the next sign-in. It also
  drains when the page comes back to the front.
- A trigger that arrives while a run is under way is not kept. If that run then stops, the scans wait for the next one.
- A scan refused for now still reads "Waiting for the network", also when the server is what refused.
- The model has one more step, `DrainPutOff`. It changes nothing, and all 29 configs give their recorded result.
- Deploy: web only, not done.
