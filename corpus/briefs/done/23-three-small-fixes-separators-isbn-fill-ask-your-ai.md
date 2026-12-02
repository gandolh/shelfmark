# Task 23: Column separators always show, the ISBN field has a fill, "Ask Claude" becomes "Ask your AI"

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task the library table's column separators are visible without hovering, the ISBN box on the Add a book
page reads as a field, and the user never sees the word "Claude" on the Wishlist page.

## Context

On 2026-12-02 the owner said: "Always show the separators in table header, not only on hover." "On add a book button,
ISBN input should have a background." "Instead of ask claude say ask your AI."

What the code does today:

- **Separators.** Each header cell in [BookTable.tsx](../../../web/src/library/BookTable.tsx) (`HeaderCell`, from line 491)
  has a `role="separator"` resize handle whose 2 px line is `after:bg-transparent` and only turns `bg-divider` on
  `group-hover/head:`, accent on its own hover, focus and drag. A phone has no hover, so the line is never there.
- **ISBN field.** [IsbnField.tsx](../../../web/src/add/IsbnField.tsx) uses `bg-field border border-outline`. On the Add a
  book page (Type ISBN mode, [AddBookPage.tsx](../../../web/src/add/AddBookPage.tsx) line 404) it sits straight on the
  page ground. After task 21 (Ready for deploy) the ground is `#eceef1` and `--color-field` is `#e7eaed` (about 2
  points of OKLCH lightness apart), so the fill is invisible; in dark `#111316` against `#16171a`. The live app still
  has the beige ground, where the gap is just as small.
- **Name.** "Ask Claude…" button and empty state ([Recommendations.tsx](../../../web/src/wishlist/Recommendations.tsx)
  lines 20, 168, 173, 185), the dialog title, step texts and an aria-label
  ([AskClaudeDialog.tsx](../../../web/src/wishlist/AskClaudeDialog.tsx) lines 75-105), and two parse messages in
  [prompt.ts](../../../web/src/wishlist/prompt.ts) (lines 24 and 29).

Approved rulings met: the 3:1 field edge of 2026-11-13 stays (the ISBN box keeps its outline border). The unslop todo
row about borderless fields does not touch this input.

## Decisions

All settled. None of them is open.

- **Separators:** the 2 px line is always drawn, in `bg-divider` (a hairline tone), 60% of the header height as today
  (`after:top-2.5 after:bottom-2`). Hover, focus and drag keep turning it accent. Reason: the line is the only cue that a
  column can be resized, and a phone never hovers. The header cell's last column has no handle line to the right of
  the table edge, as today.
- **ISBN fill:** the ISBN box becomes `bg-surface` (white / `#1d2024`) with its existing `border-outline`, so it lifts
  off the ground the way the cards do. Reason: the white box with a gray edge is the familiar search-field look and
  needs no new token. The "X" key inside it keeps `bg-surface`; give it `bg-control` so it still reads on the new fill.
  Only this field changes. The other fields (`TextField`, `Field`) sit inside surface cards, where `bg-field` works.
- **Ask your AI:** every user-visible "Claude" on the Wishlist page becomes "your AI" or "the AI": the button *Ask your
  AI…*, the dialog title *Ask your AI*, the tab *From your AI*, the empty state "Nothing from your AI yet. Ask your AI,
  paste its answer, and the books it names show here.", the header text "Hand your AI a copy of your library...", step
  texts ("to attach in your AI", "Send it to your AI with the file", "Paste your AI’s answer"), the aria-label "The
  prompt for your AI" and the two parse messages. Internal names (`AskClaudeDialog`, the `claude` source value, file
  names) stay. Controller's call (owner may overrule): the tab reads *From your AI* so the two labels agree; the owner
  only named the button.
- The glossary term **From Claude** becomes **From your AI** (the tab), and its _Avoid_ line drops "AI pick".

## Files you OWN

- [BookTable.tsx](../../../web/src/library/BookTable.tsx) (the handle's classes only)
- [IsbnField.tsx](../../../web/src/add/IsbnField.tsx) (the input and X key classes only)
- [Recommendations.tsx](../../../web/src/wishlist/Recommendations.tsx), [AskClaudeDialog.tsx](../../../web/src/wishlist/AskClaudeDialog.tsx),
  [prompt.ts](../../../web/src/wishlist/prompt.ts) and the tests that pin those strings
- `DESIGN.md` (one line on the separator and the ISBN fill), `corpus/wiki/glossary.md`, `corpus/wiki/recommendations.md`
  (the user-facing names only), the "Keep" row for `Ask Claude` in `corpus/wiki/ai-tells.md`, the outcome and `log.md`

## Files you must NOT touch

- Column resize logic, other fields, the server, the `claude` source value, the prompt text the user copies.

## Steps

1. Before shots: the library table header (1280x800 light), the Add a book page in Type ISBN mode (390x844 dark), the
   Wishlist's From Claude tab.
2. Make the three changes. Update the tests that pin the old strings.
3. After shots, same screens. Check the ISBN box against the ground: at least 3 points of OKLCH lightness apart in
   light and in dark (compute and write them in the outcome).
4. Grep `web/src` and `corpus/wiki` for "Claude" and list what is left (internal names only).

## Acceptance

- [ ] The separator line is visible with no hover at 1280x800 light and 390x844 dark.
- [ ] The ISBN box fill differs from the ground by 3 or more OKLCH lightness points, both modes, numbers in the outcome.
- [ ] No user-visible string on the Wishlist page contains "Claude".
- [ ] Before and after shots are in `corpus/verify/2026-12-02-small-fixes/`.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the before and after shots.
- `node cli.ts shelfmark deploy` from the vps-deploy checkout (web only; the stack's phases are pre-deploy, deploy, server).

## Owner decisions

- Asked 2026-12-02 (owner): always visible separators; a background on the ISBN input; "Ask your AI" in place of "Ask
  Claude". The fill colour, the line tone and the tab rename are the controller's calls.

## Outcome (2026-12-02)

Built in b6f902d, web only.

- Separators: the 2 px handle line is `bg-divider` at rest (it was transparent until the head was hovered); hover, focus and
  drag still turn it accent. At 1280x800 light the computed line colour is `rgb(213, 217, 223)`.
- ISBN box: `bg-surface` with its `outline` edge; the X key is `bg-control` with `hover:bg-control-hover`. OKLCH
  lightness against the ground: light white 100.0 vs `#eceef1` 94.8 (5.2 points); dark `#1d2024` 24.2 vs `#111316` 18.6
  (5.6 points). Before, in dark, the field `#16171a` sat on the same ground.
- Names: Recommendations, AskClaudeDialog and prompt.ts now say "your AI"; the tab reads From your AI. DESIGN.md,
  glossary (From your AI), design.md and recommendations.md follow. The ai-tells row was already marked superseded.
- Left with "Claude" in `web/src`: component names (`AskClaudeDialog`, `ClaudeHeader`) and one test title in
  `prompt.test.ts`, which describes the prompt text the user copies (unchanged). No test pinned the old UI strings.
- Shots: `corpus/verify/2026-12-02-small-fixes/` (before and after: library light 1280, Add a book Type ISBN dark 390,
  Wishlist From your AI tab 1280). `npm run check` exits 0.
