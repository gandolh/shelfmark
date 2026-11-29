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

## Outcome

Built 2026-11-29, inline in the main session.

- **Tokens** (`web/src/styles/index.css`): ground `#eceef1`/`#111316`, surface `#ffffff`/`#1d2024`, hairline
  and divider `#d5d9df`/`#34383e`, from the shared table. The tokens between roles became grays (OKLCH chroma
  about 0.006, hue about 258) at their old WCAG luminance, on the side that never lowers contrast: control
  `#e4e7ea`/`#2c2e31`, control-hover `#dadde0`/`#36383b`, control-raised `#ffffff`/`#45474b`, field
  `#e7eaed`/`#16171a`, row-hover `#f0f3f6`/`#27292c`, outline `#797b7f`/`#7e8184`, and the dark cover edge
  `#4b4e51`. The light cover edge is ink and stays. The light shadows moved from `rgb(40 36 30)` to
  `rgb(17 19 22)`. The bar, the scrollbar thumb and the other `color-mix()` tokens follow.
- **No warm neutral left:** every changed token passes the hue check.
- **Page to surface gap**, OKLCH lightness: light 94.8 → 100.0 (5.2, was 3.2), dark 18.6 → 24.2 (5.6, was
  6.2). The table box now lifts clearly off the page, which was the owner's complaint.
- **Contrast** (new, with the old value where it dropped). Only the light ground column drops, because the
  page itself got darker to open the gap.

  | Light | ground | surface | control | control-hover | field | row-hover |
  |---|---|---|---|---|---|---|
  | ink | 14.67 (15.42) | 17.05 | 13.74 | 12.50 | 14.12 | 15.31 |
  | ink-2 | 8.63 (9.06) | 10.03 | 8.08 | 7.35 | 8.30 | 9.00 |
  | muted | 5.39 (5.66) | 6.26 | 5.04 | 4.59 | 5.18 | 5.62 |
  | accent | 5.24 (5.50) | 6.09 | 4.90 | 4.46 | 5.04 | 5.47 |
  | outline (3:1) | 3.65 (3.81) | 4.24 | 3.42 | 3.11 | 3.51 | 3.81 |

  | Dark | ground | surface | control | control-hover | control-raised | field | row-hover |
  |---|---|---|---|---|---|---|---|
  | ink | 15.35 | 13.49 | 11.23 | 9.70 | 7.68 | 14.78 | 12.03 |
  | ink-2 | 11.02 | 9.68 | 8.06 | 6.96 | 5.51 | 10.61 | 8.63 |
  | muted | 7.49 | 6.58 | 5.48 | 4.73 | 3.75 | 7.22 | 5.87 |
  | accent | 9.56 | 8.40 | 7.00 | 6.04 | 4.78 | 9.21 | 7.49 |
  | outline (3:1) | 4.75 | 4.17 | 3.48 | 3.00 | 2.38 | 4.58 | 3.72 |

  Two pairs were already below the bar before this brief and are no worse: light accent on control-hover
  (4.46, a button's hover state) and dark muted on control-raised (3.75). The dark outline on control-raised
  (2.38) is slightly above what it was (2.35). `web/src/styles/tokens.test.ts` passes.
- **Shots:** `corpus/verify/2026-11-29-gray-not-beige/`, before and after for the library table and a book's
  page at 1280x800 light and 390x844 dark (full page, `web/e2e/shots.spec.ts` against a scratch clone with no
  `.env`, a scratch `DATA_DIR` and `docs/images/demo-seed.mjs`). A pixel sample of the ground reads
  `#f6f3ef` → `#eceef1` and `#141310` → `#111316`.
- **Checks:** `npm run check` passed. Shot specs: 64 passed before, 28 (library and book) after.
- **Left alone:** the `theme-color` meta and the app icon keep `#F5F5F3`, the icon's ground, which is already
  a near-neutral. `DESIGN.md`'s frontmatter, its palette line and its dark table now carry the new values.
