---
name: Shelfmark
description: A catalog of the owner's physical books. A familiar table app, light, where the cover leads and the chrome recedes.
colors:
  ground: "#ECEEF1"
  surface: "#FFFFFF"
  control: "#E4E7EA"
  field: "#E7EAED"
  hairline: "#D5D9DF"
  divider: "#D5D9DF"
  ink: "#1D1C18"
  ink-2: "#44423E"
  muted: "#63605B"
  accent: "#0A6B84"
  accent-press: "#005368"
  accent-tint: "#D8EEF6"
  accent-tint-soft: "#EDF5F8"
  control-raised: "#FFFFFF"
  row-hover: "#F0F3F6"
  outline: "#797B7F"
  on-accent-tint: "#004B5F"
  cover-edge: "#1D1C18"
  cover-1-bg: "#7B2D35"
  cover-1-ink: "#F7EEE6"
  cover-2-bg: "#D4A23A"
  cover-2-ink: "#2A1F10"
  cover-3-bg: "#33503E"
  cover-3-ink: "#EEF0E2"
  cover-4-bg: "#2C3E57"
  cover-4-ink: "#EAEFF5"
  cover-5-bg: "#5C3F78"
  cover-5-ink: "#F2ECF7"
  cover-6-bg: "#DCCDB0"
  cover-6-ink: "#3A2E22"
  cover-7-bg: "#B9C3A5"
  cover-7-ink: "#26301F"
  cover-8-bg: "#2E2E30"
  cover-8-ink: "#E8C66C"
typography:
  title:
    fontFamily: "\"Literata Variable\", Literata, Georgia, serif"
    fontSize: "32px"
    fontWeight: 600
    letterSpacing: "0"
  title-phone:
    fontFamily: "\"Literata Variable\", Literata, Georgia, serif"
    fontSize: "28px"
    fontWeight: 600
    letterSpacing: "0"
  wordmark:
    fontFamily: "\"Literata Variable\", Literata, Georgia, serif"
    fontSize: "20px"
    fontWeight: 600
    letterSpacing: "0"
  row-title:
    fontFamily: "\"Literata Variable\", Literata, Georgia, serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
  action-large:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 600
  input-phone:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 400
  body:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body-phone:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.25
  small:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.25
  label:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "12px"
    fontWeight: 600
  tab:
    fontFamily: "\"Public Sans Variable\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.25
rounded:
  cover: "3px"
  segment: "6px"
  menu-item: "7px"
  control: "8px"
  field: "10px"
  track: "10px"
  menu: "12px"
  container: "16px"
  sheet: "20px"
  pill: "999px"
spacing:
  gutter-phone: "16px"
  gutter-desktop: "40px"
  page-width: "1180px"
  touch: "44px"
  control-height: "36px"
  control-height-large: "48px"
  segment-height: "32px"
  segment-height-small: "30px"
  topbar-height: "64px"
  tabbar-height: "76px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.meta}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "{spacing.control-height}"
  button-primary-hover:
    backgroundColor: "{colors.accent-press}"
    textColor: "{colors.surface}"
  button-primary-pill:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "{spacing.control-height}"
  button-large:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.action-large}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "{spacing.control-height-large}"
  button-secondary:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "{spacing.control-height}"
  button-secondary-open:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent-press}"
  button-quiet:
    textColor: "{colors.accent}"
    typography: "{typography.body}"
    padding: "0 4px"
  button-quiet-hover:
    textColor: "{colors.accent-press}"
  segmented-track:
    backgroundColor: "{colors.control}"
    rounded: "{rounded.track}"
    padding: "3px"
  segmented-item:
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "{spacing.segment-height}"
  segmented-item-selected:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  segmented-small-track:
    backgroundColor: "{colors.control}"
    rounded: "{rounded.control}"
    padding: "2px"
  segmented-small-item:
    typography: "{typography.small}"
    rounded: "{rounded.segment}"
    padding: "0 12px"
    height: "{spacing.segment-height-small}"
  search-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.field}"
    padding: "0 10px"
    height: "{spacing.control-height}"
  text-input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.input-phone}"
    rounded: "{rounded.field}"
    padding: "0 12px"
    height: "42px"
  menu:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.menu}"
    padding: "6px"
  menu-item:
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.menu-item}"
    padding: "0 10px"
    height: "36px"
  menu-item-hover:
    backgroundColor: "{colors.accent-tint-soft}"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "16px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.container}"
    padding: "20px"
  cover:
    rounded: "{rounded.cover}"
  filter-chip:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent-press}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    height: "{spacing.segment-height-small}"
  choice-chip:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  choice-chip-selected:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent-press}"
  tab-item:
    textColor: "{colors.muted}"
    typography: "{typography.tab}"
  tab-item-current:
    textColor: "{colors.accent}"
