# Task 39: Find again keeps the list when Open Library is down

**Depends on:** none.

**Builder:** Sonnet: one counter and one message.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

"Find again" looks for books similar to yours and replaces the list. When the source doesn't answer, the list you have
stays.

`server/src/features/recommendations/similar/candidates.ts:59-66` swallows every failed search. When all of them fail,
there are no candidates, so `similar/job.ts:63-66` stores an empty list and says "Open Library had no book you don't
have already." The list is gone, and the sentence is false.

## Decisions

All settled. None is open.

- **When every search failed, `gatherCandidates` throws**, the job ends as failed and the stored list stays.
- **The message names the cause:** "Open Library didn't answer. Your list is unchanged." Today's failure message
  speaks of the model.
- **When only some searches fail, nothing changes.** The others still count.

## Files you OWN

- `server/src/features/recommendations/similar/candidates.ts`, `server/src/features/recommendations/similar/job.ts`
  and `similar.test.ts` beside them

## Files you must NOT touch

- `web/`, the embedder

## What to do

1. Write the test where every search throws.
2. Count the failures and throw.

## Acceptance

- After that test the stored rows are the ones from before, and the job's state is failed with the new message.
- `npm run check` exits 0. Deploy step: the server, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 39)".

- `gatherCandidates` counts the searches that fail and throws `CatalogSilent` when all of them did. A profile with no
  search to make doesn't throw.
- The job ends as failed with the new message, and the stored rows stay. The page already shows a failed job's message.
- The test of an outage failed first: the job ended "done" with "Open Library had no book you don't have already."
- Deploy: the server, not done.
