# Fresh clone and new machine

This file is the handover for a maintainer or AI starting from a clean clone with no old chat history, local folders, generated data or saved environment. Everything important should be derivable from the repo; never copy local machine details or secrets into it.

## First run

Requirements: **Git** and **Node.js 24.x**. Python, ffmpeg and WSL are optional (only for rebuilding map/voice assets or for a faster local check environment).

```bash
git clone https://github.com/RealDCLN/tarifas-heraklion.git
cd tarifas-heraklion

# Only needed for local upstream dry-runs. The GitHub Action adds this remote itself.
# Upstream (christosporios/tarifas) went non-public on 2027-01-02, so this fetch will fail
# against GitHub: point `upstream` at a local archive/mirror of the upstream repo at be8596c (2026-12-28) or older instead.
git remote add upstream https://github.com/christosporios/tarifas.git
git fetch upstream --prune

npm ci
npm run dev
```

Open <http://localhost:5180/> (Heraklion). Add `?alone` for single-player without a city server; `/athens` and `/thessaloniki` also work. `npm run friends` starts local multiplayer and prints a share link (see [free-multiplayer.md](free-multiplayer.md)); it is separate from the public solo site.

No environment file is needed to run locally. `npm run dev` runs `predev` (`node tools/db.mjs` and `node tools/pieces.mjs all`), which creates the local PGlite database in the ignored `.data/` folder and cuts the ignored `public/*/pieces/` files from the tracked maps. Local cookie secrets are generated into `.data/` or `.env.keys` when needed. Optional integration variables are listed in [`.env.example`](../.env.example); never commit a filled `.env*` file or put secrets in `NEXT_PUBLIC_*`.