---

# Design System: Shelfmark

## Overview

**Creative North Star: "The Lit Shelf"**

Shelfmark is the familiar table app played straight, in its Covers variant: the book's cover leads and everything around it recedes. A quiet off-white ground, flat grey controls, white containers with no shadow, one teal for everything that can be pressed, and the system font. The only object in the app that sits up off the page is a book's cover. Navigation is conventional on purpose (the owner rejected a metaphor-driven UI elsewhere as hard to navigate): exactly three places, Library, Add a book and Wishlist, a top bar on the desktop and a three-tab bar on a phone, account items in a menu rather than a Settings page.

The density is that of a working tool. The desktop Library is a table of 94 px rows inside one white rounded container; the phone defaults to a three-column grid of covers. Because free databases miss most Romanian covers, many books wear the no-cover placeholder, a typographic cover on one of eight tints picked from the title, so a library with few real covers still reads as a shelf rather than a wall of grey boxes.

The theme is light on a first visit. A Light / Dark / System choice in the account menu (Theme) is kept on the device, in `localStorage`; `data-theme` on `<html>` holds it and sets `color-scheme`, and every colour is `light-dark(light, dark)` in `web/src/styles/index.css`. The dark set is the same roles on a dark ground (below). The camera view is dark in both themes because it is a camera, not because of the theme.

The app icon carries the same world: books on a shelf in the accent on the ground, spines of different widths and heights, the last one leaning 15° on its neighbour, a ground-coloured label band low on three spines. No text, no gradients, the mark inside the maskable safe zone so one image serves both purposes.

**Key Characteristics:**
- Light on a first visit, with a dark set; in light the ground is a neutral off-white and containers are white.
- One interactive colour, the teal accent; everything else is ink, greys, and white.
- The cover is the only thing with a shadow, besides what floats (menus, sheets, dialogs).
- Flat fills, no borders on controls, hairlines only on the bars and dividers in the table.
- The system font at a small set of sizes; tabular figures for years, counts and ISBNs.
- Three places only (Wishlist added 2026-11-10); account items live in a menu.

## Colors

A neutral, slightly cool grey ladder on a light grey ground (since 2026-11-29, brief 21: the owner asked for gray instead of beige and found the page-to-table contrast too low; the page and a surface are now 5.2 OKLCH points apart in light, 5.6 in dark) with a single deep teal as the only colour that means "you can press this"; the eight placeholder tints are the one place colour appears for its own sake, and only on a book's face.

### Primary
- **Shelf Teal** (accent): the one interactive colour. Primary buttons and the "Add a book" pill, links, quiet text buttons, the current tab, the focus ring, the caret, and the status "Reading" (semibold), which is the one status that is coloured.
- **Pressed Teal** (accent-press): hover and pressed states of the accent; link hover; the text on any tinted selected state.
- **Teal Wash** (accent-tint): a menu button while its menu is open, a selected choice chip, an active filter chip, the open account disc, text selection.
- **Faint Teal Wash** (accent-tint-soft): the hovered or focused row inside a menu; a selected table row.

### Tertiary: the no-cover tints
Eight background/ink pairs used only on the typographic placeholder cover: oxblood (cover-1), ochre (cover-2), forest (cover-3), slate (cover-4), plum (cover-5), sand (cover-6), sage (cover-7), charcoal with gold letters (cover-8). Each ink passes 4.5:1 on its tint (a unit test reads the token lines). The tint is chosen by an FNV-1a hash of the title, normalized (diacritics stripped, lower case, spaces collapsed), so a book keeps its colour on every device and "Inocenţii" and "Inocenții" get the same one. These tints never appear on chrome.

### Neutral
- **Ground** (ground): the page background, the desktop top bar, and the icon's background.
- **Paper White** (surface): the table container, book-page cards, Add a book's result card, menus, sheets, dialogs; also the selected half of a segmented control and the text on the accent.
- **Control Grey** (control): segmented tracks, secondary buttons, unselected choice chips, the account disc; the colour a cover shows while its image loads.
- **Field Grey** (field): the search field, text inputs, a block error's panel. The ISBN field on Add a book is the exception (2026-12-02): it sits on the ground, so it takes the surface fill (white / `#1d2024`, 5 points of OKLCH lightness off the ground) with its `outline` edge. The table head's column separators are always drawn in the divider tone, accent on hover, focus and drag.
- **Hairline** (hairline): the top bar's bottom border, the tab bar's top border, the offline notice's border.
- **Divider** (divider): row dividers in the table and the table head's bottom border; separators in menus.
- **Ink** (ink): primary text, book titles, the shelf column; also the camera's dark ground.
- **Ink Two** (ink-2): secondary text and table cells, unselected segment labels, a subtitle, the outline of an invalid field.
- **Muted** (muted): captions and counts, authors under a title, the Added column, statuses Unread and Abandoned, tab labels at rest, placeholders, hints.

