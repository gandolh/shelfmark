# Task 36: The sign-in words, the sign-in form and the origin check come from Ward 1.3.0

**Depends on:** wzd_auth task 15 (ward-auth 1.3.0).

**Builder:** Sonnet: two vendored copies, the messages module rewritten on the library, the sign-in form on its hook and the origin check on Ward's.

**Before you start:** run `brief-board guide`.

Filed 2026-12-21 by my-personal-skills' third look at shared code.

## Context

Ward's library 1.3.0 (wzd_auth task 15; its `CHANGELOG.md` entry is the contract) adds three things that the
apps each copied around it:

- `authMessages(appName)` in `ward-auth-react.js`: the sign-in words every app now shares, with the app's name in
  them. It returns `waitText`, `loginMessage`, `wardSignInMessage`, `sessionReasonMessage` and `accountMessage`. The
  owner chose one set for every app on 2026-12-21.
- `useSignInForm({ pending, login, onSignedIn })` in `ward-auth-react.js`: the sign-in form's state and its submit
  (the name trimmed, the first empty field focused and marked, the password cleared and focused after a refusal).
  It renders nothing.
- `sameOrigin(request, publicOrigin)` in `ward-auth.js`: the origin check behind Ward's own routes.

Moving from 1.1.0 also brings 1.2.0. A sign-in cancelled at Ward now comes back as `cancelled` rather than as
`access_denied`, and the shared words say "Sign-in cancelled." for it.

Shelfmark's side, as of 2026-12-21:

- `server/vendor/ward/` and `web/vendor/ward/` hold ward-auth 1.1.0.
- `web/src/auth/messages.ts` (107 lines) exports `waitText`, `loginMessage`, `wardSignInMessage`, `sessionReasonMessage` and `accountMessage`, imported by `web/src/auth/LoginPage.tsx`, `web/src/account/ChangeUsername.tsx`, `web/src/account/ChangePassword.tsx`, `web/src/account/WardLinkDialog.tsx`, `web/src/account/actions.ts` and `web/src/auth/auth.test.ts`.
- `web/src/auth/LoginPage.tsx`'s `LoginView` holds the shared submit, calling its `onLogin` prop and doing nothing more after a sign-in.
- `server/src/plugins/auth/guard.ts`'s `crossOriginWrite(request, publicOrigin)` is Ward's origin check written again, for Shelfmark's own writes; `guard.test.ts` covers it.

## Decisions

All settled. None is open.

- **The copies:** from the wzd_auth checkout, `npm run vendor -- <this repo>/server/vendor/ward`, then the
  same for `web/vendor/ward`. Never edit them; a newer version is vendored over them.
- **`web/src/auth/messages.ts`** becomes `export const { waitText, loginMessage, wardSignInMessage, sessionReasonMessage,
  accountMessage } = authMessages("Shelfmark");`, so no importer changes.
- **The words users read:** six sentences change to the shared set: `access_denied` at sign-in gains "ask the owner to", `invalid_username`
  and `username_taken` take the shared words, `invalid_request` gets "Enter your current password.", `invalid_callback`
  says "That Ward sign-in expired." (not "round trip"), and `no_local_password` says "Set your Shelfmark password
  first" (fixing "a Shelfmark"). `cancelled` gets "Sign-in cancelled.". `MIN_PASSWORD_LENGTH` stays in `messages.ts`
  as Shelfmark's own export: `web/src/account/ChangePassword.tsx` imports it for its own check and hint.
- **The sign-in page:** `LoginView` takes its state from `useSignInForm({ pending, login: onLogin })`, which
  replaces its `username`, `password` and `missing` state, the two refs and `submit`. Its props, its markup and the
  hints shown for an empty field stay.
- **The origin check:** `crossOriginWrite` keeps its name, signature and export and becomes
  `!SAFE_METHODS.has(request.method) && !sameOrigin(request, publicOrigin)`, with `sameOrigin` imported from
  `../../../vendor/ward/ward-auth.js`. The guard's hook, its 403 body and its words stay. `guard.test.ts` passes
  unchanged.
- **Tests:** a test that asserts a sentence that changed gets the new sentence, and nothing else in it changes. Every
  other test, e2e included, passes unchanged. `npm run check` runs no e2e, so grep `e2e/` for each sentence that
  changed as well.
- **Nothing else changes:** routes, payloads, markup, styles and every word outside the sign-in and account messages.

## Files you OWN

- `server/vendor/ward/` and `web/vendor/ward/` (generated)
- `web/src/auth/messages.ts`, `web/src/auth/LoginPage.tsx`, `server/src/plugins/auth/guard.ts`
- test files, only for a sentence that changed
- `corpus/wiki/` lines that name the Ward version or where the sign-in words live, `corpus/log.md`

## Files you must NOT touch

- the vendored copies by hand, other sign-in or account components, the server's routes, other repos

## Steps

1. Vendor ward-auth 1.3.0 into both folders.
2. Rewrite the messages module, then the sign-in page, then the origin check, as decided.
3. Update only the test sentences that changed; `npm run check`; then `npm run build`.

## Acceptance

- [ ] `npm run check` exits 0, and `git diff --stat` lists no test file other than those asserting a changed sentence.
- [ ] `server/vendor/ward/README.md` and `web/vendor/ward/README.md` name ward-auth 1.3.0.
- [ ] `web/src/auth/messages.ts` holds no `switch`: its words come from `authMessages`.
- [ ] `grep -n "sec-fetch-site" server/src/plugins/auth/guard.ts` finds nothing.
- [ ] `npm run build` exits 0.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts shelfmark all` from the vps-deploy checkout: the server's copy and the web client both change.

## Owner decisions

- 2026-12-21, owner: one set of sign-in words for every app, with the app's name in them; a sign-in cancelled
  at Ward reads "Sign-in cancelled.". The form hook and the origin check are task 15's technical calls.

## Outcome

Done 2026-12-21, commits 1bef985 (vendor ward-auth 1.3.0 in both folders) and 67a1722 (the switch). `messages.ts` is `authMessages("Shelfmark")` with `MIN_PASSWORD_LENGTH` kept; `LoginView` uses `useSignInForm` (destructured at the call, `login` spread under `exactOptionalPropertyTypes`); `crossOriginWrite` calls `sameOrigin`, `guard.test.ts` unchanged. One sentence changed in tests: `no_local_password` now reads "Set your Shelfmark password first", updated in `web/src/account/account.test.ts` and `web/e2e/ward-link.spec.ts`. `npm run check` exit 0 (91 files, 1019 tests, as before) and `npm run build` exit 0. Not run: image build and health check (the controller). Owner step: `node cli.ts shelfmark all` from the vps-deploy checkout.
