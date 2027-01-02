#!/usr/bin/env node
// Fork overlay sync engine for the Heraklion edition.
//
// Instead of a manual merge or rebase, this asks `git merge-tree --write-tree` for a candidate merge tree,
// then settles conflicted paths with the rules and resolver hooks in tools/fork/overlay.json. The result is
// applied as a real two-parent merge commit (HEAD + upstream ref) with no rebase and no file replay.
//
// Default mode is a dry run: it computes everything in a temporary object store and temporary index, so the
// repository's refs, index, working tree and object database are left untouched. Use --apply to commit.
//
// No dependencies. Node 24+, ESM, Windows/Linux.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_UPSTREAM = 'upstream/main';
const MANIFEST_REL = 'tools/fork/overlay.json';
const MAX_BUFFER = 512 * 1024 * 1024;

class SyncError extends Error {}

function usageText() {
  return `Usage: node tools/fork/sync.mjs [options]

Merge an upstream ref into the current branch with git merge-tree, resolving conflicts through the
fork overlay manifest (tools/fork/overlay.json) and its resolver hooks (tools/fork/resolve/*.mjs).

Options:
  --upstream <ref>   Upstream ref to merge (default: ${DEFAULT_UPSTREAM})
  --repo <dir>       Repository to operate on (default: current directory)
  --apply            Create the merge commit and update the branch and working tree
                     (default: dry-run, nothing in the repository is modified)
  --report <file>    Write a human-readable report to <file>
  -h, --help         Show this help

Exit codes:
  0  up to date, dry-run ready, or merged
  2  unresolved conflicts (nothing was committed or changed)
  1  error (bad ref, dirty working tree, invalid manifest, git failure)

The manifest lists:
  takeMain     globs whose conflicted paths keep the HEAD (fork) version; removed if absent in HEAD
  keepDeleted  globs for files the fork deleted; removed from the merge if absent in HEAD (else keep HEAD)
  resolvers    map of repo path -> resolver module (export default ({ path, base, ours, theirs }) => string | Buffer | null)

Rules only touch conflicted paths. Clean auto-merges from git are kept as merged.`;
}

export function parseArgs(argv) {
  const options = {
    upstream: DEFAULT_UPSTREAM,
    repo: process.cwd(),
    apply: false,
    report: null,
    help: false,
  };
  const takeValue = (name, inline, index) => {
    if (inline !== undefined) {
      if (inline === '') throw new SyncError(`Missing value for ${name}`);
      return { value: inline, next: index };
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new SyncError(`Missing value for ${name}`);
    return { value, next: index + 1 };
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--apply') {
      options.apply = true;
      continue;
    }
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);
    if (name === '--upstream' || name === '--repo' || name === '--report') {
      const { value, next } = takeValue(name, inline, i);
      i = next;
      if (name === '--upstream') options.upstream = value;
      else if (name === '--repo') options.repo = value;
      else options.report = value;
      continue;
    }
    throw new SyncError(`Unknown argument: ${arg} (try --help)`);
  }
  return options;
}

export function globToRegExp(glob) {
  const pattern = String(glob).replaceAll('\\', '/').replace(/^\.\//, '');
  let source = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        i++;
        if (pattern[i + 1] === '/') {
          i++;
          source += '(?:.*/)?';
        } else {
          source += '.*';
        }
      } else {
        source += '[^/]*';
      }
    } else if (ch === '?') {
      source += '[^/]';
    } else {
      source += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`);
}

export function matchGlob(pattern, filePath) {
  return globToRegExp(pattern).test(String(filePath).replaceAll('\\', '/'));
}

export function loadManifest(file, displayName = MANIFEST_REL) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    throw new SyncError(`Cannot read overlay manifest ${displayName}: ${err.code ?? err.message}`);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    throw new SyncError(`Invalid JSON in overlay manifest ${displayName}: ${err.message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new SyncError(`Overlay manifest ${displayName} must be a JSON object`);
  }
  if (data.version !== 1) {
    throw new SyncError(`Unsupported overlay manifest version ${JSON.stringify(data.version)} in ${displayName} (expected 1)`);
  }
  const cleanPath = (value) => String(value).replaceAll('\\', '/').replace(/^\.\//, '');
  const readGlobs = (name) => {
    const list = data[name] ?? [];
    if (!Array.isArray(list) || list.some((item) => typeof item !== 'string' || item.trim() === '')) {
      throw new SyncError(`Overlay manifest "${name}" in ${displayName} must be an array of non-empty glob strings`);
    }
    return list.map((item) => cleanPath(item.trim()));
  };
  const takeMain = readGlobs('takeMain');
  const keepDeleted = readGlobs('keepDeleted');
  const rawResolvers = data.resolvers ?? {};
  if (!rawResolvers || typeof rawResolvers !== 'object' || Array.isArray(rawResolvers)) {
    throw new SyncError(`Overlay manifest "resolvers" in ${displayName} must be an object mapping repo paths to resolver modules`);
  }
  const resolvers = {};
  for (const [key, value] of Object.entries(rawResolvers)) {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new SyncError(`Overlay manifest resolver for "${key}" in ${displayName} must be a non-empty module path`);
    }
    resolvers[cleanPath(key.trim())] = cleanPath(value.trim());
  }
  return { version: 1, takeMain, keepDeleted, resolvers };
}

