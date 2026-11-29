# Task 21: The page sits on gray, not beige

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-11-29 the owner said: "For my app backgrounds, i would like to have gray tones instead of beige." Shelfmark is one of
the five apps whose page sits on a warm ground today (Shelfmark, Lantern, Almanac, ro-housing and Atrium); the
estate's other apps are already gray, and Mercatus keeps its brand palette. Its tokens, in `web/src/styles/index.css`: `--color-ground` `light-dark(#f6f3ef, #141310)` (the page, the top bar, the tab bar), `--color-surface` `light-dark(#fffefd, #23211e)` (the islands: the header card, the table box, the fact cards) and `--color-hairline` `light-dark(#e0deda, #373531)`.

The owner added the reason: the contrast between the page and the table is too low. In OKLCH lightness, today's ground and surface are only about 3 points apart in light mode, so the table box barely lifts off the page.

## Decisions

All settled. None of them is open.

- **The same neutral grays in all five apps**, slightly cool, like brief-board's, Satchel's and Gazette's grounds:

  | Role | Light | Dark |
  |---|---|---|
  | the page (ground, paper, page) | `#eceef1` | `#111316` |
  | a surface (cards, the table box, menus) | `#ffffff` | `#1d2024` |
  | a sunk fill (inputs, wells) | `#e2e5e9` | `#0b0c0e` |
  | the hairline | `#d5d9df` | `#34383e` |

  Map each of the app's tokens onto the role it plays; a token between two roles takes the nearer one, by OKLCH
  lightness.
- **The page and a surface stay clearly apart**: at least 5 points of OKLCH lightness in both modes (the table above gives 5.2 and 5.6),
  computed in the outcome. Every surface keeps its hairline edge.
- **Only the neutrals change.** Text, accent, state colours and the type stay. Every text and control pairing still
  meets its WCAG contrast after the change (4.5:1 body text, 3:1 large text and control edges): check each.
- **Overrides an approved palette:** the owner's ask wins over the warm ground of the approved design. Update the app's
  design record (`DESIGN.md` and the wiki page that lists the palette) to the new values, with the date and the reason.

## Files you OWN

- `web/src/styles/index.css` (the neutral tokens only), any test that pins their values
- the app's design record and `corpus/` pages for this brief: the outcome, `log.md`

## Files you must NOT touch

- Components, layout, type, the accent and state colours.

## Steps

1. Before shots: the library table, a book's page, at 1280x800 light and 390x844 dark.
2. Change the tokens; fix any test that pinned them.
3. After shots, the same screens and sizes; the lightness gaps and the contrast pairs in the outcome.

## Acceptance

- [ ] No neutral token in `web/src/styles/index.css` keeps a warm hue (OKLCH hue between 30 and 110 with chroma over 0.005).
- [ ] The page to surface gap meets the numbers above, and every text pairing meets WCAG, as the outcome lists.
- [ ] Before and after shots are in the brief's verify folder.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the before and after shots.
- `node cli.ts shelfmark deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-11-29 (owner): gray tones instead of beige for the app backgrounds. The exact grays, the gap rule and the
  five apps are the controller's calls, matching the estate's gray apps.
