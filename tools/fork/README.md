# Fork overlay sync

> **Status note (2027-01-02): dormant.** Upstream `christosporios/tarifas` is no longer publicly reachable (non-public since 2027-01-02; 404 on web, API and git). Its last public commit was `f8efe14` (2027-01-02 15:32 UTC), and it had no licence file. The sync workflow (`.github/workflows/sync-upstream.yml`) is manual `workflow_dispatch` only, with no schedule; the sync engine, overlay manifest and resolvers described below are kept frozen for a possible future sync against a local mirror/archive of upstream. The last upstream state merged into this fork is `be8596cd667a123c9de39bfd931d7bdd98535b41` (2026-12-28, merge `f8a041a`). Do not try to fetch or merge from the `christosporios/tarifas` URL; any local dry run or apply needs a local archive/mirror whose upstream state is `be8596c` or older. GitHub's "forked from" currently points at `Jimimimi/tarifas` because of fork-network re-rooting; the real origin is `christosporios/tarifas`.

This repository is the **Heraklion edition** of tarifas-heraklion, a fork of `christosporios/tarifas` (non-public since 2027-01-02). The draft upstream PR #417 was closed unmerged and is history only; the fork is maintained as its own edition and no longer tries to rebase or manually merge upstream by replaying thousands of map-piece binaries.

`tools/fork/sync.mjs` replaces the manual merge/rebase with a fast, automatic overlay sync built on `git merge-tree`:

1. `git merge-tree --write-tree HEAD <upstream>` computes a candidate merge tree and the list of conflicted paths in memory. Clean auto-merges from git are kept as merged.
2. Each **conflicted** path is settled by `tools/fork/overlay.json` (take the fork version, keep the fork deletion) or by a resolver hook in `tools/fork/resolve/*.mjs`.
3. Resolved paths are written into a temporary index on top of the candidate tree and `git write-tree` produces the final tree. No working tree, index or branch is touched during this computation.
4. With `--apply`, a real merge commit with two parents (`HEAD` and the upstream ref) is created with `git commit-tree`. The current branch ref moves to it and `git read-tree -u --reset HEAD` materializes the tree, leaving a clean working tree ready for tests. Nothing is pushed.

There is no rebase, no cherry-pick, no conflict markers left behind, and no `git merge` replay of large binary files. Dry-run mode keeps every new object in a temporary object store and uses a temporary index, so it leaves the repository's refs, index, working tree and object database untouched.

## Manifest: `tools/fork/overlay.json`

```json
{
  "version": 1,
  "takeMain": ["README.md", "public/icons/**", "app/(game)/page.tsx"],
  "keepDeleted": ["deploy/**", "src/game/follow.test.js"],
  "resolvers": {
    "src/main.js": "tools/fork/resolve/main.mjs"
  }
}
```

- `version` must be `1`.
- `takeMain` is a list of globs for fork-owned files. On conflict the fork keeps the `HEAD` version (blob and file mode); if the path does not exist in `HEAD`, it is removed from the merge.
- `keepDeleted` is a list of globs for files the fork deleted. If the path is absent in `HEAD` (the fork deleted it), it is removed from the merge even when upstream modified it. If the fork still has the path, the `HEAD` version is kept.
- `resolvers` maps an exact repo path to a resolver module path (repo-relative, e.g. `tools/fork/resolve/menu.mjs`).

Glob syntax is path-based: `**` matches anything including `/` (`**/` also matches zero directories), `*` matches within one path segment, and `?` matches one character. Everything else, including parentheses and dots, is literal.

Rules only apply to paths that `git merge-tree` reports as conflicted. Upstream changes that merge cleanly are kept as git merged them. Order of precedence for a conflicted path:

1. `keepDeleted` (remove if the path is absent in `HEAD`, otherwise keep `HEAD`)
2. `takeMain` (keep `HEAD` blob, or remove if absent in `HEAD`)
3. `resolvers[path]` (only if the exact path is listed)
4. otherwise the sync stops with exit code 2 and lists the path as unresolved; nothing is committed or changed.

## Resolver modules

A resolver is a dependency-free ESM module whose default export takes one object and returns the merged file content:

