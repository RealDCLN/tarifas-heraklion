# Upstream sync — overlay model

This fork (`RealDCLN/tarifas-heraklion`, live at <https://tarifas-heraklion.vercel.app>) is its own **Heraklion edition** of `christosporios/tarifas`. It is not a pending contribution to the upstream project and does not chase upstream pull requests.

## Status (2027-01-02): dormant — upstream non-public

On 2027-01-02, between about 15:32 UTC and 20:00 UTC, the upstream repository `christosporios/tarifas` went non-public: its web, API and git endpoints return 404. It was still active until its last public commit `f8efe14` (PR #1392) at 2027-01-02 15:32:23 UTC. Whether it is now private or deleted is not publicly known. Upstream never had a licence file.

- **Last upstream state merged into this fork:** `be8596cd667a123c9de39bfd931d7bdd98535b41` (2026-12-28, merge commit `f8a041a`). Everything in this fork at or before that point is the last sync that landed.
- **The 2027-01-02 15:31 UTC run did not merge anything:** it fetched `f8efe14` (2,190 commits since `be8596c`) and hit unresolved conflicts, so nothing was merged; issue #3 recorded that run. Those post-2026-12-28 commits were public only briefly and come from a now-non-public, unlicensed project, so they are **not** planned for merge into this public repo.
- **The sync is dormant.** `.github/workflows/sync-upstream.yml` is manual (`workflow_dispatch`) only, with no schedule. The sync engine (`tools/fork/sync.mjs`), overlay manifest and resolvers are kept in place but frozen until upstream is reachable again or a deliberate decision is made. Resuming sync is an explicit future decision that needs fresh consideration and permission — do not fetch or merge from the now-dead upstream URL in routine work, and do not modify the sync machinery while it is dormant.
- **`tools/fork/sync.mjs` and the overlay/resolver rules remain valid** if an upstream mirror or archive is available locally (see [Local use](#local-use) below). The rest of this document describes the engine as it stands for that case.
- **Fork network note:** GitHub's "forked from" now points at `Jimimimi/tarifas` because GitHub re-roots the oldest fork when the root repository disappears. That is not the real origin: this fork was created from `christosporios/tarifas`. The repository is being made standalone and is leaving the fork network.

## Status of the old upstream PR

An early draft offered Heraklion upstream as a third city ([PR #417](https://github.com/christosporios/tarifas/pull/417)). It was closed without being merged and without a maintainer comment. The fork continues independently: Heraklion is first here, and Athens and Thessaloniki came along from upstream (last merged state: `be8596c`, 2026-12-28). Upstream changes were welcome whenever they could be auto-merged; Heraklion and fork specifics stay additive or live in small overlay hooks. Since upstream went non-public on 2027-01-02 the overlay sync is dormant, as described above.

Attribution is unchanged and stays in [CREDITS.md](../CREDITS.md): upstream has no licence file, this is a fork, and the original work remains its author's.

## What sync does

The sync lives in three places:

- `.github/workflows/sync-upstream.yml` — manual dispatch only (`workflow_dispatch`); no schedule while upstream is non-public (the old schedule was `23 */2 * * *`). Kept, frozen, until a decision to resume.
- `tools/fork/sync.mjs` — the engine; the same command works locally.
- `tools/fork/overlay.json` + `tools/fork/resolve/*.mjs` — the fork's rules (manifest) and small resolvers for shared files.

When enabled, a run checks out `main`, fetches the latest `upstream/main` from `christosporios/tarifas` (or a local mirror configured in its place), and runs the engine. The engine finds the merge base of `main` and `upstream/main`, builds the next tree from the latest `upstream/main` with `git merge-tree`, and then applies the fork overlay. If the result is clean and every conflict is covered by the manifest or a resolver, the workflow runs the checks, tests and production build; only when all of them pass does it push one merge commit to `main` (Vercel then deploys it). If anything is unresolved, fails a check or fails to build, **nothing is pushed** and the open `upstream-sync` issue is updated in place with the exact files and run link.

### Local use

The sync is dormant while upstream is non-public: `git remote add upstream https://github.com/christosporios/tarifas.git` and `git fetch upstream` will fail now (the URL is not publicly reachable). Run the engine locally **only against a local mirror or archive of upstream**, not the dead public URL.

A fresh clone has only `origin`. If you have a local mirror or archive at some path, point an `upstream` remote (or local ref) at it instead:

```bash
git remote add upstream <path-to-local-upstream-mirror>
git fetch upstream --prune
```

From the repository root:

```bash
node tools/fork/sync.mjs            # dry run: report the next tree and any unresolved files, change nothing
node tools/fork/sync.mjs --apply    # build the merged tree locally for inspection, then test it
```

A local apply produces the same tree the workflow would push, so run the usual checks (`npm run hygiene`, `npm test`, `npm run build`) on it and commit/push `main` normally if it is good. Do not push an unverified or unresolved tree. Fresh-clone setup and Windows/build notes are in [fresh-clone.md](fresh-clone.md).

Resuming any sync (scheduled, manual or local-apply results being merged) is an explicit future decision that needs fresh consideration and permission. Do not plan to merge the post-2026-12-28 upstream commits into this public repo.

## Manifest rules (`tools/fork/overlay.json`)

The manifest is the single list of paths the fork deliberately owns or deletes. After the three-way merge of `upstream/main` into `main`, the engine applies it automatically, so routine upstream edits do not turn into conflicts:

- **`takeMain`** — fork-owned files. The fork's `main` version wins over upstream even when upstream also changed the file. Use this for files that are entirely this fork's edition, logo/branding assets, fork pages and settings, and anything where merging would undo Heraklion-first, solo-site or cleanup work.
- **`keepDeleted`** — files the fork removed on purpose. They stay deleted even if upstream modifies or restores them (for example upstream social, advertising, contact, deploy or local-assistant files removed for this public fork).

If upstream starts touching a new fork-owned file, add it to the manifest in the same batch that gives the fork ownership of it. If a rule is wrong, fix the manifest rather than resolving the same conflict by hand every run.

## Resolver hooks (`tools/fork/resolve/*.mjs`)

A few core files are shared with upstream and changed by both sides: city registries and lists (for example `src/cities/signs.js`, `src/cities/all.js`, `src/cities/load.js`), `next.config.ts`, `package.json` scripts, `src/here/node.js`, `lib/cities.ts`, `lib/city.ts` and `lib/streets.ts`. These cannot be wholesale `takeMain` (upstream's new cities and features must still land) and cannot simply take upstream (the fork's Heraklion-first / open-city logic would be lost).

Each such file has a small resolver module in `tools/fork/resolve/`. A resolver:

- starts from upstream's current version and re-applies only the fork's additive lines or adaptations, or fixes the exact merged content;
- stays short and tied to a real invariant (for example `FIRST = 'heraklion'`, Heraklion entries present in the city lists, `/heraklion` redirecting to `/`, solo-mode pages open), rather than storing a full copy of the file;
- fails loudly (declines to resolve) when upstream's shape changed enough that it cannot apply its rule safely — that becomes a visible unresolved conflict instead of a silently broken merge.

**Adding a resolver:** when a sync reports a conflict in a shared file, prefer one of these in order: (1) make the fork's change additive so no conflict exists; (2) if the whole file is fork-owned, add it to `takeMain` / `keepDeleted`; (3) only if both sides must edit the same file, add `tools/fork/resolve/<file>.mjs` that re-applies the minimal fork rule on top of upstream's version. Test the result end to end; if upstream has genuinely changed the contract, adapt the resolver and the fork code together.

## What the sync preserves

Every sync (when enabled again, or when the engine is run against a local mirror) must keep:

- **Heraklion first** — `FIRST = 'heraklion'`, Heraklion at `/`, Athens at `/athens`, Thessaloniki at `/thessaloniki`, the `/heraklion` redirect.
- **Solo edition** — `NEXT_PUBLIC_SOLO=1` / `SITE_URL` public site: no database, keys, admin or payments; solo pages and static news stay working.
- **Keybinds** — the settings editor, per-browser bindings (`tarifas-keys` in `localStorage`) and live printed key labels stay; `src/ui/keybinds*.js` is fork-owned in `takeMain`, and the shared files it touches (`main.js`, `bits.js`, `hud.js`, `menu.js`, `options.js`, `whole.js`, `tips.js`, `talk.js`, `wireless.js`) have small keybind resolvers in `tools/fork/resolve/` that fail loudly if upstream changes their input handling.
- **Αεροταξί (air taxi)** — the helicopter mode's own modules (`src/game/heli.js` with `src/game/heli.test.js`, `src/heli/view.js` with `src/heli/view.test.js`, and the UI module `src/ui/heli-ui.js`) exist only in this fork, so upstream never conflicts with them; the `heli` keybind action lives in fork-owned `src/ui/keybinds*.js` (`takeMain`). Its hooks in shared files are reapplied by resolvers: `src/main.js` (entering and leaving the mode, key handling and per-frame wiring) by `tools/fork/resolve/main.mjs`, and the static key row in `src/ui/bits.js` by `tools/fork/resolve/bits.mjs`. Both resolvers fail loudly if upstream changes the surrounding shape of those files.
- **Fork identity and cleanup** — Heraklion brand artwork and texts, upstream's social accounts, contact, advertising, sales page and server scripts removed, and upstream's legal pages kept adapted for this fork.
- **Attribution** — [CREDITS.md](../CREDITS.md) and the fork notice in [README.md](../README.md) stay; upstream has no licence file and is credited as the original work.

## How conflicts appear

When the merge-tree result cannot be fully resolved by the manifest and resolvers, the engine exits with the list of unresolved files. Locally the same list is printed by `node tools/fork/sync.mjs`. In the workflow, the open issue labelled `upstream-sync` is created or updated in place (no comment spam on later runs) with:

- the unresolved file paths, and
- a link to the failed run and the upstream commit being synced.

The same issue is updated when the merge resolves cleanly but hygiene, `npm test` or `npm run build` fails. In both cases `main` is left exactly as it was and nothing is deployed. The 2027-01-02 15:31 UTC run failed with unresolved conflicts against `f8efe14` and is recorded in issue #3; nothing was merged. Fix the resolver/manifest or the code on `main`; when sync is resumed, the next run retries from the latest reachable upstream state.

## Branch policy

- `main` is the only branch: locally, on `origin` (`RealDCLN/tarifas-heraklion`) and for this sync. There is no PR branch, no mirror branch and no long-lived sync branch.
- The sync pushes a **merge commit** whose parents are the previous `main` and `upstream/main` — a normal fast-forward push to `main`. It never force-pushes and never rewrites history.
- `upstream` was `christosporios/tarifas`; it is non-public since 2027-01-02, so the public URL no longer works. For local checks only, `upstream` may point at a local mirror/archive and `git fetch upstream main` is enough. The last merged upstream commit is `be8596c` (2026-12-28); the sync is dormant.

## Why no rebase

Rebasing `main` onto `upstream/main` would rewrite every fork commit on every sync, change all commit hashes (forcing a force-push and fighting Vercel and any existing clone), and replay fork commits one by one over upstream's changes — including commits touching the huge tracked map chunks and audio/car assets (`public/heraklion/map`, `public/spoken`, `public/voices`, `public/cars`). That is slow, conflict-prone and risky for binary assets. `git merge-tree` instead performs the three-way merge directly in Git's object database, producing the next tree in one step without checking out or replaying heavy files; the resulting merge commit keeps the previous upstream tip as the merge base for the following run, so each sync only looks at new upstream commits. No rebase, no force-push, no asset churn.

See [AGENTS.md](../AGENTS.md) for the working rules and [heraklion.md](heraklion.md) for the fork's city content.
