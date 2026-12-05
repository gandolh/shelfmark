# Task 29: The theme store comes from the vendored theme library

**Depends on:** my-personal-skills task 59 (the `theme` library in the `libraries` repository, and Wicket's switch to
it).

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-04 by my-personal-skills task 59.

## Context

The Light / Dark / System store and its boot script were copied into 16 web apps from the base-ui skill's theme
reference. The `libraries` repository now holds them as one library, `theme` 1.0.0 (its README there is the
contract): `createThemeStore(options)` with `getTheme`, `setTheme`, `subscribe`, `useTheme` and
`useResolvedTheme`, `isTheme`, the ES5 boot script `themeBootScript(options)`, and `themeBoot(options)`, a Vite plugin
that puts that script in the page's `<head>`. Wicket switched first, with its unit test and theme e2e spec passing
unchanged.

Shelfmark's row in task 59's survey:

| Store file | Key today | Extra |
|---|---|---|
| `web/src/theme/theme.ts` | `shelfmark.theme` | storage passed in for tests; `THEMES` list |

## Decisions

All settled. None of them is open.

- **The copy:** `npm run vendor -- theme shelfmark/web`, run from the libraries checkout, writes
  `web/vendor/theme/`. Never edit it; a newer version is vendored over it.
- **The options:** `{ app: "shelfmark" }`, the same in the store and the plugin. No carry-over: Shelfmark never used
  the bare `theme` key. No `themeColor`: the metas and the manifest colour stay as they are, so the phone's bar follows
  the system, as today.
- **`web/src/theme/theme.ts`** becomes:
  `export const { getTheme, setTheme, useTheme } = createThemeStore({ app: "shelfmark" })` from
  `../../vendor/theme/theme.js`, plus `export { isTheme, type Theme }` from the same file. `THEMES` and
  `resolveTheme` stay in it, so `ThemeDialog.tsx` and `AccountMenu.tsx` keep their imports. `THEME_KEY`, `readTheme`,
  `writeTheme` and the `browserStorage` import go.
- **`web/vite.config.ts`** adds `themeBoot({ app: "shelfmark" })` from `./vendor/theme/theme-vite.js` to its plugins.
  **`web/index.html`** loses its inline script; its `color-scheme` and `theme-color` metas stay.
- **The tests move from the passed-in storage to `localStorage`.** `web/src/theme/theme.test.ts` runs in Node, as
  every test here does, so it stubs `window`, `document` and `localStorage` with small fakes and re-imports the module
  after `vi.resetModules()` for each stored state, the way brief-board's theme test does; the library reads those as
  globals and skips `matchMedia` where it is missing. The cases stay: each choice round-trips through
  `shelfmark.theme` and lands on `<html data-theme>`, a corrupt value reads as light, storage that throws gives light
  and a pick still applies. The `resolveTheme` cases stay; the first one takes a fresh store's `getTheme()` with
  nothing stored in place of `readTheme(memory())`. No new test dependency.
- Nothing else changes: the same key, the same dialog and labels, light on a first visit.

## Files you OWN

- `web/vendor/theme/` (generated), `web/src/theme/theme.ts`, `web/src/theme/theme.test.ts`, `web/index.html`,
  `web/vite.config.ts`
- `corpus/wiki/status.md`, `corpus/log.md`, and the wiki page that says where the boot script lives, if one does

## Files you must NOT touch

- `web/src/account/ThemeDialog.tsx`, `web/src/layout/AccountMenu.tsx`, `web/src/library/prefs.ts` and every other
  source file, `web/e2e/`, the vendored copies, other repos.

## Steps

1. Vendor the library; switch `theme.ts`, `vite.config.ts` and `index.html` as decided.
2. Move the tests to `localStorage` as decided.
3. Build the web client and check that `web/dist/index.html` carries the boot script inside `<head>`.

## Acceptance

- [ ] `npm run check` exits 0, the theme tests in `web/src/theme/theme.test.ts` included.
- [ ] The "themes" tests in `web/e2e/floor.spec.ts` pass unchanged, run against the dev server the way the repo runs
      its e2e specs (`E2E_URL` when it isn't the default).
- [ ] `web/index.html` has no inline script, and the built page has the boot script in `<head>`.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts shelfmark deploy` from the vps-deploy checkout (the web build only).

## Owner decisions

- Asked 2026-12-02 (owner): shared code gathered as libraries in one repository and vendored as compiled copies.
  The theme library, its options and the five follow-up switches are task 54's and task 59's calls.

## Outcome

Built 2026-12-05 (`41f18fd`). `web/vendor/theme/` holds theme 1.0.0. `web/src/theme/theme.ts` is
`createThemeStore({ app: "shelfmark" })` with `getTheme`, `setTheme` and `useTheme`, re-exports `isTheme` and
`Theme`, and keeps `THEMES` and `resolveTheme`; `THEME_KEY`, `readTheme`, `writeTheme` and the `browserStorage`
import are gone. `web/vite.config.ts` adds `themeBoot({ app: "shelfmark" })`; `web/index.html` has no inline script
and keeps its `color-scheme` and `theme-color` metas. `ThemeDialog.tsx`, `AccountMenu.tsx`, `prefs.ts` and
`web/e2e/` are unchanged. No wiki page said where the boot script lived; `wiki/status.md` says it now.

The tests run in Node with small fakes for `window`, `document` and `localStorage`, re-importing the store after
`vi.resetModules()`: each of the three choices set by `setTheme` lands in `shelfmark.theme` and on
`<html data-theme>`, and a fresh store reads it back and applies it; a corrupt value reads as light; storage that
throws gives light and a pick still applies. The `resolveTheme` cases stay, the first one on a fresh store's
`getTheme()`. No new test dependency.

- **Commits:** `41f18fd` (the code), then the closeout commit.
- **Checks run:** `npm run check` exit 0 (`theme.test.ts` 6 of 6). `npx tsc -b shared`, then
  `npm run build -w @shelfmark/web`: the built `<head>` holds the boot script. The "themes" tests in
  `web/e2e/floor.spec.ts` against `npm run dev` on a scratch data folder (in the session's scratch folder) with the
  `demo` account and `docs/images/demo-seed.mjs`'s 27 books, as `docs/images/shots.md` sets it up: **2 failed**, at
  the first page-colour check of each. They fail the same way on `main` without this change: they expect the beige
  ground from before brief 21 (`rgb(246, 243, 239)`, `rgb(20, 19, 16)`), and the page is gray. A copy with only those
  literals changed passed 2 of 2, so the first visit, Dark and System all work on the library; the copy was deleted.
  `bash corpus/lint.sh` passed.
- **Checks skipped:** `brief-board` calls (not reachable from this session).
- **Acceptance not met as written:** "the 'themes' tests in `web/e2e/floor.spec.ts` pass unchanged". `web/e2e/` is
  outside the brief's files, so the stale literals are [a todo](../../todos/the-themes-test-reads-beige.md).
- **Deviations:** the `libraries` repository is local to the owner's machine and was not reachable, so the copy was
  not written by `npm run vendor -- theme shelfmark/web`. It is wicket's vendored theme 1.0.0 (written by that script
  on 2026-12-04), byte for byte, with the README's "Vendored with" line naming `shelfmark/web`, the one line the
  script writes per consumer.
- **Owner steps:** from the libraries checkout, `npm run vendor -- theme shelfmark/web`, then
  `git diff --stat web/vendor/theme` here should be empty. Then `node cli.ts shelfmark deploy` from the vps-deploy
  checkout (the web build only).
