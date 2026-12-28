# Working on this fork

This repository is **public** and powers **https://tarifas-heraklion.vercel.app**. Keep it clean, private-free, synchronized and working for everyone who opens it.

**Starting on a new machine or clean clone?** Read [docs/fresh-clone.md](docs/fresh-clone.md) first: setup, ignored files, checks, Windows notes, deployment, upstream sync and closed decisions are all there. This repo is the single source of truth; no private handover outside it is needed.

## Working with subagents

- The user talks to the main agent in the main chat; the main agent is the coordinator and talks to subagents. Relay results, decisions and questions back clearly and plainly; the user does not need to talk to subagents themselves.
- For larger or multi-part work, split it into independent tasks and run subagents in parallel where useful: `explore` for read-only searches, `general` for implementation/search/checks, and the specialized agents (`ai-architect`, `deployment-expert`, `performance-optimizer`) where they fit.
- Give each subagent the exact scope, files it may touch, constraints (public repo/hygiene, Heraklion-first, solo build, fork identity) and what to report. Subagents must not commit, push, deploy, edit shared config/lockfiles or revert anyone else's edits unless the main agent explicitly assigns that.
- The main agent reviews and integrates every subagent result, resolves overlaps, runs the checks below, and commits/pushes each completed, verified batch to `main` promptly so Vercel deployments stay meaningful. Multiple agents can work concurrently while the coordinator commits/pushes each finished batch immediately instead of holding it for other agents still running. Report back who did what and what remains.

## Standing command: "polish it"

- **Standing command, and a standing mandate:** whenever the user says **"polish it"** (case-insensitive, e.g. "polish it", "Polish it"), treat it as a full synchronization and polish pass at the current state of the project. **The coordinator may and should also self-trigger polish passes without waiting for the user to say the words:** decide when to run them and do so consistently and regularly — especially after substantial batches of work, releases or upstream syncs, or whenever drift, stale docs/tests/config, or a pile of small pending fixes is noticed. A self-triggered pass uses the same coverage checklist below (scaled sensibly when triggered by a small drift check). Either way, proceed without asking for a plan unless an action is destructive or genuinely ambiguous.
- **Respect the user's timing:** if the user says not now, wants a break, or asks to pause polish work, do not launch (and stop or defer) a polish pass. Do not launch a self-triggered pass mid-task if it would conflict with in-flight work; finish the current task first, or restrict the pass to independent drift checks.
- **Subagents and pushes:** split the pass across specialist subagents as the rules above require (subagents do not commit/push unless the coordinator assigns it), integrate and verify their work, and commit/push each completed, verified batch immediately to `main`. Never push half-finished work or create extra long-lived branches; keep batches meaningful and keep going until the working tree is clean and everything is on `main`.
- **What a polish pass covers:**
  - Check `git status`, local and remote branches, and clean/sync the local state; fetch `upstream` (`christosporios/tarifas`) and run the overlay sync (`node tools/fork/sync.mjs` dry run first) to bring in new upstream work, keeping Heraklion-first, solo-mode dependencies, fork cleanup and attribution through `tools/fork/overlay.json` and `tools/fork/resolve/*.mjs` (see [docs/upstream-sync.md](docs/upstream-sync.md)). This fork is its own Heraklion edition and does not open or maintain upstream PRs.
  - Run and fix hygiene, typecheck (`npx tsc --noEmit`), `npm test`, the production solo build (with `NEXT_PUBLIC_SOLO=1`), and map sanity checks (`src/cities/heraklion/map.test.js`, plus rebuild/overlay checks where relevant).
  - Fix failures and stale facts: docs, links, metadata, favicons, manifest, SEO/JSON-LD, share cards, sitemap, robots, stale test counts or map/feature stats, outdated README **Features over upstream**, and gaps in `README.md` / `docs/` / `CREDITS.md` / `AGENTS.md`.
  - Look for and implement sensible bug fixes, small safe improvements and feature gaps the current state allows, respecting the public solo site constraints: no secrets or keys on Vercel, no private/local files in the public repo, and the fork's public-repo hygiene rules.
  - Verify the live Vercel production deployment (at the deployed commit) and the site's pages, manifest, icons, news and share metadata; update `/nea` static news when notable new features landed.
  - Finish with a clean working tree and everything pushed to `main`; report concisely what was polished/fixed, what was verified, the live link (`https://tarifas-heraklion.vercel.app`), and anything intentionally left unchanged.

