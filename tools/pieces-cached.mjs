// Runs tools/pieces.mjs behind a cache in .next/cache, which Vercel keeps between builds of the site:
// when the map and the code that cuts it are unchanged, the pieces are copied back instead of cut again.
// A build with no cache (the first one, or after any change to an input) cuts them as before and fills it.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const cacheRoot = join(root, process.env.NEXT_DIST || '.next', 'cache', 'pieces');

/** Every file under a directory, sorted, so the cache key is the same on every machine. */
function every(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = join(dir, e.name);
    if (e.isDirectory()) every(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** What the cut pieces depend on: the map sheets and the code and data that cut them. */
function inputs() {
  const h = createHash('sha1'), publicDir = join(root, 'public');
  h.update(`node ${process.versions.node.split('.')[0]} city ${process.env.CITY_ID || ''}\0`);
  const dirs = [join(root, 'src'), join(root, 'tools'), join(publicDir, 'map'), join(publicDir, 'south')];
  for (const e of readdirSync(publicDir, { withFileTypes: true })) {
    if (e.isDirectory() && (existsSync(join(publicDir, e.name, 'map')) || existsSync(join(publicDir, e.name, 'south')))) {
      dirs.push(join(publicDir, e.name, 'map'), join(publicDir, e.name, 'south'));
    }
  }
  for (const f of every(join(root, 'lib')).filter((p) => p.endsWith('asked-made.json'))) dirs.push(f);
  if (existsSync(join(root, 'package.json'))) dirs.push(join(root, 'package.json'));
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    const files = existsSync(dir) && statSync(dir).isFile() ? [dir] : every(dir);
    for (const f of files) {
      const rel = relative(root, f).replaceAll('\\', '/');
      if (/^public\/(?:[^/]+\/)?pieces\//.test(rel)) continue; // these are what is made, not what makes them
      h.update(rel + '\0');
      h.update(readFileSync(f));
      h.update('\0');
    }
  }
  return h.digest('hex').slice(0, 24);
}

/** The pieces folders that were made: public/pieces and public/<city>/pieces. */
function made() {
  const publicDir = join(root, 'public'), out = [];
  if (existsSync(join(publicDir, 'pieces'))) out.push('public/pieces');
  for (const e of readdirSync(publicDir, { withFileTypes: true })) {
    if (e.isDirectory() && existsSync(join(publicDir, e.name, 'pieces'))) out.push(`public/${e.name}/pieces`);
  }
  return out;
}

function restore(cache) {
  const manifest = JSON.parse(readFileSync(join(cache, 'manifest.json'), 'utf8'));
  if (!manifest.complete || !Array.isArray(manifest.outputs) || !manifest.outputs.length) throw new Error('incomplete cache');
  for (const rel of manifest.outputs) if (!existsSync(join(cache, rel))) throw new Error(`missing ${rel}`);
  for (const rel of manifest.outputs) {
    const to = join(root, rel);
    rmSync(to, { recursive: true, force: true });
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(cache, rel), to, { recursive: true });
  }
}

function save(cache, outputs) {
  mkdirSync(cacheRoot, { recursive: true });
  const tmp = `${cache}.tmp-${process.pid}`;
  rmSync(tmp, { recursive: true, force: true });
  for (const rel of outputs) {
    const to = join(tmp, rel);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(root, rel), to, { recursive: true });
  }
  writeFileSync(join(tmp, 'manifest.json'), JSON.stringify({ complete: true, outputs }));
  rmSync(cache, { recursive: true, force: true });
  renameSync(tmp, cache);
  // One copy is enough: the cache is here for the next build, and an old map's pieces are of no use to it.
  const keep = basename(cache);
  for (const e of readdirSync(cacheRoot, { withFileTypes: true })) {
    if (e.isDirectory() && e.name !== keep) rmSync(join(cacheRoot, e.name), { recursive: true, force: true });
  }
}

const began = performance.now();
let key = null;
try {
  key = inputs();
  if (existsSync(join(cacheRoot, key, 'manifest.json'))) {
    restore(join(cacheRoot, key));
    console.log(`pieces: ${made().length} folders from cache in ${((performance.now() - began) / 1000).toFixed(1)} s (${key})`);
    process.exit(0);
  }
} catch (e) {
  console.warn(`pieces: cache not used (${e.message}); cutting them instead`);
}

const res = spawnSync(process.execPath, [join(root, 'tools', 'pieces.mjs'), ...args], { cwd: root, stdio: 'inherit', env: process.env });
if ((res.status ?? 1) !== 0) process.exit(res.status ?? 1);

if (key) {
  try {
    const outputs = made();
    if (outputs.length) save(join(cacheRoot, key), outputs);
    console.log(`pieces: cached ${outputs.length} folders in ${((performance.now() - began) / 1000).toFixed(1)} s (${key})`);
  } catch (e) {
    console.warn(`pieces: cache not saved (${e.message})`);
  }
}