```js
// tools/fork/resolve/example.mjs
export default function resolve({ path, base, ours, theirs }) {
  // path: repo path, e.g. "src/main.js"
  // base: merge-base version as a UTF-8 string ('' if absent)
  // ours: fork HEAD version as a UTF-8 string ('' if absent)
  // theirs: upstream version as a UTF-8 string ('' if absent)
  // Return a string (or Buffer for binary) for the merged file,
  // or null / undefined if this conflict cannot be resolved automatically.
  return theirs;
}
```

- Inputs are UTF-8 strings. A side that does not have the file at that path passes `''`.
- Return a `string` (stored as UTF-8) or a `Buffer` to resolve. The file mode comes from the upstream side, or the fork side if upstream deleted the file.
- Return `null`/`undefined`, return anything else, throw, or fail to load, and the path stays unresolved with the reason shown in the report (a missing resolver file is reported explicitly).
- Resolvers are only called for conflicted paths, and they always take precedence over merge-tree's conflicted content. Keep them pure and deterministic: same `base`/`ours`/`theirs` inputs should produce the same output.
- Resolver modules are loaded with a dynamic `import()` from the target repository, so relative helper imports next to them work.

To add a resolver:

1. Create `tools/fork/resolve/<name>.mjs` exporting a default function as above.
2. Add `"<repo path>": "tools/fork/resolve/<name>.mjs"` to `resolvers` in `tools/fork/overlay.json`.
3. Run the dry-run sync (below) and check that the path appears under "Resolved automatically" with the resolver named, and that no unresolved paths remain.
4. If the resolver depends on specific `ours`/`theirs` shapes, add focused test cases that import the resolver directly and call it with small fixtures.

## Local CLI

The workflow is dormant (see the status note above). The CLI itself is unchanged and still works against any upstream ref that exists locally, for example a local archive/mirror of upstream at `be8596c` or older.

```sh
node tools/fork/sync.mjs --help
node tools/fork/sync.mjs                       # dry run against upstream/main
node tools/fork/sync.mjs --upstream upstream/main --report /tmp/fork-sync-report.md
node tools/fork/sync.mjs --repo ../other-checkout --upstream upstream/main
node tools/fork/sync.mjs --upstream <local-mirror-ref>   # e.g. a local archive/mirror at be8596c or older
node tools/fork/sync.mjs --apply               # create the merge commit and update the working tree
```

`upstream/main` is whatever the local `upstream` remote last fetched. Upstream (`christosporios/tarifas`) is non-public since 2027-01-02, so the old `git fetch upstream main` only makes sense when `upstream` points at a local mirror/archive (with upstream state at `be8596c` or older); otherwise pass `--upstream <sha>` of a locally available upstream commit.

Options:

| Option | Meaning |
| --- | --- |
| `--upstream <ref>` | Upstream ref to merge (default `upstream/main`). It must exist locally. Upstream (`christosporios/tarifas`) is non-public since 2027-01-02, so fetch first only from a local mirror/archive (e.g. `git fetch upstream main` with `upstream` pointing at that mirror/archive), or pass a commit already present locally (see the status note at the top). |
| `--repo <dir>` | Repository to operate on (default: current directory). |
| `--apply` | Create the merge commit, move the current branch and update the index/working tree. Default is dry-run. |
| `--report <file>` | Write a human-readable report (header, resolved paths, unresolved paths grouped by reason, or the merged summary). |
| `--help`, `-h` | Show usage. |

Behavior details:

- **Up to date**: if the upstream ref is already an ancestor of `HEAD`, it prints `state=uptodate` and exits 0 without creating a commit (even with `--apply`).
- **Dry run** (default): computes merge-tree, rules, resolver calls, the final tree, and prints `state=ready` (exit 0) or `state=conflict` (exit 2). It does not modify refs, index, working tree or the repository object database, and works even when the working tree is dirty.
- **Apply**: requires a clean tracked working tree (`git status --porcelain --untracked-files=no` empty; untracked and ignored files are allowed). It also refuses if an untracked file would be overwritten by the merge. It resolves every conflict, builds the final tree, creates the commit

  ```text
  Merge upstream/main (<upstream short sha>) into main (fork overlay)
  ```

  with parents `HEAD` and the upstream commit, moves the current branch with `git update-ref HEAD <new> <old>`, then runs `git read-tree -u --reset HEAD` and verifies the tree is clean. It prints `state=merged` and exits 0. If conflicts remain it prints `state=conflict`, exits 2, and leaves the branch, index and working tree untouched. It never pushes.