### Derived colours (mixes of named tokens, never a new hue)
Defined in `web/src/styles/index.css` as aliases or `color-mix` of the table above; they are not separate colours and are not given hex values:
- **on-accent**: `var(--surface)`, text on the accent.
- **bar**: `color-mix(in srgb, var(--surface) 40%, var(--ground))`, the phone tab bar's ground, a shade lighter than the page.
- **control-hover**: `color-mix(in srgb, var(--control) 92%, var(--ink))`.
- **control-press**: `color-mix(in srgb, var(--control) 84%, var(--ink))`.
- **segment-hover**: `color-mix(in srgb, var(--surface) 45%, var(--control))`, the unselected half of a segmented track under the pointer.
- **field-placeholder**: `var(--muted)`.
- **focus-ring**: `var(--accent)`.
- **selection**: `var(--accent-tint)`.
- **scrollbar-thumb**: `color-mix(in srgb, var(--muted) 40%, var(--ground))`.

Feature stylesheets add a few local mixes of the same kind: the table's row hover `color-mix(in srgb, var(--surface) 55%, var(--ground))`, the dialog backdrop (`scrim`, ink at 32% in light, black at 60% in dark), the camera vignette's edge `color-mix(in srgb, var(--camera) 50%, transparent)`, and the placeholder's hinge line `currentColor` at 24%.

### Dark set (2026-11-12)

Derived from the same roles, checked by `web/src/styles/tokens.test.ts` (4.5:1 for text and icons, 3:1 for UI parts, in both sets). The camera view's `camera` and `camera-ink` are the same in both themes. A first pass; the redesign refines it.

| Token | Dark |
|---|---|
| ground / surface | `#111316` / `#1d2024` (2026-11-29) |
| control / field | `#2c2e31` / `#16171a` (2026-11-29) |
| hairline / divider | `#34383e` / `#34383e` (2026-11-29) |
| ink / ink-2 / muted | `#ececee` / `#c4c4ca` / `#9a9aa2` |
| accent / accent-press | `#5bb8d4` / `#8ad0e6` |
| accent-tint / accent-tint-soft | `#1f3a44` / `#172a31` |
| cover tints 1 to 8 (ground / ink) | `#9a3a44` `#fbf1ea`, `#8a6620` `#fff4dc`, `#3f6450` `#f1f4e6`, `#3a5273` `#eef3f9`, `#75509a` `#f6f0fa`, `#5a4f3c` `#f0e6d2`, `#4a5a3e` `#e9eedf`, `#3a3a3d` `#efd27a` |

### Named Rules
**The Token-Only Rule.** Every colour comes from the `@theme` block in `web/src/styles/index.css`. No component or script outside it writes a colour literal; a new need is met by a mix or alias of existing tokens, never a new hue.

**The One Interactive Colour Rule.** The accent is the only colour that means "press this". Nothing decorative is teal, and nothing pressable is any other hue. The status "Reading" is the single non-control use, and it is semibold so it reads as state, not as a link.

**The No Danger Hue Rule.** There is no red. An error is ink, semibold, with its mark; a block error sits on the field grey; an invalid field gets a 1.5 px ink-2 outline. Destructive actions are separated by placement, not colour.

## Typography

**Display Font:** Literata (self-hosted variable font, 600): page titles, section heads, a book's title in a row and the wordmark (`font-book`).
**Body Font:** Public Sans (self-hosted variable font, `font-sans`, with the system stack behind it): the controls and everything else.

_History, kept (2026-11-13):_ "**Display Font:** none distinct; the page title is the system font at 700" and "**Body Font:** the system stack". Both stood from the first build until the Covers, typeset redesign.

**Character:** the platform's own voice, used at a handful of sizes so the app feels native on the owner's phone and laptop. Weight, not size or face, does the hierarchy work: 700 for the page title, 600 for book titles, labels and anything selected, 400 for the rest.

