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

## Outcome (2026-12-02)

Built on local `main` in six commits: `b88ecf3` (before shots), `908e4c9` (the three drawn options), `ee12f9f`
(migration 6, the shared schema, the store and the ranking), `402e7be` (`CloseTo` and the row), `12d800e` (after
shots), `9176dda` (the link stretched over the whole strip). Ready for deploy: `node cli.ts shelfmark all`, then
"Find again" on the Similar tab. Shots and the drawn pages: `corpus/verify/2026-12-02-close-to/`.

**The pick.** Three options drawn as static pages with the app's tokens and fonts (`option-a.html`, `option-b.html`,
`option-c.html`, and `today.html` as the baseline drawn the same way), three cases each: Frații Jderi close to
Baltagul (rated 5, with a stand-in cover), Typee close to Moby-Dick (rated 3, placeholder), Notre-Dame de Paris close
to Les Misérables (on the wishlist, unrated). Scored 0-2 on the rubric, in its order; growth is a drawn row against
today's drawn row, at 1280 / at 390.

| Rubric, in order | A, source strip | B, chip | C, quote line |
|---|---|---|---|
| 1. Source book recognisable at a glance at 390 | 2: a 28 px cover and the bold title | 1: a 20 px cover; a long title cut to "Les Misérabl…" | 0: no cover, a title among words |
| 2. Rating as a pattern, no digit | 2 | 2 | 2 |
| 3. Grows at most 28 px | 2: +26 / +0 | 2: +14 / +0 to +17 | 2: +0 / +0 |
| 4. Keeps surfaces and edges | 2: a control-grey island | 2: a control-grey pill | 0: flat text |
| 5. No cover, no rating | 2: the placeholder's initial reads at 28 px; the word replaces the stars | 1: the 20 px initial barely reads; the word squeezed beside a cut title | 2: nothing to draw |
| Total | 10 | 8 | 6 |

**A wins** (on the first criterion already), the controller's expected winner.

**Data.** Migration 6: `ALTER TABLE recommendations ADD COLUMN close_to TEXT CHECK (close_to IS NULL OR
(json_valid(close_to) AND json_type(close_to) = 'object'))`. Tested on a version-5 database with stored rows (they
keep everything, `close_to` null) and on the scratch database the shots used (7 rows migrated, then refilled).
`closeToSchema` / `CloseTo` in `shared/src/recommendations.ts`; `recommendationSchema.closeTo` is
`closeToSchema.nullable()`. `LibraryBook` and `Seed` carry `id`; `rank.ts` exports `closeToOf(seed)` and fills
`Ranked.closeTo` beside `reason`; `similar/job.ts` stores it. `StoredRecommendation.closeTo` is optional, so the From
your AI import (`features/recommendations/job.ts`) stays untouched and stores null. The upsert sets `close_to` too, so
a Claude import that takes over a Similar row clears it. `store.list` reads it with `safeParse`: a value out of shape
is null, never a failed list.

**Web.** `web/src/wishlist/CloseTo.tsx`: `CloseTo` (the strip) and `RecommendationReason` (the strip, or the sentence
when `closeTo` is null). `RatingStars` (five `StarIcon`s, `role="img"`, `aria-label="Rated N out of 5"`) is exported
from `RatingField.tsx`. The cover comes from the library copy (`useBooks` in `SourceList`): `coverUrl(id,
coverUpdatedAt, 160)` when the book has a cover, so the URL is the versioned one the table already cached; no copy or
no cover gives the placeholder from `closeTo.title`, with no request. The title's `Link` is stretched over the strip
(`after:absolute after:inset-0`), so a tap on the cover or the stars opens the book and the focus ring circles the
strip (a ring on the inline title sat inside the clamped paragraph, which hides overflow). The link's accessible name
is the stored sentence (an `sr-only` span; the visible "Close to", title and stars are `aria-hidden`), checked in the
browser: one link, "Close to “Baltagul”, rated 5.", to `/books/17`.

**Heights** (`li`, scratch data: the 27 demo-seed books plus Moby-Dick rated 3, Les Misérables on the wishlist, a
stand-in cover on Baltagul; rows from `search-languages.json` and a word-hash embedder, no network):

- 390x844: 183 px before and after on every row; the 96 px cover still sets the height.
- 1280x800: 149 px before, 175 px after (+26).
- Long titles at 390 (scratch rows retitled): a two-line title +22, a three-line title with a two-line source +20, a
  two-line source alone +14, each against the same row's sentence. The bound is the strip (48 px plus 4 px margin)
  minus a one-line sentence (26 px): +26, so no row grows more than 26 px.

**Checks.** `npm run check` exits 0 (1019 tests). New tests: migration 6 (old rows, the CHECK), the ranking's
`closeTo` (id, title, rating, null when unrated), the refresh storing it, the Claude takeover clearing it, a bad
stored value, the list serializing it byte for byte and refusing a rating of 6, and `CloseTo.test.ts` (cover URL at
160, link, stars filled and outlined, placeholder with no image, collection words, the sentence fallback for older
and From your AI rows). Browser checks on the scratch servers: no request left the dev server; the only cover
request was `/api/books/17/cover?v=…&w=160`.

**Deviations.** The sentence is the link's name through an `sr-only` span, not an `aria-label` on the strip, and the
stars' own label sits under `aria-hidden` there (a screen reader would otherwise hear the rating twice);
`RatingStars` keeps its `role="img"` label for other uses. `replies.test.ts` gained one serializer test. The verify
folder also holds `today.html`, `drawing.css` and `stand-in-cover.svg`; the pages load the fonts from the
checkout's `node_modules`.
