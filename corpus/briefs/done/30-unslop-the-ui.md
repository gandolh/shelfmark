# Task 30: Unslop Shelfmark's UI text and look

**Depends on:** task 22 (the research).
**Builder:** Sonnet. About twenty web files, two server rows, nine input class lists.
**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Promoted 2026-12-05 from [the todo](../../todos/unslop-the-ui.md); the research is [ai-tells.md](../../wiki/ai-tells.md).

## Decisions

All settled. None of them is open.

- **The 22 words rows, as the todo words them**, with the tests that move: `web/src/library/bulk.test.ts` (the
  `Left out` line) and `server/src/plugins/errors.test.ts` (the 500 fixture). Proposed text keeps straight
  apostrophes, as the todo writes it.
- **The look rows.** The five text inputs and textareas take `rounded-control border border-outline` in place of
  `rounded-field`, the Filter panel's four value inputs add `border border-outline`, and `EditForm.tsx` drops its
  repeated `h-10.5` and `px-3`. The 42 px height stays.
- **Owner call 1, quotes: keep the mix.** The estate's call is curly (wicket, lantern and ro-housing kept or went
  curly on 2026-12-05), so the two strings the board drew curly and the code had straight go curly:
  `Your books didn’t load` and `The lookup didn’t work. Try again.` (`words.test.ts` moves with it).
- **Owner call 2, "Something went wrong on the way.": keep.** **3, field names in server messages: keep.** Both are
  the research's recommendation.
- **The two found-while-reading rows.** The prompt dialog says `up to {RECOMMENDATIONS_MAX} books`. The password hint in
  `web/src/auth/messages.ts` reads `MIN_PASSWORD_LENGTH`, which moves there from `ChangePassword.tsx`: that file
  already imports `auth/messages`, so the other way round would be a cycle.
- `DESIGN.md` and `docs/getting-started.md` name the renamed buttons.

## Files you OWN

- The web and server files the todo's rows name, `web/src/auth/messages.ts`, `web/src/account/ChangePassword.tsx`,
  `DESIGN.md` (the book page line), `docs/getting-started.md` (one line).
- Corpus: [ai-tells.md](../../wiki/ai-tells.md), [status.md](../../wiki/status.md), [log.md](../../log.md), the todo.

## Acceptance

- [ ] Each row reads as the todo proposes; the nine inputs have the outline edge.
- [ ] `npm run check` exits 0; the browser specs pass but for failures that predate this; `bash corpus/lint.sh`.

## Owner steps

- `node cli.ts shelfmark all` from vps-deploy: two server strings changed, so the container is rebuilt.

## Owner decisions

- Answered 2026-12-05 (owner): "also approved the unslop thing", with the work style "Always pick recommended". The
  three owner calls are kept as recommended; call 1's conditional (the two drawn strings curly if the estate is curly)
  is taken.

## Outcome (2026-12-05)

Built as briefed, in two code commits rather than the three the research sketched: `EditForm.tsx` holds both a words
row and a look row.

**Ticket:** none moved; the board was not reachable from this session.
**Commits:** `9e96b85` (server), `66aa8fa` (web, `DESIGN.md`, the guide) and this commit (corpus).
**Checks run:** `npm run check` (exit 0). The browser specs from `web/` against `npm run dev` with a scratch data
folder, a seeded scratch account and `docs/images/demo-seed.mjs`'s 27 books: 22 passed, 68 skipped (the screenshot
cases), 1 failed. The failure, "every Tab stop on /wishlist shows a ring", fails the same way with this change stashed:
the wishlist's `TabsPanel` takes a Tab stop with `outline-none` ([a todo](../../todos/the-wishlist-panel-takes-a-tab-stop-with-no-ring.md)).
`shots.spec.ts` for `login`, `library-filter` and `add-manual` at both widths and themes: every field shows its edge,
the same as the Sort by select. `bash corpus/lint.sh`.
**Checks skipped:** none.
**Owner steps:** `node cli.ts shelfmark all` from vps-deploy.
