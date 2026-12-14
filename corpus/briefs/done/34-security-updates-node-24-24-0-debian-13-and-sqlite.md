# Task 34: Security updates: Node 24.24.0, Debian 13 and SQLite

**Depends on:** Task 33 (the focus rings): house-style 1.8.0's new check, which 1.9.0 includes, fails until they are fixed. Step 1 waits for my-personal-skills 70 (house-style 1.9.0); the other steps don't.

**Builder:** Sonnet: pinned versions and the checks that prove them.

**Before you start:** run `brief-board guide`.

## Context

Shelfmark's image runs a Node two security releases old on Debian 12, which left regular support on 2026-07-11. This brief moves both and takes `npm audit` from 16 findings to zero.

It comes from an audit of every dependency in the estate on 2026-12-12. A package moves for one of three reasons: a known fault, the end of its support, or a fix this repo needs. A newer version alone is not a reason.

## What reaches the running app

In the running API: `fast-uri` (Fastify's address checks). The rest is in the lint tools and the service worker's build. Debian matters here for `poppler-utils`, which reads PDF files.

## What changes

| Folder | `npm audit` today | After |
|---|---|---|
| root | 16 (1 critical, 14 moderate, 1 low) | 0 |

The After column was tested on a copy of each lockfile. On 2026-12-12 that lockfile also went through an install, the typecheck, the tests and a build in a container on Node 26.15.0; Task 35 has the result. No lint, no image build and no run on Node 24 yet; that is this brief's job.

| Package | Now | To | Where | Why |
|---|---|---|---|---|
| `better-sqlite3` | 13.0.3 | 13.2.0 | `server/package.json` | SQLite 3.54.1, prebuilt bindings (no install script needed), a fix for a start that can hang on a DNS lookup |

Add to `overrides` in the root `package.json`, keeping the entries already there:

```json
{
  "workbox-build": {
    "glob": "^14.0.9"
  }
}
```

- `workbox-build`: the same class of fault in `glob`, under the service worker's build

These follow inside the ranges the lockfile already allows: `cross-spawn` 7.1.2, `fast-uri` 3.1.9 and 4.2.4, `glob` 14.0.9, `minimatch` 11.0.12, `serialize-javascript` 7.1.5, `terser` 5.51.4.

| Image | Now | To | Why |
|---|---|---|---|
| Node, in `infrastructure/Dockerfile` | 24.22.1 | 24.24.0 | two security releases (2026-11-10 and 2026-12-07): faults in the HTTP parser, HTTP/2 and TLS that a request can reach |
| Debian, its two `bookworm` stages; the Alpine build stage stays Alpine | 12 (`bookworm-slim`) | 13 (`trixie-slim`) | Debian 12 left regular support on 2026-07-11 |

## Decisions

All settled. None is open.

- **`poppler-utils` goes from 22 to 25** with Debian 13. Its text layout can differ a little, so the CIP reader gets its own check below.
- **Node 26 comes next, in Task 35.** 24.24.0 is the safe stop on the way, and the fallback. Built in one run, the two need one image build, after Task 35.
- **If one new version breaks something a small change can't fix, leave that one at its old version**, finish the rest, and say so in the outcome and in a todo. Nothing here is worth a rewrite.
- **Never `npm audit fix --force`.** What it offers here are downgrades.

## What to do

1. House-style first, as its own commit: `npm run house-style:sync -- house-style-v1.9.0`, then `eslint` 10.17.0 and `typescript-eslint` 8.75.0 in the `package.json` beside it. Fix what the newer lint finds without lowering a rule.
2. Set the versions and the overrides above. Then `npm install --ignore-scripts`, and `npm update --ignore-scripts serialize-javascript minimatch glob`, because a plain install keeps the old copies the lockfile already holds. Then `npm audit fix --ignore-scripts`.
3. Install scripts: `npm install-scripts ls`, then `npm install-scripts deny better-sqlite3`. Version 13 ships its binding, so it needs no approval; delete an old `better-sqlite3@...: true` line from `allowScripts`. Then `npm ci`, which has to pass with `strict-allow-scripts=true`.
4. The image, as its own commit: the new Node and Debian in the files named above. Then `grep -rn '24\.22\.1\|bookworm' --include='*.md' docs corpus/wiki README.md`: change the lines that say what runs today, and leave the dated ones.
5. Run `npm run check` at the root.
6. Don't build the image: the controller does that after the hand-back.

## Files you OWN

- Every `package.json` named above, and `package-lock.json`
- `vendor/house-style/`, through the sync only
- `infrastructure/Dockerfile`
- `corpus/wiki/status.md`, the pages that name a version, `corpus/log.md`

## Files you must NOT touch

- The app's source, except where a new version's types or lint force a change. Name each one in the outcome.
- The lint rules and the compiler's flags, and any `.env`

## Acceptance

- `npm audit` reports 0, and `npm ci` passes with install scripts still blocked.
- The checks of the last step all exit 0.
- In the new image, `pdftotext` on one real CIP list gives the same entries as the old image does. If the layout moved, fix the parser and add that line as a test.
- Similar books still answers (the model loads on Debian 13).
- The controller's image build passes, its container answers its health check, and `node --version` in it says v24.24.0.
- The outcome names the owner step: deploy `shelfmark`.
- `bash corpus/lint.sh` is clean.

## Outcome

Done 2026-12-14. Commits c5994e9 (house-style 1.9.0, eslint 10.17.0, typescript-eslint 8.75.0; no new lint error and the new focus-ring check passes), a001aa1 (`better-sqlite3` 13.2.0, the `workbox-build` > `glob` override, lockfile fixes by `npm install --ignore-scripts`, `npm update --ignore-scripts serialize-javascript minimatch glob`, `npm audit fix --ignore-scripts`), 40bfd4f (image on `node:24.24.0-alpine` and `node:24.24.0-trixie-slim`; the status page line that named bookworm).

- `npm audit`: root 16 to 0. `npm ci` passes with `strict-allow-scripts=true`; `npm install-scripts ls` reports no unreviewed script. `allowScripts` already named `better-sqlite3: false`, so the deny step changed nothing. SQLite reports 3.54.1.
- Full `npm run check` exit 0: 91 test files, 1019 tests (one package: the root workspace).
- No application source changed.
- Not run here (the controller's step): image build, health check, `node --version` (expect v24.24.0), and two checks in the new image. First, the CIP reader: `node server/dist/features/lookup/cip/cli.js refresh 2026-08` on a scratch data folder in the old and the new image should store the same 1,954 records (brief 17 found poppler 22.12 and 25.03 byte-identical on that issue; `pdftotext -layout -enc UTF-8` is the call). Second, Similar books: the model loads and a refresh answers. Owner step: deploy once for Briefs 33 to 35 together (`node cli.ts shelfmark all`).
