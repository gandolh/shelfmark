# Task 28: "Close to" a book shows its cover and its stars

**Depends on:** 23 (the "From your AI" names), 27 (the small cover sizes the thumbnails use). Task 26 may land before or after it.

**Builder:** Opus (a data change on the server and a design step on the web).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task a Similar books row no longer says `Close to “The Devils”, rated 5.` in plain text: it shows the book
it is close to as a small cover with its title in bold, and the rating as filled stars.

## Context

On 2026-12-02 the owner said: "Instead of Close to "The Devils", rated 5. we should have some filled stars patterns and
the close to books should be emphasized somehow near it. Maybe do a research about the design of it, but make it more
sugestive and better ui/ux than just the plain text."

Today:

- [rank.ts](../../../server/src/features/recommendations/similar/rank.ts) `reasonFor(seed)` builds one string: `Close to
  “<title>”, rated <n>.`, or `… on your wishlist.` / `… in your library.` when there is no rating. It is stored in
  `recommendations.reasons` and shown by `RecommendationRow` in
  [Recommendations.tsx](../../../web/src/wishlist/Recommendations.tsx) as a plain 14 px paragraph under the author line.
- A `Seed` ([profile.ts](../../../server/src/features/recommendations/similar/profile.ts)) knows `title`, `rating`
  (the best rating anyone in the household gave, 1-5) and `collection`, but not the book's id, and `LibraryBook` in
  [store.ts](../../../server/src/features/recommendations/store.ts) is read without `b.id`.
- Stars exist: `StarIcon` in [RatingField.tsx](../../../web/src/book/RatingField.tsx) (filled and outline, used at 14 and 16
  px in `OtherReaders.tsx` and `BookDetails.tsx`). Covers exist: `CoverImage` renders a library book's cover or its
  typographic placeholder.
- The From your AI source (`claude`) keeps Claude's one-line reason as free text; it is not a "close to".

Familiar patterns to start from: Goodreads' and StoryGraph's "because you liked ..." rows and Letterboxd's "Similar
to" strips, Netflix's "Because you watched ...": a small poster of the source item and its name, then the
recommendation. Apple Books uses stars as filled and outline glyphs, never as a number.

## Decisions

All settled. None of them is open.

- **Data first: structured, not text.** Add a nullable `close_to` TEXT column (JSON) to `recommendations` in a new
  migration, holding `{ "bookId": number, "title": string, "rating": number | null, "collection": "owned" | "wishlist" }`.
  `LibraryBook` and `Seed` gain `id`; the ranking fills `closeTo` beside `reason` (the sentence stays in `reasons` as the
  accessible text and as the fallback). `recommendationSchema` in `@shelfmark/shared` gains
  `closeTo: { bookId, title, rating, collection } | null` (nullable, so the web copes with old rows and with
  `claude` rows). A refresh replaces the Similar rows, so every row gets it after the first "Find again"; until then the
  card falls back to the old sentence.
- **One book per row.** The ranking already keeps each candidate's best seed; show that one. Not a list of three. Reason:
  a second book doubles the height of every row on a phone, and the owner's complaint was about one line.
- **The design is chosen inside this task from three drawn options** (a small design step, no separate research brief;
  the patterns above are the research). Draw the three in `corpus/verify/2026-12-02-close-to/` as static HTML pages
  rendered at 1280x800 light and 390x844 dark with a Similar book row from the demo seed and the three cases
  (rated 5, rated 3, no rating on the wishlist):
  - **A, source strip:** under the author line, a rounded strip on `bg-control`: the source book's 28 px cover (the 160 px
    variant), then "Close to" in muted text and the title in semibold ink on one line, ellipsised at two lines, and the five stars
    below the title.
  - **B, chips:** a pill chip with a 20 px cover, the title in semibold, and the stars to its right; "Close to" as a muted
    label before it. Smallest option.
  - **C, quote line:** no cover; "Because you rated" then the five stars, then the title in bold, one line.
- **The builder picks by this rubric, in order:** (1) the source book is recognisable at a glance on a 390 px phone
  (a cover wins over a title); (2) the rating reads as a pattern, not a number (filled and outline stars, no digit);
  (3) the row grows by at most 28 px over today's row height; (4) it keeps the app's surfaces and edges (islands, hairlines),
  no flat text-only look; (5) it works for a book with no cover (the typographic placeholder) and no rating (no stars, the
  collection word instead: "on your wishlist", "in your library"). Write the three scores and the pick in the outcome.
  Controller's call (owner may overrule): the expected winner is A.
- **Stars:** reuse `StarIcon` at 14 px, five in a row, filled in the accent for the rating and outline in muted for the
  rest, in a `role="img"` span with `aria-label="Rated 5 out of 5"`. The sentence in `reasons` stays as the row's
  accessible text through `aria-label` on the strip or a `sr-only` span (so screen readers hear one sentence, not
  five stars).
- **The strip links to the book.** The source book's title is a `Link` to `bookRoute(bookId)`. Reason: "what is this close
  to?" is a natural next tap. A book deleted since is not a problem: the link goes to the not-found page the app
  already has; do not special-case it, but also read the title and rating from `closeTo` so the strip still renders.
- **No Google calls, no new network call:** the thumbnails are `coverUrl(bookId)` at width 160 from task 27.

## Files you OWN

- `server/src/db/migrations.ts` (one new migration) and its test, `shared/src/recommendations.ts`,
  [store.ts](../../../server/src/features/recommendations/store.ts) (read and write `close_to`, add `b.id` to the library
  query), [profile.ts](../../../server/src/features/recommendations/similar/profile.ts),
  [rank.ts](../../../server/src/features/recommendations/similar/rank.ts), [job.ts](../../../server/src/features/recommendations/similar/job.ts),
  the tests beside them
- [Recommendations.tsx](../../../web/src/wishlist/Recommendations.tsx) (the row), a new `CloseTo.tsx` beside it and its test,
  [RatingField.tsx](../../../web/src/book/RatingField.tsx) only to export a five-star display if one is missing
- `DESIGN.md` (the Wishlist paragraph), `corpus/wiki/recommendations.md`, `corpus/wiki/data-model.md` (the new column),
  the outcome, `log.md`

## Files you must NOT touch

- The embedding model, the filters, the From your AI import, the language rules of task 26.

## Steps

1. Before shot: the Similar tab, 1280x800 light and 390x844 dark.
2. Draw the three options (see above), score them, pick, and record it in the outcome.
3. Migration, shared schema, store, ranking; a ranking test that `closeTo` carries the best seed's id, title and rating,
   with `rating: null` for an unrated seed.
4. Build `CloseTo` from the winner; the row falls back to the sentence when `closeTo` is null.
5. After shots, same sizes, with the three cases.

## Acceptance

- [ ] A Similar row built after a refresh shows the source book's cover thumbnail, its title in bold and the stars; a
  wishlist or unrated source shows the collection word and no stars.
- [ ] A row with `closeTo: null` (older rows, or From your AI) still shows its sentence.
- [ ] The row is no more than 28 px taller than today's at 390x844.
- [ ] The three options, their scores and the pick are in the outcome; the shots are in `corpus/verify/2026-12-02-close-to/`.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts shelfmark all` from the vps-deploy checkout (a migration and a server change).
- Press "Find again" on the Similar tab so the rows are rebuilt with the new data.

## Owner decisions

- Asked 2026-12-02 (owner): filled stars and an emphasised "close to" book, with a look at the design. The three
  options and the expected winner (A, the source strip) are the controller's calls (owner may overrule the pick after
  seeing the shots).
