# Task 33: The shelf field shows its focus ring

**Depends on:** nothing.

**Builder:** Sonnet: one class and a check in the browser.

**Before you start:** run `brief-board guide`.

## Context

When you pick a shelf for a book, the field where you type its name shows no ring under keyboard focus. The classes ask for one, but `outline-none` beside them keeps it invisible. Taking that one class away brings the ring back.

## Why it happens (compiled and checked 2026-12-12, Tailwind 4.3.5)

`outline-none` sets `--tw-outline-style: none`, and `focus-visible:outline-2` draws with that variable, so the outline is 2 px wide and its style is still `none`. **`outline-hidden` does the same**, so it is not the fix, though an earlier note in this repo said so.

The one place is `web/src/library/ui/ShelfCombobox.tsx:68`.

## Decisions

All settled. None is open.

- **Delete `outline-none`** from that class list. It is a text field, so the ring shows on a click too, as the app's other fields do.
- **Leave every other `outline-none` alone.** The popups are right as they are, and the close-to strip in `wishlist/CloseTo.tsx` already asks for a solid outline.

## Files you OWN

- `web/src/library/ui/ShelfCombobox.tsx`
- `corpus/todos/some-focus-rings-never-show.md`, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- Everything else

## Acceptance

- In the browser, light and dark: open the shelf picker, the field has the ring, `getComputedStyle(el).outlineStyle` is `solid`, and the popup doesn't cut it off.
- `npm run check` passes.

## Owner steps

- Deploy Shelfmark (web only: `node cli.ts shelfmark deploy`).

## Outcome

Done 2026-12-14, commit a26e7fa. Deleted `outline-none` from the shelf field's class list in `web/src/library/ui/ShelfCombobox.tsx`; no other file changed. Checked in headless Chromium against a local server with a scratch data folder, in light and dark: after Tab-and-Enter opens the picker, the field has focus, `:focus-visible` matches and `getComputedStyle(el).outlineStyle` is `solid` (2 px, offset 2 px); a close screenshot shows the whole ring inside the popup. `npm run check` exit 0 (91 test files, 1019 tests). Owner step: deploy Shelfmark once for Briefs 33 to 35 together (`node cli.ts shelfmark all`, from the vps-deploy checkout).