- **Errors** (missing ref, missing/invalid manifest, dirty working tree on `--apply`, git failure) print `sync: ...`, write an error report if `--report` was given, print `state=error`, and exit 1.

State lines on stdout (`state=uptodate`, `state=ready`, `state=merged`, `state=conflict`, `state=error`) are stable markers for CI; the other lines are a concise human summary.

## Workflow: `.github/workflows/sync-upstream.yml`

- **Dormant since 2027-01-02: manual `workflow_dispatch` only, no schedule.** The old two-hourly schedule (`23 */2 * * *`) was removed because upstream `christosporios/tarifas` is no longer publicly reachable (non-public since 2027-01-02, 404). It keeps a single non-cancelling `sync-upstream` concurrency group, `contents: write` and `issues: write`, on `ubuntu-latest` with a 45 minute timeout, and is kept for a future deliberate resumption against a reachable mirror/archive.
- When dispatched, checks out `main` (depth 100), adds the upstream remote, checks that upstream is reachable and fetches `upstream/main` (depth 100); if upstream is unreachable it fails early with `state=unreachable` and leaves `upstream-sync` issues untouched. Otherwise it deepens both sides until a merge base exists (falling back to unshallow). Node 24 with npm cache.
- Runs `node tools/fork/sync.mjs --upstream upstream/main --apply --report /tmp/report.md` and compares `HEAD` before/after: exit 0 with a new `HEAD` means `merged`, exit 0 with the same `HEAD` means `uptodate`, anything else is `conflict` (a fallback report is written from the sync log if the script did not produce one).
- Only when `merged`: runs hygiene (`node tools/check-public.mjs`), `npm ci`, `npm test` and `npm run build` with `NEXT_PUBLIC_SOLO=1`, `SITE_URL=https://tarifas-heraklion.vercel.app`, `NEXT_TELEMETRY_DISABLED=1` (log in `/tmp/build.log`), then pushes `git push origin HEAD:main`. The commit's first parent is the previous `origin/main`, so the push is a fast-forward.
- On unresolved conflicts, a failed check/build, or a failed push, nothing is pushed or deployed; the workflow opens or updates in place the open issue labelled `upstream-sync` with the run link, upstream commit, report or log tail, and a note that the fork stays unchanged.

## Testing safely

- Syntax check: `node --check tools/fork/sync.mjs`.
- Manifest JSON check: `node -e "JSON.parse(require('fs').readFileSync('tools/fork/overlay.json','utf8'))"`.
- Dry-run on the real repository (never mutates anything): `node tools/fork/sync.mjs --upstream upstream/main --report /tmp/fork-sync-report.md`. Because upstream is non-public since 2027-01-02, this needs a local ref from a local archive/mirror of upstream at `be8596c` or older (or pass that commit with `--upstream <sha>`); without one it stops with `Upstream ref not found`. Look at the summary and the report: `takeMain`/`keepDeleted` paths should be resolved by rules, resolver paths by `tools/fork/resolve/*.mjs`, and any remaining unresolved paths should be explained by category.
- End-to-end mechanics without touching `main`: create a throwaway git repository outside the repository (for example under `%TEMP%` on Windows or `/tmp` on Linux) with a `tools/fork/` copy, branches/remotes for "upstream" and "fork", and run the script there with `--repo <temp dir>` in dry-run and `--apply` modes. Check that `--apply` creates a commit with two parents, leaves `git status` clean and changes nothing when conflicts are unresolved.
- Do not run `--apply` on a working tree you are not ready to commit to, and never run it to "test" on `main` with uncommitted work. `--apply` needs `user.name`/`user.email` configured for `git commit-tree`.

When the dry-run reports unresolved conflicts, either add a rule or resolver as described above, or resolve the conflict by hand in a normal git merge and then teach `tools/fork/overlay.json` / the resolver so the next automated sync handles it. Keep resolver files and this manifest free of private paths, credentials or generated data: they live in a public repository.
