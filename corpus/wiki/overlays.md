---
summary: How Shelfmark's menus, panels, dialogs, tabs and toggles sit on Base UI since 2026-10-23. What each hand-built widget became, the four behaviours that needed explicit code (the desktop panel's focus trap, items that open something, a click on a mode tab, Esc a control already used), what stayed as it was, how the router holds a page while a form asks before it is left, and the cost.
updated: 2026-12-27
---

# Overlays and widgets

The call is in [decisions.md](decisions.md). `@base-ui/react` is pinned at
1.9.0 in `web/package.json`; the CSS keys off Base UI's attributes, and props
stayed the same except `ModeSwitch`, which lost `panelId` and `modeTabId`
because Base UI's ids replace them. The code wins where this page and it
disagree.

## What each became

Base UI is imported only under a `ui/` folder (the base-ui skill's rule 3):
`web/src/components/ui/` for what is shared, `web/src/library/ui/` for the
Filter and Columns panel, which only the Library uses. `scripts/conventions.json`
lists `**/ui` as the places.

- `Dialog` (`web/src/components/ui/Dialog.tsx`): the one modal frame (a panel in the
  middle on the desktop, the floating sheet on a phone) for the Views dialogs,
  the four bulk dialogs, Change password, Change username and the Wishlist's
  Claude import. It holds the Escape guard, the initial focus (first
  `[data-autofocus]`, else the first field, else the footer's first button),
  focus back to what opened it and a `Title`. A form dialog ignores a press on
  the backdrop (`disablePointerDismissal`); while `pending` (a save or a delete
  running) it ignores Esc too. The decisions are plain functions in
  `dialog-logic.ts`, with unit tests.
- `Menu` (`web/src/components/ui/Menu.tsx`): Base UI `Menu`.
- `Panel` (`web/src/library/ui/Panel.tsx`): a modal `Popover` on the desktop and a
  `Dialog` sheet on a phone; its header's `Title` names it.
- `Tabs` (`web/src/components/ui/Tabs.tsx`): the Add page's mode tabs, with the mouse
  down guard inside `Tab`.
- `ToggleGroup` (`web/src/components/ui/ToggleGroup.tsx`): the rating and the shelf
  chips. They set a value the form saves later, so pressing the chosen one again
  clears it ("Not rated" is a value).
- `RadioGroup` (`web/src/components/ui/RadioGroup.tsx`): `SegmentedControl` (the
  Library's Table / Covers, the sort direction, the filter operators, Import's
  Save into): one Tab stop, the arrows move and choose, one always chosen
  (base-ui rule 16; nothing is saved to the server, so not a `ToggleGroup`). Styled
  on `data-checked`. The account menu's Theme dialog (Light, Dark, System, kept on
  this device) is one too.
- `Toggle`: the camera's torch button.
- `Collapsible`: Change cover.
- `Toast` (`web/src/components/ui/Toast.tsx`): the update prompt, `timeout: 0`, with
  Reload as its action. It never reloads on its own.

The two delete confirms (a saved view, selected books) stay dialogs on the
wrapper, not `AlertDialog`; the inline "Delete? Yes / No" confirms stay inline
(owner, 2026-11-10). Native checkboxes, radios, selects, text inputs and
`<datalist>`s stay native.

## Behaviours that needed code

- **The desktop panel's focus trap.** Base UI traps focus in a modal popover
  only when it has a `Popover.Close` part, so `Panel` tells `PanelHeader`
  through context to render Done as `Popover.Close` on the desktop.
- **Menu items that open something** run from the menu's `finalFocus`, after
  focus is back on the button. Change password records the account button and
  returns focus there through the `Dialog`'s `finalFocus` (its `returnFocus`
  takes the element or a getter).
- **A click on a mode tab.** With `activateOnFocus`, a mouse press switched the
  mode while still focusing the tab, and the press then left focus on the tab.
  The `Tab` wrapper calls `preventDefault` on `mousedown`, so a click switches without focusing
  the tab and focus moves into the form; ← → Home End still switch at once.