### Hierarchy
- **Title** (700, 34 px, -0.02em; 32 px on a phone; line height 1.15 in the page header): the page title ("Library", "Add a book", a book's title on its page) and, at the same size, the wordmark on the login page.
- **Wordmark** (600, 17 px, -0.01em): "Shelfmark" in the desktop top bar.
- **Row title** (600, 16 px, 1.25): a book's title in a table row (two lines at most) and a card's heading on the book page.
- **Action large** (600, 16 px): a sheet's 48 px primary action.
- **Input on a phone** (16 px): every field on a phone, because iOS zooms into anything smaller.
- **Body** (400, 15 px, 1.45 on the desktop, 1.4 on a phone): running text, the caption under a title, quiet text buttons.
- **Meta** (400, 14 px, 1.25): table cells, authors, desktop controls, menu items.
- **Small** (13 px): small segmented controls, filter chips, grid titles on a phone, hints and inline errors.
- **Label** (600, 12 px): column heads and menu section labels. Sentence case, no tracking.
- **Tab** (11 px): tab bar labels, 600 when current.

Add a book keeps three feature-local sizes in `add/add.css`: a result's title 20 px / 700 / line height 1.2, the heading of a result without a book 17 px / 600, and Type ISBN's one large field 22 px / 600 with 0.04em tracking (0.02em at 16 px).

### Named Rules
**The Tabular Figures Rule.** Years, counts, ISBNs, dates and number columns use `font-variant-numeric: tabular-nums` so they line up; number columns are right-aligned.

**The Steady Width Rule.** A label that turns semibold when selected (segments, chips, menu buttons) reserves its semibold width with a hidden copy of itself, so a choice never shifts its neighbours.

## Layout

The shell picks the layout in script: from 768 px it is the desktop (`.shell--desktop`), below it the phone (`.shell--phone`); stylesheets outside the shell use the matching media query at 767.98 px.

**Desktop.** A sticky top bar 63 px tall on the ground with a hairline under it, in three columns: the wordmark left, the three places as a segmented control centred, the search field (up to 240 px) and the account disc right. Under it, one centred column up to 1180 px wide with 40 px gutters, 36 px above and 48 px below, its parts 18 px apart; the Library alone runs the window's full width less the gutters, so a wide screen gives the table its columns instead of empty sides. A page header is the title with its caption on the left and the toolbar on the right, bottom-aligned.

**Phone.** No top bar. A large title with the account disc beside it, then search, then the toolbar, with 16 px gutters; a sticky two-tab bar at the bottom (76 px, its bottom 10 px growing into the home-indicator area) on the lighter `bar` ground with a hairline above. Every target is at least 44 px, often by an invisible extension around a smaller-looking control.

**Library.**
- Header card: the title, the caption and the toolbar sit on a white card like the table's container (`surface`, 16 px radius, no shadow), 22 px above and below and 24 px at the sides, so the title lines up with the table's first cell. On a phone the card holds the title and account disc, the search field and the toolbar row; it runs edge to edge under the top of the screen with its lower corners rounded and the header's usual padding, 10 px above the tabs. The tabs stay on the ground under it.
- Desktop toolbar: the small Table / Covers switch, a 1 px hairline rule 22 px tall with 16 px either side, then the list tools at the end: Views (the saved views' menu, showing the view's name while the page is on one, with a down chevron), Filter ("Filter and sort" in Covers) and Columns (in the table). The tools are quiet tool buttons (below). There is no Add a book here (the top bar's place does it) and no Export (it is in the account menu).
- Phone toolbar: one row. The small segmented Covers / Table switch, then "Filter and sort" at the row's end as a quiet tool button with a sliders icon. There is no Columns button on a phone: "Columns" is a row inside the "Filter and sort" sheet that steps the sheet to the column picker, with a back step to "Filter and sort". Views has no room in this row: it gets a row of its own under the card, a quiet tool button on the hairline, its menu lined up with the right edge.
- Bulk bar: while books are selected it takes the toolbar's place. Desktop: "3 selected" in ink semibold, then Move to shelf…, Set your status (a menu), Add tags…, Remove tags… and Delete… as secondary buttons, and a quiet Clear. Phone: the count, then Actions (a menu) and Clear as accent text; Views stays at the end of the tabs. Clear puts the toolbar back as it was. A line in ink-2 under the tabs says what the last change did. Its dialogs use the Views dialogs' frame; Delete asks first, naming the count, with no danger colour, and after "Select all" says the books run past the page on show.
- Select all: when every book on the page is ticked and the list runs past it, a band above the list, in the selected row's teal wash (`accent-tint-soft`, 8 px radius, 14 px meta text in ink-2, centred), says "All 10 books on this page are selected." and offers "Select all 665 books" as semibold accent text; once chosen, "All 665 books are selected." and "Clear selection". The same button carries each step. In Covers, which has no header box, it also offers "Select all 10 on this page" while some covers are ticked. On a phone the text is 15 px and the action a 44 px target.
- Active filters show as removable chips under the toolbar, with a quiet "clear" at the end.
- Table: default columns Book, Publisher (150 px), Year (80 px, the label and its sort arrow whole), Shelf (150 px), Your status (112 px, "Abandoned" whole), Readers (180 px: everyone else's status, "Reading: Mihai · Read: Ana", wrapping, never cut, scrolling inside the cell past the row's height; a plain header, no sort, no filter), Added; columns resize and the choice is remembered. Before Book, a 48 px track of select boxes (44 px on a phone; 16 px boxes, 18 px on a phone, in the accent), the header's box ticking the books on the page on show (every page is the Select all band's). A selected row takes the faint teal wash. Rows are 94 px with the 46 px cover; the head sticks under the top bar on the desktop and to the top on a phone. First and last cells pad 24 px (16 px on a phone). Shift+click (or Shift+Space) on a box ticks the range from the last box clicked. On the desktop an owned book's Shelf cell shows the shelf name; on hover or focus a chevron follows it, and the cell opens a float panel (menu look, 288 px wide) titled "Move 8 selected books to…" (or the book's title when its row is unticked), a text field, the shelves with their counts, and "Move to “name”" for a new one.
- Covers: three columns on a phone, more on the desktop, title (two lines) over author. A long press selects a cover; while books are selected, each cover carries a 24 px mark in its top corner, an open ink-2 ring on a near-white disc or the accent disc with a white check, and a ticked cover is ringed in the accent.
- Pages: the table and the covers show one page of the list, 10 books by default (10, 25, 50 or 100, remembered per layout). The pager sits under the list. It is gone when everything fits on one page, unless a larger size put more than 10 books there; then only the range and "Per page" stay, so the size can go back down. Desktop: the column's width, 18 px under the list; on the left the range in muted tabular figures ("51 to 100 of 1,234"); on the right Previous, the page numbers with gaps ("1 … 4 5 6 … 25", always seven once there are more than seven pages), Next, and the "10 per page" menu as a secondary button. Previous and Next are secondary buttons, faded at the ends; the numbers are 34 px ink-2 text buttons that take the control fill on hover, and the current page wears the teal wash with accent-press semibold text. Phone: at the end of the list, above the tab bar, Previous and Next as 44 px secondary buttons either side of "Page 3 of 25" in ink-2, and "10 per page" as a secondary button under them (on the desktop it is the pager's last control; a disabled Previous is muted text with no fill); nothing goes in the toolbar. The caption under the title keeps the total. Turning the page brings the list's top just under the top bar (the top of the window on a phone), and focus stays on the control pressed.