The generated maps, voice clips, overlays and brand assets are tracked in git, so a fresh clone plays and builds without downloading raw map data. `data/raw/` and `public/*/pieces/` are ignored and regenerated only when rebuilding map/voice assets. See [heraklion.md](heraklion.md#rebuild-the-map) for the optional Python/ffmpeg tooling and steps.

## What is ignored / never commit

Local/generated paths are in `.gitignore`: `node_modules/`, `.next*`, `.data/`, `data/`, `.venv/`, `.env*` (except `.env.example`), `.phone`, `.vercel/`, `*.tsbuildinfo`, `next-env.d.ts`, `public/pieces/`, `public/*/pieces/`, `public/packed/`, Python caches. They are not part of a clone and should not be force-added.

`AGENTS.md` and `npm run hygiene` (`node tools/check-public.mjs`) are the public-repo safety rules. In particular do not commit: API keys, Stripe/Resend keys, `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_PASSWORD`, cookies, tokens, customer data, private screenshots, local absolute paths, machine names, WSL/private folder details, or personal contact details. `public/` and every `NEXT_PUBLIC_*` value are world-readable. Keep fake test credentials fake. Describe commands with generic placeholders instead of one machine's paths.

## Checks and tests

Run before pushing a finished batch:

```bash
npm run hygiene          # public-repo hygiene (<1s)
npx tsc --noEmit         # TypeScript
node tools/test.mjs src/ui/keybinds.test.js src/ui/whole.test.js src/ui/pad.test.js src/game/wireless.test.js   # targeted examples
npm test                 # full suite, several minutes
npm run build            # production build (db + pieces; unchanged pieces come from .next/cache)
```

`npm test` forces `CITY_ID=athens` because upstream tests assume Athens as the loaded city; Heraklion is at `/` in the app. Run `node tools/test.mjs src/cities/heraklion/map.test.js` when touching the Heraklion map. GitHub Actions `ci` (`.github/workflows/tests.yml`) runs hygiene, build and the full suite on Ubuntu for pushes to `main`; it is the authoritative full-suite result.

### Windows notes

- Use Node 24.x on `PATH` and `npm ci` once. Some upstream tests are POSIX/CRLF/path-sensitive; a full `npm test` on Windows can show known failures that pass on Ubuntu CI. Do not mass-convert line endings to chase them. Verify with targeted tests locally and let GitHub `ci` confirm the full suite.
- `npm run build` while `npm run dev` is serving on port 5180 fails in `tools/db.mjs` with `The game is running and has the database open. Stop it first.` Either stop the dev server or build into a separate ignored dist without locking the local database:

  ```powershell
  $env:LOCAL_DB = "memory://"; $env:NEXT_DIST = ".next-check"; npm run build
  ```

  In bash: `LOCAL_DB=memory:// NEXT_DIST=.next-check npm run build`. Remove `.next-check` afterwards. Next may add `.next-check/types/**/*.ts` to `tsconfig.json`; revert that generated change so it is not committed.
- WSL is optional, not assumed to exist on a fresh machine. If you choose to use it, clone the repo fresh inside WSL, run `npm ci` there, and use it only for faster targeted checks/builds; keep one source-of-truth working copy, commit/push there, and sync the other checkout with `git fetch`/`git reset --hard origin/main`. Do not edit a repo through `/mnt/c` from WSL if native WSL I/O is available.

## Deployment

Production is Vercel project `tarifas-heraklion` (team DCLN; see [AGENTS.md](../AGENTS.md) for its IDs) connected to `main` of `RealDCLN/tarifas-heraklion`. Normal deployment is just a push to `main` — no local Vercel login or deploy command is needed, and no Vercel/API credentials belong in this repo. The project's environment is already configured with the public solo variables `NEXT_PUBLIC_SOLO=1` and `SITE_URL=https://tarifas-heraklion.vercel.app`; the public site has no database, keys, admin password, payments or analytics.

A new machine only needs Git authenticated with a GitHub account that has write access to the repository (SSH or `gh auth login` / a credential manager); never save tokens in the repo or docs. The GitHub workflows use GitHub's built-in token, so there are no repository secrets to recreate for CI (or a manual upstream sync). Viewing Vercel dashboard/logs needs access to that Vercel team, but normal deployments do not need Vercel CLI credentials on the machine.

- `main` is the only branch; finish verified batches with a normal commit and push, never force-push or rebase.
- `tools/ignore-build.mjs` cancels preview builds and production builds whose commit touches only `docs/`, any `.md`, `.github/`, `LICENSE`, `tools/ignore-build.mjs`, fork tooling (`tools/fork/`, `tools/test.mjs`, `tools/check-public.mjs`) or test files (`*.test.js`, `*.test.ts`). A documentation- or test-only commit therefore produces no new production deployment by design; check the last runtime commit if verifying the live site.
- After a runtime push, wait for the Vercel production deployment for that commit to be `READY`, then verify <https://tarifas-heraklion.vercel.app/> (and smoke-test changed UI/API routes). If a deployment fails, read its build logs before retrying.
- Vercel's production build is `npm run build`; this repo has no Docker/Caddy deploy step for the public site. The build runs `tools/pieces-cached.mjs all`, which keeps the cut map pieces in `.next/cache/pieces` (a folder Vercel preserves between builds) and copies them back in a few seconds when the map and the code that cuts it are unchanged, keeping only the latest copy; any input change misses the cache and cuts them again as before.

## Upstream sync

The fork is an independent Heraklion edition; draft upstream PR #417 was closed unmerged. Do not reopen upstream PRs or chase maintainers. Upstream (`christosporios/tarifas`) became non-public on 2027-01-02, and this fork no longer syncs with or chases upstream.

**Dormant since 2027-01-02.** Upstream went non-public (404 on the web and API) on 2027-01-02, between about 15:32 UTC and 20:00 UTC, after its last public commit `f8efe14` (PR #1392) at 15:32:23 UTC; whether it was made private or deleted is not publicly known. The last upstream state merged into this fork is `be8596c` (2026-12-28, fork merge `f8a041a`); later upstream commits were never merged and must not be pulled into this public repo. `.github/workflows/sync-upstream.yml` is being switched to manual dispatch only and is disabled in practice. When it ran (previously every two hours and on manual dispatch), it fetched `christosporios/tarifas` `main`, built the next tree with `git merge-tree` via `tools/fork/sync.mjs`, applied `tools/fork/overlay.json` (`takeMain`, `keepDeleted`, and resolvers in `tools/fork/resolve/*.mjs`), and pushed one two-parent merge commit to `main` only if hygiene, full tests and production build pass. Otherwise it pushed nothing and created/updated the open issue labelled `upstream-sync` with the unresolved files and run link. Branches are never rebased, force-pushed or mirrored.

Locally, `git fetch upstream --prune` fails against GitHub since 2027-01-02. A dry run only works if `upstream` points at an archive or mirror of the upstream repository containing `be8596c` (2026-12-28) or older:

```bash
git fetch upstream --prune          # needs upstream = local archive/mirror at be8596c or older
node tools/fork/sync.mjs            # dry run; changes nothing
node tools/fork/sync.mjs --apply    # create the merge commit for inspection, then run checks/tests/build before pushing
```

A new remote only has `origin`; `upstream` is unreachable at GitHub, so add it (as in [First run](#first-run)) only against an archive/mirror. When upstream changes a shared file, prefer an additive fork change; if both sides must edit it, add or update a small resolver in `tools/fork/resolve/` and list it in `tools/fork/overlay.json`. Resolvers start from upstream's file and reapply only the fork's rules; if upstream changed the surrounding shape, they return `null` and the sync reports a visible unresolved conflict instead of silently dropping upstream work. Fork-owned `src/ui/keybinds*.js` are in `takeMain`; the shared keybind hook files have resolvers listed in `overlay.json`. Full rules: [docs/upstream-sync.md](upstream-sync.md).

## Project decisions and closed threads

- **Terrain work is closed for now.** The terrain/ground experiment (commit `3f1e58e3`) stays in history only; current ground generation and the clean-ground rebuild are described in [heraklion.md](heraklion.md). Do not resume terrain experiments unless the user explicitly asks.
- **Public site is solo-only.** `NEXT_PUBLIC_SOLO=1` is the Vercel build: no city server, accounts, ads, admin, payments or talking passengers. `npm run friends` is the separate local multiplayer path for friends; it auto-updates from `origin/main` and prints a temporary Cloudflare link (or a free localhost.run fallback link through OpenSSH when Cloudflare is slow).
- **Heraklion first.** `/` is always Heraklion, even when a stale `tarifas_city` cookie remembers another city; `/athens` and `/thessaloniki` come from upstream along with upstream features. Do not regress city order, the base-URL rule, fork branding/attribution or solo-mode guards.
- **Μούτζα is the Greek open-palm insult**, not a wave or a "five": it has a visible desktop button, key `5`, touch palm button, controller R3, passenger reactions and an automatic crash gesture with cooldown. Do not reinterpret it.
- **Keybinds** live in `src/ui/keybinds.js` (defaults, validation, conflicts, `localStorage` key `tarifas-keys`), with the editor in `src/ui/keybinds-panel.js` and live labels in the shared UI/input files. Controller synthetic keys and touch controls stay on defaults. When adding a keyboard action, add it to `ACTIONS` in `src/ui/keybinds.js`, wire its canonical code in `src/main.js` (or the relevant module), update labels/help, add a test in `src/ui/keybinds.test.js`, and update any affected resolver in `tools/fork/resolve/`.
- **Δύσκολη λειτουργία (hard mode)** is an optional, off-by-default switch in «Ρυθμίσεις» (start menu and in-street menu), saved in `localStorage` as `tarifas-hard`. It hides the destination's location help — the lost-arrow button/T/paid/first-ride arrow, arrow HUD, the map's destination circle/label/ride marker, GPS guidance to a passenger's place, and the Αεροταξί beacons and distance — leaving only the place name on the note/HUD and in the passenger's speech. It lives in fork-only `src/game/hard.js` (+ `hard.test.js`), with `wireHard` and `setHard` in the `tools/fork/resolve/main.mjs`-preserved `src/main.js` block, the pre-shift switch in `src/ui/options.js` (`options.mjs`), and a `get dest()` guard in `src/game/gps.js` (`gps.mjs`); check it with `node tools/test.mjs src/game/hard.test.js src/game/gps.test.js src/game/lost.test.js`.
- **Αεροταξί (air taxi)** is a light taxi helicopter entered and left from the street with remappable key **I** (default `KeyI`, action `heli`), the visible **Αεροταξί** button or the in-street menu switch; Esc exits back to the cab. It is free third-person flight over the whole map (procedural yellow/ink taxi helicopter, spinning rotors, chase camera, W/S, A/D, Q/E, Space/Shift, mouse, touch buttons) with yellow pickup and blue drop-off beacons at real places from `ROADS.spawns` and game-money fares (about 8–60 game euros from flight distance) saved with your taxi cash. It is not a hand-modelled/real helicopter asset, has no building collision (ground/water clamp and map bounds only), its jobs are aerial pickup/drop-off objectives with game-money fares — not spoken passenger conversations or new voice content — street passengers and traffic still centre on the cab, and its fares do not affect street-ride rank/stars or involve real payments, accounts or extra keys. It is fork-owned and preserved through the overlay: `src/game/heli.js` + `src/game/heli.test.js`, `src/heli/view.js` + `src/heli/view.test.js` and `src/ui/heli-ui.js` exist only in this fork, the `heli` action lives in fork-owned `src/ui/keybinds*.js`, the `src/main.js` hooks are reapplied by `tools/fork/resolve/main.mjs` and the static `src/ui/bits.js` key row by `tools/fork/resolve/bits.mjs`. Check it with `node tools/test.mjs src/game/heli.test.js src/heli/view.test.js src/ui/keybinds.test.js`.
- **Docs are the memory.** Future improvements must keep `README.md` (especially **Features over upstream**), `docs/`, `CREDITS.md` and `AGENTS.md` current; there is no private handover outside the repo.
