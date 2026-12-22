# Task 40: A pick nobody could check is not called missing

**Depends on:** none.

**Builder:** Sonnet: one more list from the job to the page.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Shelfmark checks every book an AI recommends against Open Library. A book it could not check is reported as that, and
not as "not found".

`server/src/features/recommendations/job.ts:39-53` turns a thrown lookup into "no match". During an outage the page
lists real books under "Not found in Open Library, so not shown:" (`web/src/wishlist/AskClaudeDialog.tsx:172`,
`web/src/wishlist/Recommendations.tsx:159-164`), which reads as if the AI had made them up.

## Decisions

All settled. None is open.

- **The job gets a third list, `unchecked`**, in `shared/src/recommendations.ts` beside `notFound`.
- **The page names it separately:** "Couldn't be checked, because Open Library didn't answer:" and the titles. Pasting
  the same answer again tries them again.
- **Found picks are saved as today**, and a real non-match stays "not found".

## Files you OWN

- `shared/src/recommendations.ts`, `server/src/features/recommendations/job.ts`,
  `web/src/wishlist/AskClaudeDialog.tsx`, `web/src/wishlist/Recommendations.tsx` and their tests

## Files you must NOT touch

- `server/src/features/recommendations/similar/`

## What to do

1. Test an import of three picks: one found, one without a match, one whose lookup throws.
2. Add the list and show it.

## Acceptance

- Each pick ends in its own list, and the page shows both sentences.
- `npm run check` exits 0. Deploy step: `all`, the owner's.

## Outcome (2026-12-22)

Built as decided, in the commit ending in "(brief 40)".

- The import job has `unchecked` beside `notFound`; a pick whose lookup throws goes there.
- The dialog shows both sentences with their titles. The line under "Ask your AI…" counts both.
- The three-pick test failed first. The page was checked in a browser against a fake Open Library; the web app has no
  component tests.
- Deploy: `all`, not done.