- **Esc a control inside already used** doesn't close a panel or the dialog.
- **Android's Back** closes what is open, one thing at a time (brief 55).
  `useCloseRequest` (`web/src/components/ui/close-request.ts`) asks the browser's
  `CloseWatcher` for it, on Android only and with no history entries, because
  the router counts its own. The newest watcher gets the request, so a menu
  inside a panel inside a dialog closes first. `Dialog`, `Menu` and `Panel` call
  it: Back does what Esc does, a dialog that is `pending` stays, and one press
  closes the Filter panel from a page inside it too. Chrome lets a page refuse
  Back only after a press since the last time; the second Back in a row ends the
  watcher, and the hook makes a new one. A browser without `CloseWatcher`
  behaves as before. Base UI's own Back handling is in its drawer, which is not
  used here.
- **A form asks before it drops typed text** (briefs 56, 61 and 65). `LeaveGuard`
  (`web/src/components/LeaveDialog.tsx`) sits beside the edit form and the
  by-hand form. It asks while a value differs from the form's start or a photo
  was chosen: before a link inside the app (the tab bar, the menu and a search
  too), before Sign out, before the browser's Back and Forward, and on Android
  before Back. "Keep editing" (Esc, or Android's Back on the question) leaves
  all as it was, the search field too: a search writes its text inside the move
  that opens the Library. "Leave without saving" makes the move that was asked
  for; a sign-out sends, closes and clears nothing before it. What is pressed
  while the question is open changes nothing about it. Cancel, a reload, a
  closed tab and "Link Ward", which goes to another site, don't ask.
- **While a save is on its way** a link and the browser's Back leave without a
  question, and the save goes on. Android's Back waits for the answer.
- **Android's Back with no page before the form** puts the Library in the form's
  place (brief 60); a tab that came from another site still goes back to it.
- **Text typed in Subjects or Tags** and not yet entered counts too (brief 59):
  `TagsField` tells the form when such text waits, and spaces alone don't. As
  the question opens, the focus leaves the field, and that blur enters the word.

The drawings are in [design/56](../../design/56-back-asks-before-it-drops-typed-text/README.md)
and [design/61](../../design/61-a-link-asks-before-it-drops-a-typed-form/README.md).

## How the router holds a page

`askBeforeLeaving` in `web/src/router.ts` takes the one check that a form sets.
`navigate` and `goBack` ask it before they move. The browser's Back can't be
refused: `popstate` comes after the address has changed. So the router goes back
to the page's own entry with `history.go`, counted with the depth in each entry,
and asks when that entry is shown again. `usePathname` keeps the old path
meanwhile, so the form stays on the page.

- **Every entry has a depth.** The browser makes one by itself, the tab's first
  page, which gets its depth as the app starts (`startRouter`). "Skip to
  content" made another until brief 66: it moves the focus now and adds none. An
  address with a place in it can still be typed, so an entry without a depth
  gets one when it is shown. A wrong count could end in `history.go(0)`, which
  reloads.
- **Two quick Backs differ by browser** (tried in Chromium and Firefox on
  2026-12-25). Chromium drops the page's own step while a press waits; Firefox
  makes both, and a correction after each of them goes to and fro without end.
  So the first correction is made at once and a later one waits for 100 ms
  without a `popstate`.
- **The question closes before the move.** While the next page's code loads,
  React keeps the old page as it is, with the question still on it, so
  `LeaveGuard` closes it with `flushSync` first.
- **The Navigation API** can refuse a move, but Safari and Firefox have that only
  in their newest versions, so it isn't used.

Code that looked for a style class now looks for a data attribute
(`data-chip-remove`, `data-panel-scroll`, `data-panel-back`, `data-topbar`), so
the Tailwind move can delete the classes.

## Not moved

The re-lookup button in `BookPage` sits in the page header, away from
`RelookupDiff`, and only opens (and re-runs); a `Collapsible.Root` would have
to wrap the whole page and its trigger would toggle.

## Cost and differences

The main chunk grew from 156.57 to 212.69 kB gzip. A menu opened by mouse no
longer highlights its first item, and the phone sheet's list sits one pixel
higher.