**Add a book.** On the desktop the Scan / Type ISBN / By hand switch heads the content column directly under the title; under it, Scan is a rounded camera stage (420 to 660 px tall) and Type ISBN and By hand are one column up to 600 px. On a phone the camera fills the screen down to the tab bar and the switch and session counter float over it.

**Book page.** On the desktop a 260 px sticky cover column and a main column up to 720 px, 40 px apart. The header's actions (Edit, Look up again) end at the cards' edge, not the page's: the header row is capped at the two columns' combined width. On a phone the cover is centred (up to 168 px) above the cards. Under the shelf and "Your status", one line per other reader in 14 px ink-2: the name semibold in ink, their status (Reading in the accent, as in the table), their rating as five 14 px stars, the day in muted ("Ana · Read · ★★★★☆ · 12 Oct"); a long name wraps. Nothing when nobody else has a status or a rating.

**Wishlist** (2026-11-23). The header card (title, "3 wished for", the teal *Add a book*), then *Wished for* as covers on the ground, then the Recommendations card: white, 16 px corners, 20 px padding (16 on a phone). Section heads ("Wished for", "Recommendations") are Literata 600 at the heading size. Under the card's head, a segmented tab per source, *Similar books* and *From your AI*, each with its count in muted tabular figures (on a phone the two share the row). A tab holds its one-line explanation in ink-2 (at most a prose measure), its action as a grey button with its status line beside it (under it on a phone), the language segments when its books are in more than one language, then its list: two columns from 1024 px, one below, each book a row on a divider: the 64 px cover spanning the row, the title in Literata, authors · year · language in muted, then what it is close to, then a grey *Add to wishlist* with a plus, *Not interested* as a quiet button in plain ink, and "Open Library" with an outward arrow at the row's end (the arrow alone on a phone, where the actions take the row's whole width under the cover). A Similar book shows the library book it is closest to as a strip (2026-12-02, the first of three drawn options; `verify/2026-12-02-close-to/` in the corpus): a control-grey island with 8 px corners and 3 px padding, that book's 28 px cover (the 160 px variant, or its placeholder), "Close to" in muted and the title in semibold ink, clamped at two lines, and under it the rating as five 14 px stars, filled in teal up to the rating and outlined in muted after it, never a figure. An unrated book says "on your wishlist" or "in your library" in muted instead of stars. The title is a link to that book stretched over the whole strip, so a tap on the cover or the stars opens it too and the focus ring circles the strip; a screen reader hears the stored sentence as the link's name. A row stored before 2026-12-02, and every From your AI row, keeps its sentence in ink-2. The page keeps one teal button. *Ask your AI* opens the dialog with three numbered steps (a 24 px control-grey disc with the step's figure), focus on the first step's button.

