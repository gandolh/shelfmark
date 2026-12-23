# Task 57: A slow lookup shows the phone's own answer

**Depends on:** 55, so the two builders don't meet in the notes.

**Builder:** Sonnet: one timer, one line of text and the flow's event for it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "on a weak signal, the phone's own answer shows while a slow lookup
goes on". The code was read before filing. Line numbers are from that day.

## Context

In a shop with one bar of signal, a lookup neither answers nor fails. The sheet says "Still looking. Open Library can take a few
seconds." after 3.5 seconds (`web/src/add/ResultSheet.tsx:195`, `:212`) and nothing more. The copy of the library on the phone
could say at once whether the book is there. It is asked only after the request failed
(`web/src/add/AddBookPage.tsx:117-125`).

## Decisions

All settled. None is open.

- **After the same 3.5 seconds the sheet shows what the copy says,** and the lookup goes on. The line stands under the ISBN,
  where "Still looking" is today, in the same style.
- **The words:** the copy's answer from `offlineStatus`, then the title when there is one, then "Still looking online." For
  example "Already on Living room · A2: The Odyssey. Still looking online." or "Not in your library, says this device. Still
  looking online." Without a copy, today's sentence stays.
- **The server's answer always wins.** When it comes, the sheet changes as it does today. When the request fails, the offline
  answer comes as it does today.
- **The answer is a fact of the `looking` step** (`web/src/add/flow.ts:379`): a new event sets it, and only for the lookup it was
  asked for. No new step, so Cancel and the queue behave as today.
- **"Look it up later" isn't offered while the lookup still runs.** Cancel and the queue's own button stay the way out.
- **Screen readers hear it once:** the line is the `role="status"` that is there already.

## Files you OWN

- `web/src/add/AddBookPage.tsx`, `ResultSheet.tsx` (`Looking`), `flow.ts`, `types.ts`, `words.ts` and their tests
- `corpus/wiki/offline.md`

## Files you must NOT touch

- `web/src/offline/`, `web/src/auth/`

## What to do

1. Tests on `flow.ts` first: the event sets the answer, a late one for another lookup is dropped, `looked-up` and
   `answered-offline` still move on.
2. The words with a test for each of the four cases (owned, wishlisted, absent, no copy).
3. The timer moves from `Looking` to the effect that asks, so one timer decides both.
4. The skill `verify-scan-queue` covers this flow: follow it before and after the change.

## Acceptance

- With a server that holds the lookup for ten seconds, the sheet shows the copy's answer after about four, and the server's
  answer after ten.
- A fast lookup never shows the copy's answer.
- `npm run check` exits 0. Deploy step: `node cli.ts shelfmark deploy`, the owner's.

## Outcome (2026-12-24)

The `looking` step carries the copy's answer (`slow`), set by the `slow-lookup` event for its own lookup only; the timer
is `whenSlow` in `web/src/add/slow.ts`, started by the effect that asks, so one timer decides both. Six tests in
`flow.test.ts` and `words.test.ts` failed before the change, and `slow.test.ts` had nothing to import; it runs on fake
timers. No new step, so nothing can be typed or pressed on the sheet before the server answers, except Cancel.

Tried in Chrome at 390 px with a lookup held for ten seconds: the copy's line came after about 3.5 to 6 s on a busy
machine and the server's answer at 10 s after it was asked; a half-second lookup never showed the copy. One of the runs
showed no answer within 11.5 s; four later ones did. The scan queue's model and replay ran before and after; no action
of the model changed. Before the change one config did not finish (TLC could not parse its own module), after it all gave
their recorded results.

Not tried: a real phone on a weak signal.

- Deploy: web only, `node cli.ts shelfmark deploy`. Not done.