export function parseMergeTreeOutput(output, { z = true, nameOnly = true } = {}) {
  const paths = [];
  const seen = new Set();
  // With -z git never quotes paths; without -z it C-quotes unusual characters.
  const add = (rawPath) => {
    const p = z ? rawPath : unquoteGitPath(rawPath);
    if (!p || seen.has(p)) return;
    seen.add(p);
    paths.push(p);
  };
  if (z) {
    const tokens = output.toString('utf8').split('\0');
    const tree = (tokens.shift() ?? '').trim();
    for (const token of tokens) {
      if (token === '') break; // end of the conflict section (messages may follow)
      if (nameOnly) {
        add(token);
      } else {
        const tab = token.indexOf('\t');
        if (tab !== -1) add(token.slice(tab + 1));
      }
    }
    return { tree, paths };
  }
  const lines = output.toString('utf8').split('\n');
  const tree = (lines.shift() ?? '').trim();
  for (const line of lines) {
    if (line === '') break; // blank line separates conflicts from informational messages
    if (nameOnly) {
      add(line);
    } else {
      const tab = line.indexOf('\t');
      if (tab !== -1) add(line.slice(tab + 1));
    }
  }
  return { tree, paths };
}

function unquoteGitPath(value) {
  if (!value.startsWith('"') || !value.endsWith('"') || value.length < 2) return value;
  const body = value.slice(1, -1);
  const bytes = [];
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch !== '\\') {
      bytes.push(...Buffer.from(ch, 'utf8'));
      continue;
    }
    const next = body[++i];
    if (next === undefined) break;
    if (/[0-7]/.test(next)) {
      const oct = next + (body[++i] ?? '') + (body[++i] ?? '');
      bytes.push(parseInt(oct, 8));
    } else {
      const map = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 };
      bytes.push(map[next] ?? next.charCodeAt(0));
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

function createGit(repoRoot, baseEnv) {
  return function git(args, opts = {}) {
    const res = spawnSync('git', ['-C', repoRoot, ...args], {
      env: opts.env ?? baseEnv,
      input: opts.input,
      encoding: opts.encoding === undefined ? null : opts.encoding,
      maxBuffer: opts.maxBuffer ?? MAX_BUFFER,
      windowsHide: true,
    });
    if (res.error) throw new SyncError(`Could not run git: ${res.error.message}`);
    return res;
  };
}

function mustGit(git, args, opts = {}) {
  const res = git(args, opts);
  if (res.status !== 0) {
    const detail = String(res.stderr ?? '').trim();
    throw new SyncError(`git ${args[0]} failed${detail ? `: ${detail}` : ` (exit ${res.status})`}`);
  }
  return res;
}

function entryAtPath(git, rev, repoPath) {
  const res = git(['--literal-pathspecs', 'ls-tree', '--full-tree', '-z', rev, '--', repoPath], { encoding: 'utf8' });
  if (res.status !== 0) {
    throw new SyncError(`git ls-tree ${rev} failed: ${String(res.stderr ?? '').trim()}`);
  }
  const token = res.stdout.split('\0').find(Boolean);
  if (!token) return null;
  const tab = token.indexOf('\t');
  if (tab === -1) return null;
  const [mode, type, oid] = token.slice(0, tab).split(' ');
  const foundPath = token.slice(tab + 1);
  if (foundPath !== repoPath) return null;
  return { mode, type, oid };
}