**Offline notice.** A small pill that never takes a tap. On a phone it has a row of its own above the page, 8 px under the top of the window inside the safe area, so the page moves down and nothing is under it. On a wide screen it is fixed 8 px under the top bar, or under the top of the window where there is none (the login page). In the same place and look, "You’re not signed in." with the quiet button "Sign in" stands on every page of the library this device keeps, for somebody who is signed out (2026-12-25). Only its button takes a tap, 44 px high on a phone, and without a network the offline pill shows instead.

## Elevation & Depth

A hybrid, deliberately lopsided: surfaces are separated by tone (white containers on the off-white ground, grey controls inside them), and only two shadows exist. The cover casts one, because it is the object; things that float over the page cast the other, because they are above it. Cards, the table, Add a book's in-page result, chips and buttons are flat.

### Shadow Vocabulary
- **Cover** (`box-shadow: 0 6px 14px rgba(27, 27, 29, 0.22), 0 1px 2px rgba(27, 27, 29, 0.2)`): every book cover, real or placeholder, at every size.
- **Float** (`box-shadow: 0 16px 40px rgba(27, 27, 29, 0.18)`): menus, the scan sheet and the phone's panel sheets, the desktop Filter/Columns panels, the password dialog, the update prompt, the account notice, and the skip link while focused.

### Named Rules
**The Lit Object Rule.** The cover is the only thing with a shadow besides floating menus and sheets, in light. In dark, covers get a 1 px `cover-edge` and floating parts a hairline instead of a shadow. A card, a button, a chip or a container never gets one; if something needs to separate from the ground, make it white.

## Shapes

Gently rounded throughout, with the radius growing with the size of the thing: a cover's corners are barely softened (3 px) so it still reads as a printed object; segments 6 px; menu rows 7 px; buttons and small tracks 8 px; fields and segmented tracks 10 px; menus 12 px; the table container, book-page cards and the desktop camera stage 16 px; the floating sheet and the desktop dialog 20 px. Chips, the "Add a book" pill, a sheet's large action, the account disc and the offline notice are full pills. Fields and checkboxes have a 3:1 `outline` edge (1 px; an error is ink, semibold, a mark and a heavier edge of the same width); other controls have no borders, their edges come from fill against ground. _History, kept: "Controls have no borders" (until 2026-11-13)._ Covers are always 2:3.

## Components

### Buttons
Flat fills, no borders, no shadow.
- **Shape:** 8 px corners, 34 px tall on the desktop (44 px on a phone); the "Add a book" pill and a sheet's large action are full pills.
- **Primary:** accent fill, white semibold text, 16 px side padding; hover and press go to accent-press.
- **Secondary:** control fill, ink text; hover and press darken by a mix toward ink. While its menu is open (the account disc) it turns teal wash with accent-press semibold text.
- **Tool:** the Library's list tools (Views, Filter, Columns, "Filter and sort"): a 16 px line icon and the label in ink-2 on nothing, 10 px side padding (8 on a phone), 6 px between icon and label; hover takes the control fill and ink; while its menu or panel is open, the teal wash with accent-press semibold text.
- **Quiet:** accent text on nothing, 15 px, 4 px side padding; hover accent-press. A leaving action ("Not this book", "Discard this scan") is a quiet button in plain ink, apart from the primary.
- **Large:** 48 px, 24 px side padding, 16 px semibold: a sheet's primary action ("Save and scan the next one") and the camera's *Scan the barcode*.
- **Disabled:** 45% opacity, no pointer.
- **Focus:** the one ring, 2 px accent, 2 px offset, keyboard only.