## Public repo safety

- Never commit private or local files: `.env`, `.env.keys`, `.data/`, `data/`, `.venv/`, `.next/`, `.vercel/`, `.claude/`, `node_modules/`, `public/pieces/`, `public/<city>/pieces/`, `*.log`, `*.tsbuildinfo`, keys/certificates, or local absolute paths. They are ignored by git; do not force-add them.
- Nothing secret goes into any `NEXT_PUBLIC_*` variable or into `public/`: all of `public/` is served to every visitor. The Vercel environment variables for the public site are `NEXT_PUBLIC_SOLO=1` and `SITE_URL=https://tarifas-heraklion.vercel.app` (both public); the live solo build has no database, keys, admin password, payment keys or analytics.
- Keep fake test credentials fake (as in `lib/mcp.test.ts`, `lib/mail.test.ts`). Never paste real API keys, tokens, cookies, admin passwords or customer data into issues, commits, docs, tests or screenshots.
- Run `npm run hygiene` (also in CI) before pushing. It fails on tracked forbidden paths and obvious secret patterns.
- Respect [CREDITS.md](CREDITS.md): upstream has no licence file; this is a fork and every fork-only page/README keeps saying so. Do not remove the upstream attribution.

## Branches, sync and deployment

- `main` is the only branch: the default branch, what Vercel deploys, and the only branch on `origin` (`RealDCLN/tarifas-heraklion`) and locally (`heraklion-city` and other old branches are deleted; never recreate them, and delete any stray upstream `claude/*` branches if they reappear). After each completed, verified batch, commit and push `main` immediately. Never create extra long-lived branches, PR branches or leave finished work only on a local branch. `upstream` is `christosporios/tarifas`.
- **Upstream sync (overlay model):** `.github/workflows/sync-upstream.yml` runs every two hours (`23 */2 * * *`, plus manual dispatch) off `main` only. `tools/fork/sync.mjs` builds the next tree from the latest `upstream/main` with `git merge-tree` (no rebase, no replay of the heavy map/audio assets), then applies `tools/fork/overlay.json`: `takeMain` keeps the fork's version of fork-owned files, `keepDeleted` keeps fork-deleted paths removed, and small reusable resolvers in `tools/fork/resolve/*.mjs` handle shared core files. If the result is fully resolved and passes `npm run hygiene`, `npm test` and `npm run build`, the workflow pushes one merge commit to `main`; otherwise nothing is pushed and the open `upstream-sync` issue is created or updated in place with the exact unresolved files and run link (no comment spam). Locally run `node tools/fork/sync.mjs` for a dry run and `node tools/fork/sync.mjs --apply` to build the same tree for inspection/tests. Never force-push or rebase `main`. When upstream changes a shared file, add a manifest rule for fork-owned paths or a small resolver in `tools/fork/resolve/` (prefer additive changes; fail loudly rather than silently clobbering upstream). Every sync must preserve Heraklion-first, the solo edition, fork identity/cleanup and attribution. Full details: [docs/upstream-sync.md](docs/upstream-sync.md).
- **Push every finished verified batch promptly to `main`.** Batching is per completed, verified unit: group the files of one finished change/batch in one commit to keep deployments meaningful, do not push half-finished or unverified work, but do not delay a finished, verified batch for other agents still working. After each such batch, commit and push `main` at once; never leave completed work only on a local branch. Multiple agents may work concurrently; the coordinator commits and pushes each completed batch as soon as it is verified. Vercel's `ignoreCommand` (`tools/ignore-build.mjs`) skips all preview/non-production builds, and skips production builds whose commit only touches documentation (`docs/`, any `.md`), workflows (`.github/`), `LICENSE`, `tools/ignore-build.mjs`, fork tooling (`tools/fork/`, `tools/test.mjs`, `tools/check-public.mjs`) or test files (`*.test.js`, `*.test.ts`); production builds happen from `main` only when runtime files change. The build's map pieces are cached in `.next/cache/pieces` by `tools/pieces-cached.mjs` (kept by Vercel between builds) so unchanged maps do not get cut again.
- Keep local `origin`/`upstream` remotes as they are; use `git fetch upstream --prune` (fetching only `upstream/main` is enough for sync).
- Vercel project: `tarifas-heraklion` under team DCLN (`prj_io8BKZlH1wXB4sCmmY4Rg4h5xPC9`), production branch `main`, production domain `tarifas-heraklion.vercel.app`, Node 24, env `NEXT_PUBLIC_SOLO=1` and `SITE_URL=https://tarifas-heraklion.vercel.app`. Do not add secrets to that project for the public solo site.

