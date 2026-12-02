# Task 26: Recommendations only in Romanian, English or, rarely, French

**Depends on:** nothing.

**Builder:** Opus (server ranking, the import check and the prompt change together).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task neither source puts a book on the Wishlist's recommendations unless its language is Romanian or English,
with French allowed in a few slots at most, and books already stored in another language stop showing.

## Context

On 2026-12-02 the owner said: "For recommendations, both for claude and model, we should put only Romanian, english or
french (rarely) books."

How it works today ([recommendations.md](../../wiki/recommendations.md)):

- **Similar books** (`server/src/features/recommendations/similar/`). [candidates.ts](../../../server/src/features/recommendations/similar/candidates.ts)
  keeps a work if its language fits the library's own languages (`readable`, from `profile.languages` and the languages
  each held author is read in) and drops Cyrillic and Greek titles unless the library has them (`foreignScript`). So a
  library holding one German or Italian book can surface German or Italian candidates. `CatalogWork` carries
  `language` (Open Library's first language, via `languageOf`) and `languages` (all of them);
  [openlibrary.ts](../../../server/src/features/recommendations/openlibrary.ts) lines 37-44.
- **From Claude** (`job.ts`, `POST /api/recommendations/import`). The prompt in
  [prompt.ts](../../../web/src/wishlist/prompt.ts) already asks for "Romanian or English", but nothing checks the answer:
  each pick is matched in Open Library and stored with whatever `work.language` that gives.
- Both lists are filtered again on every read by `withoutKnown` (`routes.ts` line 45 calls `store.list`), so stored rows
  can be hidden without a migration. The page's language segments (`SourceList` in
  [Recommendations.tsx](../../../web/src/wishlist/Recommendations.tsx)) filter by the language each row already has.

## Decisions

All settled. None of them is open.

- **One allowlist, in `@shelfmark/shared`:** `RECOMMENDATION_LANGUAGES = ["ro", "en", "fr"]` and
  `FRENCH_MAX = 3`. Reason: both sources and the prompt need the same rule, and the web prompt already imports from
  shared.
- **A work passes when its first language (`work.language`) is in the allowlist.** When Open Library gives no language
  at all (`language === null` and `languages` empty), the work passes only if its title is in the Latin script (the
  existing `foreignScript` test already catches Cyrillic and Greek; keep it). When the language is known but not in the
  list, the work is dropped, even if the library holds books in that language. A work whose first language is allowed but
  that also lists an unlisted one stays (Open Library lists every edition's language; only the first counts, as the
  translation filter already assumes).
- **French is rare by a cap and by order.** Both sources are ranked or listed with Romanian and English first; French
  rows fill slots only after that and never more than `FRENCH_MAX` (3) in one source's list. In Similar the model score
  still orders within each group (a French work never outranks an English one by score alone). For From Claude the
  picks keep Claude's order, with French ones moved after the others and cut at 3. Reason: the owner said "rarely";
  a count is checkable, "rarely" is not.
- **Enforced on the server, asked for in the prompt.** Similar applies the rule in `candidates.ts` (a new
  `allowedLanguage` beside `readable`, applied before the model so excluded works are never embedded) and in the
  ranking for the French cap. Import applies it after the Open Library match, in `job.ts`, and counts the dropped picks
  in the job's `dropped` number; the dialog's status line already shows it, and the wording becomes "N dropped (not
  Romanian, English or French, or already yours)" in place of today's text, whichever it is. The prompt now says: "in
  Romanian or English, or occasionally French (at most 3 of them)".
- **Stored rows follow the rule on read.** Add the allowlist and the French cap to the read-time filter that
  `store.list` goes through, so rows stored before this task disappear without a migration; no row is deleted. A refresh
  or an import rewrites them as before.
- **The translation filter stays.** A translated edition of a held work (the "Анна Каренина" case) is still dropped as
  today; the allowlist is an extra gate, not a replacement.
- **No Google Books call is added.** The language comes from Open Library data already fetched.

## Files you OWN

- `shared/src/recommendations.ts` (the constants) and its test, [candidates.ts](../../../server/src/features/recommendations/similar/candidates.ts),
  [rank.ts](../../../server/src/features/recommendations/similar/rank.ts), [job.ts](../../../server/src/features/recommendations/job.ts),
  [store.ts](../../../server/src/features/recommendations/store.ts) (the read filter), the tests beside them and
  [similar.test.ts](../../../server/src/features/recommendations/similar/similar.test.ts)