### Segmented control
The workhorse switch: the three places in the top bar, Table / Covers, Add a book's three modes, sort direction. A control-grey track (10 px corners, 3 px inset) holding 32 px segments; the selected segment is a white 8 px tile with ink semibold text, the rest ink-2 at 14 px, hovering to the segment-hover mix. The small variant (8 px track, 2 px inset, 30 px segments with 6 px corners, 13 px) sits in toolbars. Over the camera the track sits on the ground, nearly opaque.

### Chips
- **Filter chip:** teal wash, accent-press text, 30 px pill, 13 px semibold label with a separate remove "x"; tapping the label reopens that filter.
- **Choice chip** (shelf and status in Add a book): control-grey 36 px pill, 14 px; hover control-hover; selected turns teal wash with accent-press semibold text. Each is a real radio under the chip. "New shelf" is the same chip drawn with a 1 px dashed muted outline on no fill.

### Cards / Containers
- **Corner Style:** 16 px.
- **Background:** white on the ground.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** none; inside, rows are separated by 1 px divider lines.
- **Internal Padding:** 20 px on the desktop, 16 px on a phone.

### Inputs / Fields
- **Style:** field-grey fill with a 3:1 `outline` edge, 8 px corners (was: field-grey fill, no border, 10 px corners, until 2026-11-13); search 34 px on the desktop (40 px in the phone header) with a muted icon and a muted round clear button; form inputs 42 px; the ISBN field 48 px.
- **Focus:** a 2 px accent outline on the field's edge (offset 0); the search box carries the ring for its input.
- **Error:** a 1.5 px ink-2 outline on the field and an ink semibold message with its mark under it. No red.
- **On a phone:** 16 px text so iOS does not zoom.

### Navigation
- **Desktop:** the top bar; the three places as a centred segmented control with 18 px segment padding, the current place a white tile.
- **Phone:** the tab bar, two items (Library, Add a book), each an icon over an 11 px label; muted at rest, ink-2 on hover, accent and semibold when current; the icon scales to 0.92 while pressed.
- **Account:** a round control-grey disc (34 px on the desktop, 32 px in a 44 px target on a phone) that opens a menu: change username (the signed-in name as its detail, cut with an ellipsis past 20em), change password, Sign in with Ward (linked or not), import a CSV, stats, download a backup, then an "Export library" section (Excel workbook or CSV: every book, owned and wishlist, whatever the Library shows), sign out.
- **Icons:** one hand-drawn line set on a 24-unit grid, 1.9 stroke, round caps and joins, `currentColor`, decorative (the control names itself).

### Menus and sheets
- **Menu:** white, 12 px corners, 6 px padding, float shadow, at least 224 px wide; 12 px semibold muted section labels, 36 px rows (44 px on a phone) with 7 px corners that wash faint teal on hover; secondary detail in muted 13 px on the right. It enters with a 4 px drop over 180 ms.
- **Sheet:** white, 20 px corners, 16 px padding, 12 px from the edges, at most 440 px wide, float shadow. It rises from below its edge over 240 ms; it never fades in from nothing. Used for the scan result over the camera, the phone's Filter and sort / Columns panels, and the phone's password dialog.

### The cover (signature)
Every book is shown by its cover at 2:3 with 3 px corners and the cover shadow, at 46 px in a table row, in the grid, 168 to 260 px on the book page. Without an image (or when it fails to load) it becomes the **typographic placeholder**: the title in 700 over a short rule and the author in uppercase 600 with 0.06em tracking, on the book's tint, sized off the cover's own width (container query units) so it reads the same at every size; a hairline 7% in from the left edge suggests a hardback's hinge. The title shrinks only as far as needed to keep its longest word whole. At 72 px wide or less (a table row) the author is dropped and the title takes up to four lines. In the grid, a cover lifts 3 px on hover.

### The camera stage
The camera fills its stage on an ink ground with a soft radial vignette so the white sheet and controls hold their edge over a bright picture. A 240 x 132 viewfinder with a 3 px white rim; a read flashes the frame teal wash, the cue that works with the sound off. The camera's own controls sit top right in a column, each a 44 px disc on the ground and each only when the camera has it: the torch toggle, then the zoom chip, which shows the zoom in use ("2×", the start, or "1×") and switches on a tap, as a phone's camera app does. The camera reads only on a press: while no result is open, a large accent pill, *Scan the barcode*, sits where the sheet will (12 px from the edges, at most 440 px wide). While it reads, which lasts until a code is read, it says *Stop reading* and a tap stops it. After a minute with nothing read, "Nothing read for a minute" shows above it as a pill on the ground. `?camera` at the end of the address adds the camera readout, the owner's diagnostic: four lines of 11 px ink-2 type on a ground pill, top left under the mode switch, taking no touches and sitting under the sheet. The result floats over the camera in the sheet: the cover, the draft's details, then the action. The scanner never navigates while the camera runs: the three outcomes (found, not found, already owned) are states of one screen.