## Checks before committing or pushing

1. `npm run hygiene` — public repo hygiene.
2. `npx tsc --noEmit` — TypeScript clean.
3. `npm test` for code/game/data changes (full suite ~3–4 min; use `node tools/test.mjs <files...>` for quick targeted runs). `npm test` forces `CITY_ID=athens` because upstream tests assume Athens as loaded city; Heraklion is the first city of the fork.
4. `npm run build` for anything that affects runtime/build; smoke-test `NEXT_PUBLIC_SOLO=1` locally when touching solo/menu/game code.
   - If `npm run dev` is serving on port 5180, `tools/db.mjs` stops with `The game is running and has the database open. Stop it first.` Either stop it or use a temporary ignored dist: `LOCAL_DB=memory:// NEXT_DIST=.next-check npm run build` (PowerShell: set both `$env:` values). Remove `.next-check` afterwards and revert any generated `tsconfig.json` include entries.
   - On Windows some upstream tests are POSIX/CRLF/path-sensitive. Targeted tests locally plus GitHub Ubuntu `ci` are authoritative for the full suite; do not normalize line endings repo-wide.
5. `git status --short` empty, `git diff --cached --name-only` shows only intended files; check no `data/raw`, `.data`, `.env*`, logs or generated pieces are staged.
6. Update `README.md`, `docs/heraklion.md` / `docs/upstream-sync.md` / this file when facts (tests counts, features, setup, sync/overlay rules) change. **Permanent rule:** whenever the fork gains or changes any feature that differs from upstream, update the README's **Features over upstream** section in the same batch so the list stays complete.

### Optional WSL2 speedup

WSL is not required and a fresh clone has none. If WSL2 with Node 24 is available, clone the repo inside WSL (not on `/mnt/c`, where file I/O is slow), run `npm ci` there, use it for fast targeted tests and builds, and keep one source-of-truth working copy. Commit and push there, then sync another checkout with `git fetch origin main && git reset --hard origin/main`. Leave the final full suite to the main checkout or GitHub `ci`; low-memory WSL may need `NODE_OPTIONS=--max-old-space-size=4096` and `--test-concurrency=2`. Full setup and Windows notes: [docs/fresh-clone.md](docs/fresh-clone.md).

## Closed decisions

- **Terrain work is closed for now.** Commit `3f1e58e3` stays in history only; the current ground model is documented in [docs/heraklion.md](docs/heraklion.md). Do not resume terrain experiments unless the user explicitly asks.
- **This fork is its own Heraklion edition.** Draft upstream PR #417 was closed unmerged; do not reopen it or chase upstream PRs. Upstream improvements arrive through the overlay sync.
- **Public site is solo-only** (`NEXT_PUBLIC_SOLO=1`); `npm run friends` is a separate local multiplayer path. Keep Heraklion first, fork branding/attribution, no social/ad/contact leftovers.
- **Μούτζα is the Greek open-palm insult**, not a wave or "five"; keybinds and shared-file overlay resolvers are described in [docs/fresh-clone.md](docs/fresh-clone.md).

When in doubt: if it should not be visible to a stranger on the internet, do not put it in the repo, an issue, a screenshot, a commit message or a public env variable.