function runMergeTree(git, upstreamOid, env) {
  // Preferred form: NUL-separated, names only, no informational messages.
  // The fallbacks cover older git builds that lack --no-messages, -z, or --name-only.
  const attempts = [
    { args: ['merge-tree', '--write-tree', '--name-only', '-z', '--no-messages', 'HEAD', upstreamOid], z: true, nameOnly: true },
    { args: ['merge-tree', '--write-tree', '--name-only', '-z', 'HEAD', upstreamOid], z: true, nameOnly: true },
    { args: ['merge-tree', '--write-tree', '-z', '--no-messages', 'HEAD', upstreamOid], z: true, nameOnly: false },
    { args: ['merge-tree', '--write-tree', '--name-only', '--no-messages', 'HEAD', upstreamOid], z: false, nameOnly: true },
    { args: ['merge-tree', '--write-tree', '--no-messages', 'HEAD', upstreamOid], z: false, nameOnly: false },
    { args: ['merge-tree', '--write-tree', '-z', 'HEAD', upstreamOid], z: true, nameOnly: false },
    { args: ['merge-tree', '--write-tree', 'HEAD', upstreamOid], z: false, nameOnly: false },
  ];
  let lastError = '';
  for (const attempt of attempts) {
    const res = git(attempt.args, { env });
    const stderr = (res.stderr ? res.stderr.toString('utf8') : '').trim();
    if (res.status === 0 || res.status === 1) {
      const parsed = parseMergeTreeOutput(res.stdout, attempt);
      if (!/^[0-9a-f]{40,64}$/.test(parsed.tree)) {
        lastError = `unexpected merge-tree output: ${stderr || res.stdout.toString('utf8').slice(0, 200)}`;
        continue;
      }
      if (res.status === 1 && parsed.paths.length === 0) {
        throw new SyncError(`git merge-tree reported conflicts but no conflicted paths could be parsed${stderr ? `: ${stderr}` : ''}`);
      }
      return { tree: parsed.tree, paths: parsed.paths };
    }
    // Status 129 / usage errors mean git rejected an option; retry with a simpler form.
    if (res.status === 129 || /unknown option|usage: git merge-tree|unrecognized|not a valid option/i.test(stderr)) {
      lastError = stderr || `exit ${res.status}`;
      continue;
    }
    throw new SyncError(`git merge-tree failed${stderr ? `: ${stderr}` : ` (exit ${res.status})`}`);
  }
  throw new SyncError(`git merge-tree failed (options not supported?): ${lastError}`);
}

function sanitizeText(text, repoRoot) {
  let out = String(text ?? '');
  if (repoRoot) {
    out = out.replaceAll(repoRoot, '<repo>').replaceAll(repoRoot.replaceAll('/', '\\'), '<repo>');
  }
  out = out.replace(/\s+/g, ' ').trim();
  return out.length > 500 ? `${out.slice(0, 497)}...` : out;
}

function summarizeResolved(resolved) {
  const counts = { takeMain: 0, keepDeleted: 0, resolver: 0 };
  for (const item of resolved) {
    if (Object.hasOwn(counts, item.by)) counts[item.by]++;
  }
  return counts;
}

function countsText(resolved) {
  const c = summarizeResolved(resolved);
  const parts = [];
  if (c.takeMain) parts.push(`takeMain ${c.takeMain}`);
  if (c.keepDeleted) parts.push(`keepDeleted ${c.keepDeleted}`);
  if (c.resolver) parts.push(`resolver ${c.resolver}`);
  return parts.length ? parts.join(', ') : 'none';
}

const CATEGORY_LABELS = {
  'no-rule': 'No rule or resolver',
  'resolver-missing': 'Resolver file missing',
  'resolver-null': 'Resolver returned nothing',
  'resolver-invalid': 'Resolver returned an unsupported value',
  'resolver-error': 'Resolver failed',
};
const CATEGORY_ORDER = ['no-rule', 'resolver-missing', 'resolver-null', 'resolver-invalid', 'resolver-error'];

function reportHeader(ctx) {
  return [
    `- Upstream: \`${ctx.upstreamRef}\` \`${ctx.upstreamOid}\` (${ctx.upstreamCommits} new commit(s))`,
    `- Fork branch: \`${ctx.branchLabel}\` at \`${ctx.headOid}\``,
    `- Merge base: \`${ctx.mergeBase}\``,
    `- Mode: ${ctx.mode}`,
  ];
}

function resolvedSection(resolved) {
  const lines = [`## Resolved automatically (${resolved.length})`, ''];
  if (!resolved.length) {
    lines.push('None.', '');
    return lines.join('\n');
  }
  for (const item of resolved) {
    let how;
    if (item.by === 'takeMain') how = 'takeMain (kept the HEAD version)';
    else if (item.by === 'keepDeleted') how = 'keepDeleted (removed from the merge)';
    else how = `resolver \`${item.resolver}\``;
    lines.push(`- \`${item.path}\` - ${how}${item.note ? `; ${item.note}` : ''}`);
  }
  lines.push('');
  return lines.join('\n');
}