- [prompt.ts](../../../web/src/wishlist/prompt.ts) and [prompt.test.ts](../../../web/src/wishlist/prompt.test.ts)
- `corpus/wiki/recommendations.md` (the filters list), the outcome, `log.md`

## Files you must NOT touch

- The migrations, the model and its files, the dedup rules (a)-(d), the page layout, the Open Library catalog queue.

## Steps

1. Add the constants and a pure `allowedLanguage(work)` and `capFrench(items, max)` in shared or the server's
   `recommendations` folder, with unit tests: ro/en pass; fr passes; de, it, ru, es are dropped; unknown language with a
   Latin title passes; unknown with a Cyrillic title is dropped; four French rows become three, after the rest.
2. Wire Similar (candidates before the model, cap after ranking) and the import and the read filter.
3. Update the prompt and its test; update the dialog's "dropped" wording if it changes.
4. Run the fixture-based tests (`recommend.test.ts`, `similar.test.ts`) with a Spanish and a German fixture work.
5. Update the wiki's filter list: the allowlist, the cap, the read-time rule.

## Acceptance

- [ ] A Similar refresh on the fixtures returns no work whose first language is outside ro/en/fr, and at most 3 French.
- [ ] An import of picks whose matched works are German or Spanish drops them and counts them in `dropped`.
- [ ] A stored row in another language does not appear in `GET /api/recommendations` after the change.
- [ ] The copied prompt names Romanian, English and occasional French with the cap.
- [ ] No new network call (the tests use the recorded fixtures; nothing calls Google Books).
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts shelfmark all` from the vps-deploy checkout (the server changes).
- Press "Find again" once on the Similar tab and look at the languages in the list.

## Owner decisions

- Asked 2026-12-02 (owner): only Romanian, English or French (rarely) for both sources. The cap of 3, the
  after-the-others order, and the rule for unknown languages are the controller's calls (owner may overrule).

## Outcome (2026-12-02)

- `RECOMMENDATION_LANGUAGES` and `FRENCH_MAX` are in `shared/src/recommendations.ts`. `allowedLanguage` and `capFrench`
  are in `server/src/features/recommendations/languages.ts` with their tests. They stay out of shared because the
  code-structure skill keeps shared for the API contract both sides import, and the web needs only the constants.
- **No language at all** passes when the title has no letter outside the Latin script. Common-script letters count as
  Latin, so "Ispovedʹ" and "1984" pass and Cyrillic, Greek and CJK titles drop. `foreignScript` stays in the candidates
  chain unchanged.
- **Similar.** `candidates.ts` adds `allowedLanguage` beside `readable`, before the model. A test asserts that the
  German, Spanish, Italian and Cyrillic fixture works never reach the embedder. `rank.ts` sorts French after the others
  (by score within each group) and stops at 3 French inside its existing per-author loop. That puts the cap inside the
  ranking rather than after it, because `similar/job.ts` is not in the brief's files.
- **Import.** `job.ts` drops a matched work outside the list (it still counts as checked), then `capFrench` keeps
  Claude's order with French last and cut at 3. `added` now counts only picks that show after the append. A French pick
  stored behind 3 earlier French Claude rows is hidden by the read cap and counts as dropped, not added. `dropped` is
  the language drops, the known books and every found pick that doesn't show.
- **Read filter.** `store.list` hides rows outside the list, then caps French per source after the others and cuts each
  source at the limit. Before, the per-source counter ran in score order, so a high-scoring French Similar row could
  take a slot. A stored row keeps only its first language, so a row stored earlier for a work whose first language
  couldn't be mapped reads as "no language" and passes on a Latin title. This is noted in the wiki.
- The prompt reads "in Romanian or English, or occasionally French (at most 3 of them)" (`FRENCH_MAX` interpolated). The
  dialog reads "Added N; M dropped (not Romanian, English or French, or already yours)." (`AskClaudeDialog.tsx`, the
  one file touched outside the brief's list, which step 3 names).
- Fixture: `fixtures/search-languages.json`, hand-written in the recorded `search.json` shape (14 works: English,
  Romanian, no language, German, Spanish, Italian, Cyrillic, and four French by four authors). Both the Similar and the
  import tests use it. No new network call.
- `npm run check` exits 0. Server and web: `node cli.ts shelfmark all`, then "Find again" on the Similar tab.
