---
title: Some focus rings never show
created: 2026-12-11
status: promoted
tags: [web, fix]
---

# Some focus rings never show

**Promoted on 2026-12-12 to [brief 33](../briefs/todo/33-the-shelf-field-shows-its-focus-ring.md).** The fix named below was wrong: compiled with Tailwind 4.3, `outline-hidden` sets the same variable to `none`. Deleting `outline-none` is what works.

Tailwind 4's `outline-none` sets `--tw-outline-style: none` as well as `outline-style: none`, and
`focus-visible:outline-2` draws with `var(--tw-outline-style)`, so a control that writes
`outline-none focus-visible:outline-2 …` gets a 2px, coloured outline whose style is still `none`:
no ring under keyboard focus. Measured on 2026-12-11 in Lectern (educational-platform), where every
control had it; here it is only in:

- `web/src/library/ui/ShelfCombobox.tsx:68`

The fix is `outline-hidden` in place of `outline-none` (Tailwind 4's name for the old transparent
outline), or `focus-visible:outline-solid` beside `outline-2`. Check each one with Tab in the
browser before and after.