function unresolvedSection(unresolved) {
  const groups = new Map();
  for (const item of unresolved) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  const lines = [`## Unresolved (${unresolved.length})`, ''];
  for (const category of CATEGORY_ORDER) {
    const items = groups.get(category);
    if (!items?.length) continue;
    lines.push(`### ${CATEGORY_LABELS[category] ?? category} (${items.length})`, '');
    for (const item of items) {
      lines.push(category === 'no-rule' ? `- \`${item.path}\`` : `- \`${item.path}\` - ${item.reason}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function conflictReport(ctx) {
  return [
    '# Upstream sync report: conflicts need attention',
    '',
    ...reportHeader(ctx),
    `- Candidate tree: \`${ctx.candidateTree}\``,
    '',
    'The fork is unchanged: no merge commit was created and the branch, index and working tree were not modified.',
    '',
    'To fix the unresolved paths, either:',
    '- add a path or glob to `takeMain` or `keepDeleted` in `tools/fork/overlay.json` (fork-owned conflicts), or',
    '- add or fix a resolver in `tools/fork/overlay.json` and `tools/fork/resolve/`,',
    'then run `node tools/fork/sync.mjs --upstream ' + ctx.upstreamRef + '` again to check.',
    '',
    resolvedSection(ctx.resolved),
    unresolvedSection(ctx.unresolved),
  ].join('\n');
}

function summaryStats(ctx) {
  const c = summarizeResolved(ctx.resolved);
  return [
    `- Auto-merged upstream files: ${ctx.autoMerged}`,
    `- Conflicts resolved by rules/resolvers: ${ctx.resolved.length} (takeMain ${c.takeMain}, keepDeleted ${c.keepDeleted}, resolver ${c.resolver})`,
    `- Files changed from fork HEAD: ${ctx.changed.length}`,
  ];
}

function readyReport(ctx) {
  return [
    '# Upstream sync report: ready to merge (dry run)',
    '',
    ...reportHeader(ctx),
    `- Final tree: \`${ctx.finalTree}\``,
    ...summaryStats(ctx),
    '',
    'Dry run only: nothing in the repository was modified. Re-run with `--apply` to create the merge commit.',
    '',
    resolvedSection(ctx.resolved),
  ].join('\n');
}

function mergedReport(ctx) {
  return [
    '# Upstream sync report: merged',
    '',
    ...reportHeader(ctx),
    `- Merge commit: \`${ctx.newCommit}\``,
    `- Message: \`${ctx.message}\``,
    `- Parents: \`${ctx.headOid}\` (fork HEAD before sync), \`${ctx.upstreamOid}\` (\`${ctx.upstreamRef}\`)`,
    `- Final tree: \`${ctx.finalTree}\``,
    ...summaryStats(ctx),
    '',
    '`sync.mjs` does not push. The workflow runs hygiene, tests and the production solo build, and pushes to `main` only if they pass.',
    '',
    resolvedSection(ctx.resolved),
  ].join('\n');
}

function uptodateReport(ctx) {
  return [
    '# Upstream sync report: up to date',
    '',
    `\`${ctx.upstreamRef}\` (\`${ctx.upstreamOid}\`) is already an ancestor of \`${ctx.branchLabel}\` (\`${ctx.headOid}\`). Nothing to do.`,
    '',
  ].join('\n');
}

function errorReport(options, message, repoRoot) {
  return [
    '# Upstream sync report: error',
    '',
    `- Mode: ${options.apply ? 'apply' : 'dry-run'}`,
    `- Upstream: \`${options.upstream}\``,
    '',
    'The sync did not run to completion:',
    '',
    '```',
    sanitizeText(message, repoRoot),
    '```',
    '',
    'No merge commit was created and nothing was pushed.',
    '',
  ].join('\n');
}

function printComputeSummary(ctx) {
  console.log(`upstream: ${ctx.upstreamRef} -> ${ctx.upstreamOid} (${ctx.upstreamCommits} new commit(s))`);
  console.log(`branch: ${ctx.branchLabel} @ ${ctx.headOid}`);
  console.log(`merge-base: ${ctx.mergeBase}`);
  console.log(`mode: ${ctx.mode}`);
  console.log(`merge-tree: candidate tree ${ctx.candidateTree}, ${ctx.conflicts.length} conflicted path(s)`);
  console.log(`resolved: ${ctx.resolved.length} (${countsText(ctx.resolved)})`);
  console.log(`auto-merged: ${ctx.autoMerged} upstream file(s) merged cleanly`);
}

function findUntrackedCollisions(git, changed) {
  if (!changed.length) return [];
  const status = mustGit(git, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { encoding: 'utf8' }).stdout;
  const tokens = status.split('\0');
  const untracked = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;
    if (token.startsWith('?? ')) {
      untracked.push(token.slice(3));
    } else if (token.length > 3 && (token[0] === 'R' || token[0] === 'C' || token[1] === 'R' || token[1] === 'C')) {
      i++; // rename/copy entries carry the source path as the next token
    }
  }
  if (!untracked.length) return [];
  const untrackedSet = new Set(untracked);
  const collisions = new Set();
  for (const p of changed) {
    if (untrackedSet.has(p)) {
      collisions.add(p);
      continue;
    }
    const parts = p.split('/');
    for (let i = 1; i < parts.length; i++) {
      const dir = parts.slice(0, i).join('/');
      if (untrackedSet.has(dir)) {
        collisions.add(dir);
        break;
      }
    }
    for (const u of untracked) {
      if (u.startsWith(`${p}/`)) collisions.add(u);
    }
  }
  return [...collisions];
}

async function sync(options, writeReport) {
  const repoArg = path.resolve(process.cwd(), options.repo);
  const probe = spawnSync('git', ['-C', repoArg, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', windowsHide: true });
  if (probe.error) throw new SyncError(`Could not run git: ${probe.error.message}`);
  if (probe.status !== 0) {
    const detail = String(probe.stderr ?? '').trim();
    throw new SyncError(`Not a git repository: ${options.repo}${detail ? ` (${detail})` : ''}`);
  }
  const repoRoot = probe.stdout.trim();
  const baseEnv = { ...process.env };
  const git = createGit(repoRoot, baseEnv);
  const sanitize = (text) => sanitizeText(text, repoRoot);

  const manifest = loadManifest(path.join(repoRoot, MANIFEST_REL), MANIFEST_REL);
  const takeMainRes = manifest.takeMain.map(globToRegExp);
  const keepDeletedRes = manifest.keepDeleted.map(globToRegExp);

  const upstreamRef = options.upstream;
  const upRes = git(['rev-parse', '--verify', '--quiet', `${upstreamRef}^{commit}`], { encoding: 'utf8' });
  if (upRes.status !== 0 || !upRes.stdout.trim()) {
    throw new SyncError(
      `Upstream ref not found: ${upstreamRef}. Fetch it first, for example: git fetch upstream main ` +
        '(upstream christosporios/tarifas has been non-public since 2027-01-02, so only fetch from a local mirror/archive if you have one, or pass a locally available commit with --upstream <ref>; see tools/fork/README.md)',
    );
  }
  const upstreamOid = upRes.stdout.trim();

  const headRes = git(['rev-parse', '--verify', 'HEAD^{commit}'], { encoding: 'utf8' });
  if (headRes.status !== 0) throw new SyncError(`Cannot resolve HEAD in ${repoArg}`);
  const headOid = headRes.stdout.trim();

  const branchRes = git(['symbolic-ref', '--quiet', '--short', 'HEAD'], { encoding: 'utf8' });
  const branch = branchRes.status === 0 ? branchRes.stdout.trim() : null;
  const branchLabel = branch || 'HEAD';
  const shortUpstream = mustGit(git, ['rev-parse', '--short', upstreamOid], { encoding: 'utf8' }).stdout.trim();
  const modeLabel = options.apply ? 'apply' : 'dry-run';

  const ancestor = git(['merge-base', '--is-ancestor', upstreamOid, 'HEAD']);
  if (ancestor.status === 0) {
    const ctx = { upstreamRef, upstreamOid, headOid, branchLabel };
    writeReport(uptodateReport(ctx));
    console.log(`upstream: ${upstreamRef} ${upstreamOid} (already an ancestor of HEAD)`);
    console.log(`branch: ${branchLabel} @ ${headOid}`);
    console.log('state=uptodate');
    console.log(`Up to date: ${upstreamRef} is already merged into ${branchLabel}. Nothing to do.`);
    return 0;
  }
  if (ancestor.status !== 1) {
    throw new SyncError(`git merge-base --is-ancestor failed: ${String(ancestor.stderr ?? '').trim()}`);
  }

  if (options.apply) {
    const dirty = mustGit(git, ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).stdout;
    if (dirty.trim() !== '') {
      throw new SyncError('Working tree has uncommitted tracked changes; commit or stash them before running with --apply.');
    }
  }

  const mbRes = git(['merge-base', 'HEAD', upstreamOid], { encoding: 'utf8' });
  if (mbRes.status !== 0 || !mbRes.stdout.trim()) {
    const detail = String(mbRes.stderr ?? '').trim();
    throw new SyncError(`No common ancestor between HEAD and ${upstreamRef}${detail ? `: ${detail}` : ''}`);
  }
  const mergeBase = mbRes.stdout.trim().split('\n')[0].trim();

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-sync-'));
  try {
    const tempIndex = path.join(tmpRoot, 'index');
    let objectEnv = baseEnv;
    if (!options.apply) {
      // Dry run: write every new object (merge-tree blobs/trees, resolver blobs, final tree) to a temporary
      // object store that borrows the repository's objects as an alternate. The repository's own object
      // database, index, refs and working tree are never written to.
      const tempObjects = path.join(tmpRoot, 'objects');
      fs.mkdirSync(tempObjects);
      const rawObjects = mustGit(git, ['rev-parse', '--git-path', 'objects'], { encoding: 'utf8' }).stdout.trim();
      const repoObjects = path.resolve(repoRoot, rawObjects);
      objectEnv = {
        ...baseEnv,
        GIT_OBJECT_DIRECTORY: tempObjects,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: repoObjects,
        GIT_OPTIONAL_LOCKS: '0',
      };
    }

    const upstreamCommits = Number(mustGit(git, ['rev-list', '--count', `HEAD..${upstreamOid}`], { encoding: 'utf8' }).stdout.trim() || 0);
    const { tree: candidateTree, paths: conflicts } = runMergeTree(git, upstreamOid, objectEnv);

    const entryAt = (rev, p) => entryAtPath(git, rev, p);
    const readTextAt = (rev, p) => {
      const entry = entryAt(rev, p);
      if (!entry || entry.type !== 'blob') return null;
      const res = git(['cat-file', 'blob', entry.oid], { env: objectEnv });
      if (res.status !== 0) throw new SyncError(`git cat-file blob ${entry.oid} failed: ${String(res.stderr ?? '').trim()}`);
      return res.stdout.toString('utf8');
    };

    const resolved = [];
    const unresolved = [];
    const overrides = [];

    for (const p of conflicts) {
      const ours = entryAt('HEAD', p);
      const theirs = entryAt(upstreamOid, p);

      if (keepDeletedRes.some((re) => re.test(p))) {
        if (!ours) {
          overrides.push({ path: p, remove: true });
          resolved.push({ path: p, by: 'keepDeleted' });
        } else if (ours.type === 'blob') {
          overrides.push({ path: p, mode: ours.mode, oid: ours.oid });
          resolved.push({ path: p, by: 'takeMain', note: 'listed in keepDeleted but still present in HEAD; kept the HEAD version' });
        } else {
          overrides.push({ path: p, remove: true });
          resolved.push({ path: p, by: 'keepDeleted' });
        }
        continue;
      }

      if (takeMainRes.some((re) => re.test(p))) {
        if (ours && ours.type === 'blob') {
          overrides.push({ path: p, mode: ours.mode, oid: ours.oid });
          resolved.push({ path: p, by: 'takeMain' });
        } else {
          overrides.push({ path: p, remove: true });
          resolved.push({ path: p, by: 'takeMain', note: 'absent in HEAD; removed from the merge' });
        }
        continue;
      }

      if (Object.hasOwn(manifest.resolvers, p)) {
        const resolverRel = manifest.resolvers[p];
        const resolverAbs = path.resolve(repoRoot, resolverRel);
        try {
          if (!fs.existsSync(resolverAbs)) {
            unresolved.push({ path: p, category: 'resolver-missing', reason: `resolver file missing: ${resolverRel}` });
            continue;
          }
          let mod;
          try {
            mod = await import(pathToFileURL(resolverAbs).href);
          } catch (err) {
            unresolved.push({ path: p, category: 'resolver-error', reason: `could not import resolver ${resolverRel}: ${sanitize(err?.message ?? String(err))}` });
            continue;
          }
          const fn = mod.default ?? mod.resolve;
          if (typeof fn !== 'function') {
            unresolved.push({ path: p, category: 'resolver-error', reason: `resolver ${resolverRel} has no default export function` });
            continue;
          }
          const base = readTextAt(mergeBase, p) ?? '';
          const oursText = readTextAt('HEAD', p) ?? '';
          const theirsText = readTextAt(upstreamOid, p) ?? '';
          const result = await fn({ path: p, base, ours: oursText, theirs: theirsText });
          if (result === null || result === undefined) {
            unresolved.push({ path: p, category: 'resolver-null', reason: `resolver ${resolverRel} returned ${result === null ? 'null' : 'undefined'}` });
            continue;
          }
          let buf;
          if (Buffer.isBuffer(result)) {
            buf = result;
          } else if (typeof result === 'string') {
            buf = Buffer.from(result, 'utf8');
          } else {
            unresolved.push({ path: p, category: 'resolver-invalid', reason: `resolver ${resolverRel} returned ${typeof result}; expected string, Buffer or null` });
            continue;
          }
          const hashed = git(['hash-object', '-w', '--stdin'], { env: objectEnv, input: buf, encoding: 'utf8' });
          if (hashed.status !== 0) throw new Error(`git hash-object failed: ${String(hashed.stderr ?? '').trim()}`);
          const oid = hashed.stdout.trim();
          const mode = theirs && theirs.type === 'blob' ? theirs.mode : ours && ours.type === 'blob' ? ours.mode : '100644';
          overrides.push({ path: p, mode, oid });
          resolved.push({ path: p, by: 'resolver', resolver: resolverRel });
        } catch (err) {
          unresolved.push({ path: p, category: 'resolver-error', reason: `resolver ${resolverRel} failed: ${sanitize(err?.message ?? String(err))}` });
        }
        continue;
      }

      unresolved.push({ path: p, category: 'no-rule', reason: 'no takeMain/keepDeleted rule and no resolver for this path' });
    }

    const upstreamChanged = mustGit(git, ['diff-tree', '--no-renames', '-r', '--name-only', '-z', mergeBase, upstreamOid], {
      env: objectEnv,
      encoding: 'utf8',
    })
      .stdout.split('\0')
      .filter(Boolean);
    const conflictSet = new Set(conflicts);
    const autoMerged = upstreamChanged.filter((p) => !conflictSet.has(p)).length;

    const ctx = {
      upstreamRef,
      upstreamOid,
      upstreamCommits,
      headOid,
      branchLabel,
      mergeBase,
      candidateTree,
      conflicts,
      resolved,
      unresolved,
      autoMerged,
      mode: modeLabel,
    };

    if (unresolved.length) {
      writeReport(conflictReport(ctx));
      printComputeSummary(ctx);
      console.log(`unresolved: ${unresolved.length}`);
      for (const item of unresolved) console.log(`  - ${item.path}: ${item.reason}`);
      console.log(options.apply ? 'Nothing was committed; the branch, index and working tree are unchanged.' : 'Dry run: nothing in the repository was modified.');
      console.log('state=conflict');
      console.log(`Unresolved conflicts remain; see the report above${options.report ? ` or ${options.report}` : ''}.`);
      return 2;
    }

    let finalTree = candidateTree;
    if (overrides.length) {
      const indexEnv = { ...objectEnv, GIT_INDEX_FILE: tempIndex };
      mustGit(git, ['read-tree', candidateTree], { env: indexEnv });
      const zero = '0'.repeat(candidateTree.length);
      const records = overrides.map((o) =>
        Buffer.from(o.remove ? `0 ${zero}\t${o.path}\0` : `${o.mode} ${o.oid}\t${o.path}\0`, 'utf8'),
      );
      mustGit(git, ['update-index', '-z', '--index-info'], { env: indexEnv, input: Buffer.concat(records) });
      const unmerged = mustGit(git, ['ls-files', '-u', '-z'], { env: indexEnv, encoding: 'utf8' }).stdout.split('\0').filter(Boolean);
      if (unmerged.length) {
        throw new SyncError(`Internal error: unmerged index entries remain after applying overlay rules (${unmerged.length} entry/entries)`);
      }
      finalTree = mustGit(git, ['write-tree'], { env: indexEnv, encoding: 'utf8' }).stdout.trim();
    }

    const changed = mustGit(git, ['diff-tree', '--no-renames', '-r', '--name-only', '-z', 'HEAD', finalTree], {
      env: objectEnv,
      encoding: 'utf8',
    })
      .stdout.split('\0')
      .filter(Boolean);
    ctx.finalTree = finalTree;
    ctx.changed = changed;

    if (!options.apply) {
      writeReport(readyReport(ctx));
      printComputeSummary(ctx);
      console.log(`final tree: ${finalTree} (${changed.length} file(s) differ from HEAD)`);
      console.log('state=ready');
      console.log('Dry run complete: ready to merge; re-run with --apply to create the merge commit.');
      return 0;
    }

    const collisions = findUntrackedCollisions(git, changed);
    if (collisions.length) {
      const shown = collisions.slice(0, 10).join(', ');
      throw new SyncError(`Untracked file(s) would be overwritten by the merge: ${shown}${collisions.length > 10 ? ', ...' : ''}. Move or remove them before running with --apply.`);
    }

    const message = `Merge ${upstreamRef} (${shortUpstream}) into ${branchLabel} (fork overlay)`;
    const created = git(['commit-tree', finalTree, '-p', headOid, '-p', upstreamOid, '-m', message], { encoding: 'utf8' });
    if (created.status !== 0) {
      throw new SyncError(`git commit-tree failed (is user.name/user.email configured?): ${String(created.stderr ?? '').trim()}`);
    }
    const newCommit = created.stdout.trim();

    const updated = git(['update-ref', 'HEAD', newCommit, headOid], { encoding: 'utf8' });
    if (updated.status !== 0) {
      throw new SyncError(`git update-ref failed (did HEAD move during the sync?): ${String(updated.stderr ?? '').trim()}`);
    }
    const materialized = git(['read-tree', '-u', '--reset', 'HEAD'], { encoding: 'utf8' });
    if (materialized.status !== 0) {
      const detail = String(materialized.stderr ?? '').trim();
      git(['update-ref', 'HEAD', headOid, newCommit], { encoding: 'utf8' });
      git(['read-tree', '-u', '--reset', 'HEAD'], { encoding: 'utf8' });
      throw new SyncError(`git read-tree -u --reset HEAD failed after moving the branch (rolled back): ${detail}`);
    }
    const afterHead = mustGit(git, ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    if (afterHead !== newCommit) throw new SyncError(`Internal error: HEAD is ${afterHead}, expected ${newCommit}`);
    const afterStatus = mustGit(git, ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).stdout;
    if (afterStatus.trim() !== '') {
      throw new SyncError(`Working tree is not clean after applying the merge:\n${afterStatus.trim()}`);
    }

    ctx.newCommit = newCommit;
    ctx.message = message;
    writeReport(mergedReport(ctx));
    printComputeSummary(ctx);
    console.log(`final tree: ${finalTree} (${changed.length} file(s) differ from HEAD)`);
    console.log(`commit: ${newCommit}`);
    console.log(`message: ${message}`);
    console.log(`parents: ${headOid} ${upstreamOid}`);
    console.log('state=merged');
    console.log(`Merged ${upstreamRef} into ${branchLabel} as ${newCommit}. Nothing was pushed.`);
    return 0;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function findReportArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--report' && argv[i + 1] && !argv[i + 1].startsWith('--')) return argv[i + 1];
    if (arg.startsWith('--report=') && arg.length > '--report='.length) return arg.slice('--report='.length);
  }
  return null;
}

export async function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    console.error(`sync: ${err.message}`);
    const reportArg = findReportArg(argv);
    if (reportArg) {
      try {
        const reportPath = path.resolve(process.cwd(), reportArg);
        fs.mkdirSync(path.dirname(reportPath), { recursive: true });
        fs.writeFileSync(reportPath, errorReport({ apply: argv.includes('--apply'), upstream: DEFAULT_UPSTREAM }, err.message, null), 'utf8');
      } catch {
        // Best effort only: the argument error is already on stderr.
      }
    }
    console.log('state=error');
    return 1;
  }
  if (options.help) {
    console.log(usageText());
    return 0;
  }
  const reportPath = options.report ? path.resolve(process.cwd(), options.report) : null;
  const writeReport = (text) => {
    if (!reportPath) return;
    try {
      fs.mkdirSync(path.dirname(reportPath), { recursive: true });
      fs.writeFileSync(reportPath, text.endsWith('\n') ? text : `${text}\n`, 'utf8');
    } catch (err) {
      console.error(`sync: could not write report ${options.report}: ${err.message}`);
    }
  };
  try {
    return await sync(options, writeReport);
  } catch (err) {
    const message = err instanceof SyncError ? err.message : err?.stack || String(err);
    console.error(`sync: ${message}`);
    if (reportPath) {
      const repoAbs = path.resolve(process.cwd(), options.repo);
      writeReport(errorReport(options, message, repoAbs));
    }
    console.log('state=error');
    return 1;
  }
}

function isMainModule() {
  const entry = process.argv[1];
  if (!entry) return false;
  const self = fileURLToPath(import.meta.url);
  try {
    return fs.realpathSync(entry) === fs.realpathSync(self);
  } catch {
    return path.resolve(entry) === path.resolve(self);
  }
}

if (isMainModule()) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      console.error(err?.stack || String(err));
      process.exitCode = 1;
    },
  );
}