### Motion
State changes only, short, one curve: `cubic-bezier(0.22, 1, 0.36, 1)` at 120 ms for colour changes, 180 ms for menus and the in-page result's 8 px rise, 240 ms for sheets. Under `prefers-reduced-motion: reduce` every animation and transition collapses to 1 ms.

## Do's and Don'ts

### Do:
- **Do** take every colour from the `@theme` tokens in `index.css` (`bg-ground`, `text-ink-2`); meet a new need with a `color-mix` of existing tokens, never a new hue.
- **Do** keep the accent as the only interactive colour: primary actions, links, quiet text buttons, the current tab, the focus ring.
- **Do** give every book a cover: the stored image, or the typographic placeholder on its title's tint.
- **Do** keep the cover's shadow (`0 6px 14px rgba(27, 27, 29, 0.22), 0 1px 2px rgba(27, 27, 29, 0.2)`) on the cover and the float shadow (`0 16px 40px rgba(27, 27, 29, 0.18)`) on menus, sheets and dialogs, and nothing else.
- **Do** separate surfaces by tone: white containers (16 px corners) on the ground, grey controls inside them.
- **Do** keep exactly three places, Library, Add a book and Wishlist; the book page and login are routes inside them, and account items live in the account menu.
- **Do** write English copy in the glossary's words: book, collection, shelf (written "Room · shelf"), status, lookup, draft.
- **Do** keep the scanner one screen with internal states; nothing navigates while the camera runs.
- **Do** give every phone target 44 px and every phone field 16 px text.
- **Do** use tabular figures for years, counts, ISBNs and dates.

### Don't:
- **Don't** write a colour in a component or an arbitrary value (`bg-[#fff]`), and don't put `/NN` on a colour that is itself a mix. A dark colour is the dark half of a token's `light-dark()`.
- **Don't** put a shadow on a card, the table, a button, a chip or the in-page result.
- **Don't** introduce a second interactive hue, or a red for errors or deletion.
- **Don't** use the eight cover tints anywhere but the placeholder cover.
- **Don't** add a third place or a Settings page.
- **Don't** use decorative gradients; the camera's vignette is the one gradient, and it is functional.
- **Don't** write "item", "record", "entry", "location", "result" or "match" for what the glossary calls a book, shelf or draft, or "search" for a lookup.
- **Don't** fade a sheet in from nothing; it rises from its edge.

## Covers, typeset (2026-11-13)

The redesign approved on the estate board keeps Covers, the table-first Library, the three places and the account menu. It changes the type (Literata for what a book says, Public Sans for the controls, sizes 12 14 16 20 32, line heights as `leading-*` tokens), warms the neutrals (ground `#F6F3EF`, a deeper teal `#0A6B84`), gives dark its own palette (a warm grey ground, lighter surfaces as they rise, hairlines, a light teal with dark text on it, cover tints calmed a step and edged), and draws one card radius, 16 px. New tokens: `control-raised`, `row-hover`, `outline`, `on-accent-tint`, `cover-edge`, `font-book`, `text-heading`, five `leading-*`.

- **Library:** a flat `surface` header card and table box, 16 px apart; the caption is body size, 4 px under the title; the toolbar sits bottom-aligned in the card. Phone: the header card runs full bleed with rounded lower corners and Views sits on the ground; rows show the shelf and the status under the author. The desktop pager reads "1 to 10 of 27".
- **A book:** title and author beside a 240 px cover that stays put while the facts scroll; Shelf and Status are set large above two flat cards, About this copy then About the book. Two columns hold down to 768; on a phone the cover leads, centred.
- **Add, Type ISBN:** the label over a 3:1 field; with a draft open the field and Look up share a row, Look up turns grey and the hint goes; the draft is a flat card. One filled primary per screen.
- **The no-cover placeholder:** the book's title and author in Literata; at 72 px and under, the title's first letter.
- **Chips and segments:** the current radio chip is the teal wash (48 px on a phone); the current segment is a raised tile with a hairline.
- **Tabular figures** only where digits stack: the Year column, the pager and the ISBN field. A book's publisher and year are separate facts, the year muted.
- **Still:** the library's loading skeleton no longer pulses.
