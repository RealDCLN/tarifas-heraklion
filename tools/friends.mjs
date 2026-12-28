#!/usr/bin/env node
// All-free multiplayer from this PC: city servers + Next.js behind a small local proxy + a public tunnel.
// Primary: Cloudflare Quick Tunnel (https://<random>.trycloudflare.com). If its link is not reachable within a short
// wait (trycloudflare DNS can lag 5-15 minutes) or it cannot start, a free localhost.run tunnel over OpenSSH
// (https://<id>.app.lhr.life, no account) is opened and verified; the Cloudflare link stays open as an alternate.
// Friends only open the printed https link in a browser. No accounts, no install for them.
//   npm run friends                  tunnel + share link
//   npm run friends -- --no-tunnel   local / same Wi-Fi only (no tunnel)
// What it starts: Heraklion/Athens/Thessaloniki city servers (5181/5191/5201), Next `npm start` (5180), the proxy
// (FRIENDS_PORT, default 8080), cloudflared (downloaded once into ignored data/tools/ if it is not on PATH) and, when
// needed, ssh (found on PATH or in the usual Windows Git/OpenSSH folders; known_hosts kept in ignored data/tools/).
// See docs/free-multiplayer.md. No secrets are ever printed; .env.keys stays ignored by git.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, createWriteStream, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, request as httpRequest } from 'node:http';
import { connect as netConnect, createServer as createNetServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { dirname, join, resolve, win32 } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { FIRST, SIGNS, doorOf } from '../src/cities/signs.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WIN = process.platform === 'win32';
const WEB_PORT = 5180;
const READY = { city: 120_000, web: 60_000, tunnel: 60_000, reach: 60_000, fallback: 30_000, fallbackReach: 30_000 };
const MAPS = { heraklion: 'public/heraklion/map/graph.json', athens: 'public/map/graph.json', thessaloniki: 'public/thessaloniki/map/graph.json' };
const NAMES = { heraklion: 'Heraklion', athens: 'Athens', thessaloniki: 'Thessaloniki' };
// In the same order as doorOf(): Heraklion /city :5181, Athens /city/athens :5191, Thessaloniki /city/thessaloniki :5201.
const CITIES = Object.keys(SIGNS).filter((id) => MAPS[id] && existsSync(join(ROOT, MAPS[id])));
export const TUNNEL_RE = /https:\/\/(?!(?:api|www)\.)[a-z0-9][a-z0-9-]*\.trycloudflare\.com/i;
export const FALLBACK_TUNNEL_RE = /https:\/\/(?!(?:www|admin)\.)[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:lhr\.life|localhost\.run)(?![\w.-])/i;
const HEALTH_PATH = '/__friends/health'; // answered by the local proxy itself, so a tunnel can be verified before Next starts
const HEALTH_BODY = 'tarifas-friends ok';
const DEFAULT_CLOUDFLARE_WAIT = 20; // seconds to wait for the Cloudflare share link before opening the free fallback

const HELP = `Tarifas friends launcher - play with friends from this PC for free.

Usage: npm run friends [-- options]

Options:
  --no-tunnel, --local   Do not open a public tunnel (Cloudflare/localhost.run); play on this PC / same Wi-Fi only
  --port <number>        Local proxy port (default 8080, or FRIENDS_PORT)
  --rebuild              Force a fresh multiplayer build (no NEXT_PUBLIC_SOLO in .next)
  --no-update            Skip the startup check for a newer origin/main (offline use or local edits)
  -h, --help             Show this help

What npm run friends does:
  1. Checks GitHub origin/main: a clean local copy that is simply behind is fast-forwarded to the latest commit;
     uncommitted changes and local commits are never overwritten (the local version runs with a warning instead).
  2. Makes sure .env.keys has a strong SESSION_SECRET (generated locally, ignored by git, never printed).
  3. Reuses a multiplayer Next build in .next, or runs "npm run build" without NEXT_PUBLIC_SOLO (first time: minutes).
     After a fast-forward the build is refreshed automatically so friends play the latest version.
  4. Starts the city servers: Heraklion :5181, Athens :5191, Thessaloniki :5201.
  5. Starts Next.js ("npm start", :5180) behind a local proxy that also forwards WebSockets.
  6. Opens a Cloudflare Quick Tunnel. If https://<random>.trycloudflare.com is not reachable within a short wait
     (trycloudflare DNS can lag 5-15 minutes), opens a free localhost.run fallback tunnel over OpenSSH (no account),
     verifies it, and prints https://<id>.app.lhr.life as the share link; the Cloudflare link stays open as an alternate.
  7. Ctrl+C stops everything it started.

Environment: FRIENDS_PORT (proxy port), FRIENDS_NO_TUNNEL=1, FRIENDS_NO_UPDATE=1 (skip the origin/main check), FRIENDS_DEBUG=1 (show tunnel/city logs),
  FRIENDS_CLOUDFLARE_WAIT=<seconds> (default 20; how long to wait for the Cloudflare link before the free fallback),
  FRIENDS_NO_FALLBACK=1 (never use the localhost.run fallback; keep Cloudflare-only behaviour).
Optional in .env.keys: DATABASE_URL (free Postgres for admin, radio, settings, persistence), ADMIN_PASSWORD, keys.
More: docs/free-multiplayer.md`;

export function parseCloudflareWait(raw, fallback = DEFAULT_CLOUDFLARE_WAIT) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const seconds = Number(String(raw).trim());
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 900) throw new Error(`Invalid FRIENDS_CLOUDFLARE_WAIT: ${raw} (seconds, 0-900)`);
  return Math.floor(seconds);
}

function parseArgs() {
  const on = (name) => process.env[name] === '1' || process.env[name] === 'true';
  const opts = { noTunnel: on('FRIENDS_NO_TUNNEL'), noUpdate: on('FRIENDS_NO_UPDATE'), noFallback: on('FRIENDS_NO_FALLBACK'), cloudflareWait: parseCloudflareWait(process.env.FRIENDS_CLOUDFLARE_WAIT), rebuild: false, port: Number(process.env.FRIENDS_PORT || 8080), help: false };
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--no-tunnel' || a === '--local') opts.noTunnel = true;
    else if (a === '--no-update') opts.noUpdate = true;
    else if (a === '--rebuild' || a === '--build') opts.rebuild = true;
    else if (a === '--port' || a === '-p') {
      if (!args[i + 1]) throw new Error('--port needs a number, e.g. --port 8080');
      opts.port = Number(args[++i]);
    } else if (a.startsWith('--port=')) opts.port = Number(a.slice(7));
    else throw new Error(`Unknown option: ${a}. Try: npm run friends -- --help`);
  }
  if (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535) throw new Error(`Invalid proxy port: ${opts.port}`);
  return opts;
}

// ---- output -------------------------------------------------------------------------------------------------------
const stripAnsi = (s) => s.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');
/** First tunnel URL of the given kind in a chunk of process output (ANSI colours stripped), or null. */
export function matchTunnelUrl(text, re = FALLBACK_TUNNEL_RE) {
  const m = stripAnsi(String(text ?? '')).match(re);
  return m ? m[0] : null;
}
function isMainModule() {
  try {
    if (!process.argv[1]) return false;
    const entry = realpathSync(resolve(process.argv[1]));
    const self = realpathSync(fileURLToPath(import.meta.url));
    return WIN ? entry.toLowerCase() === self.toLowerCase() : entry === self;
  } catch { return false; }
}
const log = (...a) => console.log(...a);
const warn = (...a) => console.warn(...a);
const line = (s = '') => log(s);
function pipeLines(child, prefix, onLine) {
  for (const stream of [child.stdout, child.stderr]) {
    if (!stream) continue;
    let buf = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const raw of lines) {
        const text = stripAnsi(raw).trimEnd();
        if (text.trim()) onLine ? onLine(text) : log(`${prefix} ${text}`);
      }
    });
    stream.on('end', () => {
      const text = stripAnsi(buf).trimEnd();
      if (text.trim()) onLine ? onLine(text) : log(`${prefix} ${text}`);
    });
  }
}

// ---- children & clean shutdown ------------------------------------------------------------------------------------
const procs = [];
let proxyServer = null;
let shuttingDown = false;

function track(name, child, opts = {}) {
  const entry = { name, child, pid: child.pid, exited: false, code: null, signal: null, ...opts };
  procs.push(entry);
  child.once('exit', (code, signal) => {
    entry.exited = true;
    entry.code = code;
    entry.signal = signal;
    if (entry.onExit) entry.onExit(entry);
    else if (opts.fatal && entry.ready && !shuttingDown) {
      warn(`[!] The ${entry.label || name} process stopped unexpectedly (${code ?? signal}).`);
      void shutdown(1, false);
    }
  });
  child.once('error', (e) => {
    entry.exited = true;
    entry.error = e;
    if (entry.onExit) entry.onExit(entry);
    else if (opts.fatal && entry.ready && !shuttingDown) {
      warn(`[!] Could not run ${name}: ${e.message}`);
      void shutdown(1, false);
    }
  });
  return entry;
}
function untrack(entry) {
  const i = procs.indexOf(entry);
  if (i >= 0) procs.splice(i, 1);
}
function fail(msg) {
  throw new Error(msg);
}

function killEntry(entry) {
  return new Promise((resolveKill) => {
    entry.killRequested = true; // a clean stop is not a crash
    const child = entry.child;
    if (!child || entry.exited || !child.pid) return resolveKill();
    let done = false, hard = null;
    const finish = () => { if (!done) { done = true; if (hard) clearTimeout(hard); resolveKill(); } };
    child.once('exit', finish);
    if (WIN) {
      try { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 15_000, windowsHide: true }); } catch {}
      try { if (child.exitCode === null) child.kill(); } catch {}
      hard = setTimeout(finish, 1500);
    } else {
      hard = setTimeout(() => {
        try { process.kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch {} }
        finish();
      }, 3000);
      try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }
    }
    if (child.exitCode !== null || child.signalCode !== null) finish();
  });
}

async function shutdown(code = 0, announce = true) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (announce) line('\nStopping...');
  if (proxyServer) { try { proxyServer.close(); } catch {} }
  await Promise.allSettled([...procs].reverse().map(killEntry));
  for (const e of [...procs]) { if (e.child?.stdout) e.child.stdout.destroy(); if (e.child?.stderr) e.child.stderr.destroy(); }
  await new Promise((r) => setTimeout(r, 60));
  process.exit(code);
}

if (isMainModule()) {
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(sig, () => {
      if (shuttingDown) process.exit(0);
      void shutdown(0);
    });
  }
  process.on('exit', () => {
    for (const e of procs) {
      if (e.exited || !e.child?.pid) continue;
      try { if (WIN) spawnSync('taskkill', ['/pid', String(e.child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 5000, windowsHide: true }); else e.child.kill('SIGTERM'); } catch {}
    }
  });
}

// ---- .env.keys ----------------------------------------------------------------------------------------------------
function parseEnv(text) {
  const vars = {};
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); // same shape lib/keys.ts reads
    if (m) vars[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return vars;
}
function ensureKeys() {
  const file = join(ROOT, '.env.keys');
  const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '.env.keys'], { cwd: ROOT, stdio: 'ignore' });
  if (tracked.status === 0) fail('.env.keys is tracked by git. Remove it from the index first: git rm --cached .env.keys');
  const existed = existsSync(file);
  let text = existed ? readFileSync(file, 'utf8') : '';
  let vars = parseEnv(text);
  let made = false;
  if ((vars.SESSION_SECRET || '').length < 32) {
    const fresh = randomBytes(32).toString('hex');
    if (/^\s*SESSION_SECRET\s*=.*$/m.test(text)) text = text.replace(/^\s*SESSION_SECRET\s*=.*$/m, `SESSION_SECRET=${fresh}`);
    else {
      if (!text) text = '# Local keys for this PC. Ignored by git; never commit this file.\n';
      else if (!text.endsWith('\n')) text += '\n';
      text += `SESSION_SECRET=${fresh}\n`;
    }
    writeFileSync(file, text, { encoding: 'utf8', mode: 0o600 });
    try { chmodSync(file, 0o600); } catch {}
    vars = parseEnv(text);
    made = true;
  }
  if (made) log(existed ? '[ok] .env.keys: replaced a missing/short SESSION_SECRET with a new strong one (not printed)' : '[ok] .env.keys: created with a generated SESSION_SECRET (not printed)');
  else log('[ok] .env.keys: SESSION_SECRET present (not printed)');
  return vars;
}

function childEnv(keys, extra = {}) {
  const env = { ...process.env };
  for (const [k, v] of Object.entries(keys)) if (env[k] === undefined) env[k] = v;
  if (!env.SESSION_SECRET) env.SESSION_SECRET = keys.SESSION_SECRET;
  for (const [k, v] of Object.entries(extra)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  return env;
}

// ---- build marker: .next/.friends-build ---------------------------------------------------------------------------
function gitOut(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}
// What the multiplayer build depends on: the commit, tracked changes (diff against HEAD) and untracked source files.
// Ignored local files (.env.keys, .next, data/, .data/) do not change it; whether a database is configured does.
function sourceFingerprint(hasDb) {
  const head = gitOut(['rev-parse', 'HEAD']) ?? 'no-head';
  const diff = gitOut(['diff', 'HEAD', '--binary']) ?? 'no-diff';
  const h = createHash('sha256').update(head).update('\0').update(diff).update('\0').update(hasDb ? 'db' : 'local-only');
  const others = (gitOut(['ls-files', '--others', '--exclude-standard', '-z']) ?? '').split('\0').filter(Boolean).sort();
  for (const f of others) {
    try {
      const st = statSync(join(ROOT, f));
      h.update('\0' + f + '\0');
      if (st.size <= 4 * 1024 * 1024) h.update(readFileSync(join(ROOT, f)));
      else h.update(`${st.size}:${st.mtimeMs}`);
    } catch {}
  }
  return h.digest('hex').slice(0, 32);
}
function buildFresh(fp) {
  try {
    const markerFile = join(ROOT, '.next', '.friends-build'), idFile = join(ROOT, '.next', 'BUILD_ID');
    if (!existsSync(markerFile) || !existsSync(idFile)) return false;
    const m = JSON.parse(readFileSync(markerFile, 'utf8'));
    if (m.v !== 1 || m.solo !== false || m.fingerprint !== fp) return false;
    if (readFileSync(idFile, 'utf8').trim() !== m.buildId) return false;
    if (statSync(idFile).mtimeMs > m.builtAt + 5000) return false; // rebuilt after the marker (e.g. a solo build)
    return true;
  } catch { return false; }
}
// ---- npm (avoid shell:true; run npm's JS entry with this same node, like `npm` itself does) ------------------------
function npmCommand(args) {
  const fromNpm = process.env.npm_execpath;
  const cli = fromNpm && /npm-cli\.js$/i.test(fromNpm) ? fromNpm : join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (existsSync(cli)) return { cmd: process.execPath, args: [cli, ...args], opts: {} };
  if (WIN) return { cmd: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `npm ${args.join(' ')}`], opts: { windowsVerbatimArguments: true } };
  return { cmd: 'npm', args, opts: {} };
}

function runBuild(keys) {
  return new Promise((resolveBuild, rejectBuild) => {
    // Shadow any local .env or shell value so the build is never a solo build, and never bakes a production SITE_URL/CITY_URL.
    const env = childEnv(keys, { NEXT_PUBLIC_SOLO: '', SITE_URL: '', CITY_URL: '' });
    const npm = npmCommand(['run', 'build']);
    const child = spawn(npm.cmd, npm.args, { cwd: ROOT, env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true, detached: !WIN, ...npm.opts });
    const entry = track('build', child);
    child.once('exit', (code, signal) => {
      untrack(entry);
      if (shuttingDown) return rejectBuild(new Error('Stopped during build'));
      if (code === 0) resolveBuild();
      else rejectBuild(new Error(`Build failed (${code ?? signal}). Fix the build error above and run npm run friends again.`));
    });
    child.once('error', (e) => { untrack(entry); rejectBuild(new Error(`Could not run npm run build: ${e.message}`)); });
  });
}
async function ensureBuild(keys, force, hasDb) {
  mkdirSync(join(ROOT, '.next'), { recursive: true });
  const markerFile = join(ROOT, '.next', '.friends-build'), idFile = join(ROOT, '.next', 'BUILD_ID');
  let fp = sourceFingerprint(hasDb);
  if (!force && buildFresh(fp)) {
    log('[ok] multiplayer build is up to date (.next/.friends-build)');
    return false;
  }
  log(force ? 'Building the multiplayer site (forced, no NEXT_PUBLIC_SOLO)...' : 'Building the multiplayer site (no NEXT_PUBLIC_SOLO) - first time can take a few minutes...');
  rmSync(markerFile, { force: true });
  const statusBefore = gitOut(['status', '--porcelain']) ?? '';
  await runBuild(keys);
  if (!existsSync(idFile)) fail('Build finished but .next/BUILD_ID is missing. Delete .next and try again.');
  const buildId = readFileSync(idFile, 'utf8').trim();
  fp = sourceFingerprint(hasDb);
  writeFileSync(markerFile, JSON.stringify({ v: 1, solo: false, buildId, fingerprint: fp, builtAt: Date.now() }, null, 2) + '\n');
  const statusAfter = gitOut(['status', '--porcelain']) ?? '';
  if (statusAfter !== statusBefore) {
    const before = new Set(statusBefore.split(/\r?\n/).filter(Boolean));
    const added = statusAfter.split(/\r?\n/).filter((l) => l.trim() && !before.has(l));
    if (added.length) warn(`[!] The build touched files in the working tree:\n${added.map((l) => '    ' + l).join('\n')}`);
  }
  log('[ok] multiplayer build ready');
  return true;
}

/** Applies migrations and the game's own prompt rows to the Postgres in .env.keys (safe to run every time). */
function ensureDatabase(keys) {
  return new Promise((resolveDb, rejectDb) => {
    log('Preparing the Postgres database from .env.keys (migrations)...');
    const child = spawn(process.execPath, ['tools/db.mjs'], { cwd: ROOT, env: childEnv(keys), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !WIN });
    const entry = track('db', child);
    let last = '';
    pipeLines(child, '[db]', (text) => { last = text; if (process.env.FRIENDS_DEBUG) log(`[db] ${text}`); });
    child.once('exit', (code, signal) => {
      untrack(entry);
      if (shuttingDown) return rejectDb(new Error('Stopped while preparing the database'));
      if (code === 0) { log('[ok] database ready'); resolveDb(); }
      else rejectDb(new Error(`Database setup failed (${code ?? signal}). Check DATABASE_URL in .env.keys (it must be reachable from this PC).${last ? `\n  Last line: ${last}` : ''}`));
    });
    child.once('error', (e) => { untrack(entry); rejectDb(new Error(`Could not run tools/db.mjs: ${e.message}`)); });
  });
}

// ---- ports --------------------------------------------------------------------------------------------------------
function canBind(port, host) {
  return new Promise((resolveBind) => {
    const s = createNetServer();
    let done = false;
    const finish = (ok) => { if (done) return; done = true; try { s.close(); } catch {} resolveBind(ok); };
    s.once('error', (e) => finish(['EADDRNOTAVAIL', 'EAFNOSUPPORT', 'EINVAL'].includes(e.code)));
    s.listen({ port, host, exclusive: true }, () => finish(true));
  });
}
function canConnect(port, host) {
  return new Promise((resolveC) => {
    const s = netConnect({ port, host, timeout: 500 });
    let done = false;
    const finish = (v) => { if (done) return; done = true; s.destroy(); resolveC(v); };
    s.once('connect', () => finish(true));
    s.once('timeout', () => finish(false));
    s.once('error', () => finish(false));
  });
}
async function portFree(port) {
  // Windows lets a wildcard bind succeed next to a loopback listener, so first see if anything already answers on
  // loopback, then check binds (Next/`localhost` may bind ::1 first on Windows).
  if ((await Promise.all([canConnect(port, '127.0.0.1'), canConnect(port, '::1')])).some(Boolean)) return false;
  const [v4, v6, any] = await Promise.all([canBind(port, '0.0.0.0'), canBind(port, '::1'), canBind(port, '::')]);
  return v4 && v6 && any;
}
async function preflight(port) {
  const checks = [{ port, what: `proxy port (FRIENDS_PORT / --port)` }, { port: WEB_PORT, what: 'Next.js web server' }];
  for (const id of CITIES) checks.push({ port: doorOf(id).port, what: `${NAMES[id]} city server` });
  const busy = [];
  for (const c of checks) if (!(await portFree(c.port))) busy.push(`${c.what} on port ${c.port}`);
  if (busy.length) fail(`Port${busy.length > 1 ? 's' : ''} already in use:\n    ${busy.join('\n    ')}\n  Stop whatever is using ${busy.length > 1 ? 'them' : 'it'} (another npm run friends / dev / city process?), or pick a free proxy port with --port or FRIENDS_PORT.`);
}

// ---- city servers -------------------------------------------------------------------------------------------------
function startCity(id, keys, host) {
  const { port } = doorOf(id);
  const env = childEnv(keys, { CITY_ID: id, CITY_PORT: String(port), CITY_HOST: host });
  delete env.CITY_FROM; // never wait for a handover from another server: this is a fresh local start
  if (!env.CITY_QUARTERS) env.CITY_QUARTERS = '1'; // one traffic thread per city keeps memory low on a home PC
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !WIN });
  const entry = track(id, child, { label: `${NAMES[id]} city server`, onExit: null });
  pipeLines(child, `[${id}]`, process.env.FRIENDS_DEBUG ? undefined : (text) => {
    // Normal startup says "the city is open" (we print our own summary); show warnings and errors only.
    if (/warn|error|fail|cannot|exception|throw|EADDR|not set|missing/i.test(text) && !/the city (is open|waits)/i.test(text)) warn(`[${id}] ${text}`);
  });
  entry.port = port;
  entry.ready = false;
  entry.onExit = () => {
    if (!entry.ready || shuttingDown || entry.killRequested) return;
    if (id === FIRST) { warn(`[${id}] city server stopped unexpectedly (${entry.code ?? entry.signal ?? entry.error?.message}).`); void shutdown(1, false); }
    else { const t = targets.get(id); if (t) t.alive = false; warn(`[${id}] city server stopped; /${id === 'athens' ? 'athens' : id} multiplayer is offline until you restart.`); }
  };
  return entry;
}
async function waitCity(entry, id, timeout) {
  const port = doorOf(id).port;
  const deadline = Date.now() + timeout;
  let lastErr = '';
  while (Date.now() < deadline && !shuttingDown) {
    if (entry.exited || entry.error) fail(`${NAMES[id]} city server stopped before it was ready (${entry.error?.message || entry.code || entry.signal}).`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/city`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) { const info = await r.json().catch(() => ({})); entry.licences = info.licences; return info; }
      lastErr = `HTTP ${r.status}`;
    } catch (e) { lastErr = e.cause?.code || e.message; }
    await sleep(250);
  }
  fail(`${NAMES[id]} city server did not answer on port ${port} within ${Math.round(timeout / 1000)}s (${lastErr || 'no answer'}).`);
}
// ---- local reverse proxy (HTTP + WebSocket upgrades) ---------------------------------------------------------------
const targets = new Map(); // id -> { id, host, port, alive }
let webTarget = { id: 'web', host: 'localhost', port: WEB_PORT, alive: false };
function pickTarget(rawUrl) {
  const path = String(rawUrl || '/').split('?')[0]; // pathname only for routing; the upstream gets the original URL
  for (const id of CITIES) {
    if (id === FIRST) continue;
    const { path: door } = doorOf(id);
    if (path === door || path.startsWith(door + '/')) return targets.get(id);
  }
  if (path === '/city' || path.startsWith('/city/')) return targets.get(FIRST);
  return webTarget;
}
function baseHeaders(req) {
  const headers = { ...req.headers };
  const remote = req.socket.remoteAddress || '';
  if (remote) headers['x-forwarded-for'] = headers['x-forwarded-for'] ? `${headers['x-forwarded-for']}, ${remote}` : remote;
  if (!headers['x-forwarded-proto']) headers['x-forwarded-proto'] = 'http';
  if (!headers['x-forwarded-host'] && headers.host) headers['x-forwarded-host'] = headers.host;
  return headers;
}
function rawHead(res) {
  let raw = `HTTP/1.1 ${res.statusCode} ${res.statusMessage || ''}\r\n`;
  for (let i = 0; i < res.rawHeaders.length; i += 2) raw += `${res.rawHeaders[i]}: ${res.rawHeaders[i + 1]}\r\n`;
  return raw + '\r\n';
}
function upstream(req, target, headers) {
  return httpRequest({
    host: target.host, port: target.port, method: req.method, path: req.url, headers,
    autoSelectFamily: true, // `localhost` may be ::1 (Next) while city servers listen on 127.0.0.1
  });
}
function forwardHttp(req, res) {
  if (String(req.url || '/').split('?')[0] === HEALTH_PATH) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(`${HEALTH_BODY}\n`);
    return;
  }
  const target = pickTarget(req.url);
  if (!target?.alive) {
    res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(`The ${target?.id || 'city'} server is not running.\n`);
    return;
  }
  const up = upstream(req, target, baseHeaders(req));
  up.on('response', (upRes) => {
    if (!res.headersSent) res.writeHead(upRes.statusCode || 502, upRes.headers);
    upRes.on('error', () => res.destroy());
    upRes.pipe(res);
  });
  up.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
      res.end(`The ${target.id} server did not answer (${err.code || err.message}).\n`);
    } else res.destroy();
  });
  req.on('error', () => up.destroy());
  res.on('close', () => { if (!res.writableFinished) up.destroy(); });
  req.pipe(up);
}
function forwardUpgrade(req, socket, head) {
  socket.on('error', () => {});
  const target = pickTarget(req.url);
  if (!target?.alive) { socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); return; }
  // Keep the client's Host header: our city servers check Origin against it (server/index.ts `ours`), so rewriting it
  // would let any Origin through (or break our own pages). The browser's Origin must name the host it connected to.
  const headers = baseHeaders(req);
  const up = upstream(req, target, headers);
  let settled = false;
  up.on('upgrade', (upRes, upSocket, upHead) => {
    settled = true;
    upSocket.setNoDelay(true);
    socket.setNoDelay(true);
    socket.write(rawHead(upRes));
    if (upHead?.length) socket.write(upHead);
    if (head?.length) upSocket.write(head);
    const close = () => { socket.destroy(); upSocket.destroy(); };
    socket.on('error', close);
    upSocket.on('error', close);
    socket.on('close', () => upSocket.destroy());
    upSocket.on('close', () => socket.destroy());
    socket.pipe(upSocket);
    upSocket.pipe(socket);
  });
  up.on('response', (upRes) => { // not an upgrade (403/404/503...): hand the city's answer back raw
    settled = true;
    socket.write(rawHead(upRes));
    upRes.on('error', () => socket.destroy());
    socket.on('error', () => upRes.destroy());
    socket.on('close', () => upRes.destroy());
    upRes.pipe(socket);
  });
  up.on('error', (err) => {
    if (!settled) { settled = true; socket.end(`HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\nContent-Length: 0\r\nX-Proxy-Error: ${String(err.code || 'error').replace(/[^A-Za-z0-9_-]/g, '')}\r\n\r\n`); }
    else socket.destroy();
  });
  up.end();
}
function startProxy(host) {
  return new Promise((resolveProxy, rejectProxy) => {
    proxyServer = createHttpServer();
    proxyServer.on('request', forwardHttp);
    proxyServer.on('upgrade', forwardUpgrade);
    proxyServer.on('clientError', (_err, socket) => { try { socket.destroy(); } catch {} });
    proxyServer.once('error', (e) => rejectProxy(new Error(`Proxy could not listen on ${host}: ${e.code || e.message}`)));
    proxyServer.listen(proxyPort, host, () => resolveProxy());
  });
}

// ---- tunnels ------------------------------------------------------------------------------------------------------
let tunnelDown = false; // Cloudflare tunnel stopped after being ready
let fallbackDown = false; // localhost.run fallback stopped after being ready
let shareKind = null; // 'cloudflare' | 'fallback' | null: which link was chosen to share, for exit messages

// ---- cloudflared --------------------------------------------------------------------------------------------------
function runsCloudflared(bin) {
  try {
    const r = spawnSync(bin, ['--version'], { encoding: 'utf8', timeout: 15_000, windowsHide: true });
    return r.status === 0 && /cloudflared/i.test(`${r.stdout || ''}${r.stderr || ''}`);
  } catch { return false; }
}
function cloudflaredPath() {
  return join(ROOT, 'data', 'tools', WIN ? 'cloudflared.exe' : 'cloudflared');
}
function cloudflaredUrl() {
  const { platform, arch } = process;
  if (platform === 'win32' && arch === 'x64') return 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
  if (platform === 'linux') return `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${arch === 'arm64' ? 'arm64' : 'amd64'}`;
  return null;
}
async function findCloudflared() {
  for (const name of WIN ? ['cloudflared', 'cloudflared.exe'] : ['cloudflared']) if (runsCloudflared(name)) return name;
  const local = cloudflaredPath();
  if (existsSync(local) && runsCloudflared(local)) return local;
  const url = cloudflaredUrl();
  if (!url) fail('cloudflared was not found on PATH. Install it (e.g. brew install cloudflared), or play locally with: npm run friends -- --no-tunnel');
  mkdirSync(dirname(local), { recursive: true });
  const shown = `data/tools/${WIN ? 'cloudflared.exe' : 'cloudflared'}`;
  const tmp = `${local}.download`;
  log(`cloudflared not found: downloading the official Cloudflare release to ${shown} (about 40 MB, once)...`);
  let res;
  try { res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(240_000), headers: { 'user-agent': 'tarifas-friends' } }); }
  catch (e) { fail(`Could not download cloudflared (${e.cause?.code || e.message}). Install cloudflared and put it on PATH, or play locally with: npm run friends -- --no-tunnel`); }
  if (!res.ok || !res.body) { rmSync(tmp, { force: true }); fail(`Could not download cloudflared: GitHub returned HTTP ${res.status}. Install cloudflared on PATH, or use --no-tunnel.`); }
  let got = 0;
  try {
    const body = Readable.fromWeb(res.body);
    body.on('data', (c) => { got += c.length; });
    await pipeline(body, createWriteStream(tmp));
  } catch (e) { rmSync(tmp, { force: true }); fail(`Downloading cloudflared failed (${e.message}). Check the connection, or use --no-tunnel.`); }
  if (!WIN) try { chmodSync(tmp, 0o755); } catch {}
  rmSync(local, { force: true });
  renameSync(tmp, local);
  if (!runsCloudflared(local)) { rmSync(local, { force: true }); fail('The downloaded cloudflared did not run. Remove data/tools/cloudflared and install cloudflared yourself, or use --no-tunnel.'); }
  log(`[ok] cloudflared downloaded (${(got / 1048576).toFixed(1)} MB) to ${shown}`);
  return local;
}
async function startTunnel(bin, port) {
  log('Opening a Cloudflare Quick Tunnel...');
  const child = spawn(bin, ['tunnel', '--url', `http://127.0.0.1:${port}`, '--no-autoupdate'], {
    cwd: ROOT, env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !WIN,
  });
  let url = null, buf = '', recent = [];
  const remember = (text) => {
    const clean = stripAnsi(text);
    buf += clean;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? '';
    for (const l of lines) {
      if (!l.trim()) continue;
      recent.push(l); if (recent.length > 30) recent.shift();
      if (!url) { const m = l.match(TUNNEL_RE); if (m) url = m[0]; }
      if (process.env.FRIENDS_DEBUG) log(`[tunnel] ${l}`);
    }
    if (!url) { const m = buf.match(TUNNEL_RE); if (m) url = m[0]; }
  };
  for (const s of [child.stdout, child.stderr]) { s.setEncoding('utf8'); s.on('data', remember); }
  const tail = (n = 8) => recent.slice(-n).map((l) => `    | ${l}`).join('\n');
  const entry = track('tunnel', child, { label: 'cloudflared tunnel', onExit: null });
  entry.ready = false;
  entry.onExit = () => {
    if (!entry.ready || entry.killRequested || shuttingDown) return;
    tunnelDown = true;
    const why = entry.code ?? entry.signal ?? entry.error?.message;
    if (shareKind === 'cloudflare') warn(`[!] The Cloudflare tunnel stopped (${why}). The share link is down; local http://localhost:${port} still works. Restart npm run friends for a new link.`);
    else warn(`[!] The Cloudflare tunnel stopped (${why}).${shareKind === 'fallback' ? ' The localhost.run share link is unaffected.' : ''}`);
  };
  try {
    const tunnelUrl = await new Promise((resolveUrl, rejectUrl) => {
      let done = false;
      const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); fn(v); };
      const timer = setTimeout(() => finish(rejectUrl, new Error(`Cloudflare Quick Tunnel did not give an address within ${READY.tunnel / 1000}s.${recent.length ? '\n' + tail() : ''}`)), READY.tunnel);
      const check = () => { if (url) finish(resolveUrl, url); };
      child.stdout.on('data', check);
      child.stderr.on('data', check);
      child.once('error', (e) => finish(rejectUrl, new Error(`Could not run cloudflared: ${e.message}`)));
      child.once('exit', (code, signal) => finish(rejectUrl, new Error(`cloudflared exited (${code ?? signal}) before giving a tunnel address.${recent.length ? '\n' + tail() : ''}`)));
      // check synchronously in case the URL arrived before this listener was attached
      check();
    });
    entry.ready = true;
    return { entry, url: tunnelUrl };
  } catch (e) {
    await killEntry(entry);
    untrack(entry);
    throw e;
  }
}

// ---- free fallback: localhost.run reverse SSH tunnel (OpenSSH, no account) -----------------------------------------
/** Candidate ssh commands, PATH first; on Windows also the usual Git for Windows and built-in OpenSSH Client paths. */
export function sshCandidates(platform = process.platform, env = process.env) {
  if (platform !== 'win32') return ['ssh'];
  const trim = (p) => (typeof p === 'string' ? p.replace(/[\\/]+$/, '') : '');
  const out = ['ssh'];
  const roots = [env.ProgramFiles, env.ProgramW6432, env['ProgramFiles(x86)']].map(trim).filter(Boolean);
  if (env.LOCALAPPDATA) roots.push(win32.join(String(env.LOCALAPPDATA), 'Programs'));
  for (const root of roots) {
    out.push(win32.join(root, 'Git', 'usr', 'bin', 'ssh.exe'));
    out.push(win32.join(root, 'Git', 'bin', 'ssh.exe'));
  }
  const sys = trim(env.SystemRoot) || 'C:\\Windows';
  out.push(win32.join(sys, 'System32', 'OpenSSH', 'ssh.exe'));
  out.push(win32.join(sys, 'Sysnative', 'OpenSSH', 'ssh.exe'));
  return [...new Set(out)];
}
/** Arguments for the localhost.run reverse tunnel: forward local 127.0.0.1:<port> as public port 80, dedicated known_hosts file. */
export function fallbackSshArgs(port, knownHosts) {
  return [
    '-T',
    '-o', 'StrictHostKeyChecking=accept-new',
    '-o', `UserKnownHostsFile=${String(knownHosts).replace(/\\/g, '/')}`,
    '-o', 'ServerAliveInterval=30',
    '-o', 'ServerAliveCountMax=3',
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'BatchMode=yes',
    '-o', 'ConnectTimeout=20',
    '-R', `80:127.0.0.1:${port}`,
    'nokey@localhost.run',
  ];
}
/** Which link to share: a reachable Cloudflare link stays primary; a verified localhost.run link replaces an unverified/unavailable Cloudflare one. */
export function pickShareLink({ cloudflareUrl, cloudflareVerified, fallbackUrl, fallbackVerified }) {
  if (cloudflareUrl && cloudflareVerified) return { kind: 'cloudflare', url: cloudflareUrl, verified: true };
  if (fallbackUrl && fallbackVerified) return { kind: 'fallback', url: fallbackUrl, verified: true };
  if (cloudflareUrl) return { kind: 'cloudflare', url: cloudflareUrl, verified: false };
  return null;
}
function fallbackKnownHostsPath() {
  return join(ROOT, 'data', 'tools', 'localhost.run.known_hosts'); // under ignored data/, never committed
}
function runsSsh(bin) {
  try {
    const r = spawnSync(bin, ['-V'], { encoding: 'utf8', timeout: 10_000, windowsHide: true });
    const out = `${r.stdout || ''}${r.stderr || ''}`;
    return /OpenSSH/i.test(out);
  } catch { return false; }
}
function findSsh() {
  for (const bin of sshCandidates()) if (runsSsh(bin)) return bin;
  return null;
}
async function startFallbackTunnel(ssh, port) {
  const knownHosts = fallbackKnownHostsPath();
  mkdirSync(dirname(knownHosts), { recursive: true });
  const args = fallbackSshArgs(port, knownHosts);
  const child = spawn(ssh, args, {
    cwd: ROOT, env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !WIN,
  });
  let url = null, buf = '', recent = [];
  const remember = (text) => {
    const clean = stripAnsi(text);
    buf += clean;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? '';
    for (const l of lines) {
      if (!l.trim()) continue;
      recent.push(l); if (recent.length > 30) recent.shift();
      if (!url) { const m = l.match(FALLBACK_TUNNEL_RE); if (m) url = m[0]; }
      if (process.env.FRIENDS_DEBUG) log(`[fallback] ${l}`);
    }
    if (!url) { const m = buf.match(FALLBACK_TUNNEL_RE); if (m) url = m[0]; }
  };
  for (const s of [child.stdout, child.stderr]) { s.setEncoding('utf8'); s.on('data', remember); }
  const tail = (n = 8) => recent.slice(-n).map((l) => `    | ${l}`).join('\n');
  const entry = track('fallback', child, { label: 'localhost.run tunnel', onExit: null });
  entry.ready = false;
  entry.onExit = () => {
    if (!entry.ready || entry.killRequested || shuttingDown) return;
    fallbackDown = true;
    const why = entry.code ?? entry.signal ?? entry.error?.message;
    if (shareKind === 'fallback') warn(`[!] The localhost.run fallback tunnel stopped (${why}). The share link is down; local http://localhost:${port} still works. Restart npm run friends for a new link.`);
    else warn(`[!] The localhost.run tunnel stopped (${why}).`);
  };
  try {
    const tunnelUrl = await new Promise((resolveUrl, rejectUrl) => {
      let done = false;
      const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); fn(v); };
      const timer = setTimeout(() => finish(rejectUrl, new Error(`localhost.run did not give an address within ${READY.fallback / 1000}s.${recent.length ? '\n' + tail() : ''}`)), READY.fallback);
      const check = () => { if (url) finish(resolveUrl, url); };
      child.stdout.on('data', check);
      child.stderr.on('data', check);
      child.once('error', (e) => finish(rejectUrl, new Error(`Could not run ssh (${ssh}): ${e.message}`)));
      child.once('exit', (code, signal) => finish(rejectUrl, new Error(`ssh exited (${code ?? signal}) before opening a localhost.run tunnel.${recent.length ? '\n' + tail() : ''}`)));
      check();
    });
    entry.ready = true;
    return { entry, url: tunnelUrl };
  } catch (e) {
    await killEntry(entry);
    untrack(entry);
    throw e;
  }
}

/** True when `<url>/__friends/health` answers from our own proxy through the tunnel. `alive` lets a dead tunnel stop the wait early. */
async function tunnelReachable(url, timeout = READY.reach, alive = () => true) {
  const deadline = Date.now() + timeout;
  const probe = `${String(url).replace(/\/+$/, '')}${HEALTH_PATH}`;
  let last = '';
  while (Date.now() < deadline && !shuttingDown && alive()) {
    try {
      const r = await fetch(probe, { redirect: 'manual', signal: AbortSignal.timeout(10_000), headers: { 'cache-control': 'no-cache', 'user-agent': 'tarifas-friends-check' } });
      last = `HTTP ${r.status}`;
      if (r.status >= 200 && r.status < 400) {
        const text = await r.text().catch(() => '');
        if (text.includes(HEALTH_BODY)) return true;
        last = `HTTP ${r.status} (not our proxy)`;
      } else { try { await r.body?.cancel(); } catch {} }
    } catch (e) { last = e.cause?.code || e.message; }
    await sleep(1000);
  }
  if (process.env.FRIENDS_DEBUG && last) log(`[tunnel] ${url} not reachable yet: ${last}`);
  return false;
}
async function waitWeb(entry, timeout) {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline && !shuttingDown) {
    if (entry.exited || entry.error) fail(`Next.js (npm start) stopped before it was ready (${entry.error?.message || entry.code || entry.signal}). See the [web] lines above.`);
    try {
      const r = await fetch(`http://localhost:${WEB_PORT}/`, { redirect: 'manual', signal: AbortSignal.timeout(2500) });
      last = `HTTP ${r.status}`;
      try { await r.body?.cancel(); } catch {}
      if (r.status === 200) return;
    } catch (e) { last = e.cause?.code || e.message; }
    await sleep(300);
  }
  fail(`Next.js did not answer on http://localhost:${WEB_PORT} within ${Math.round(timeout / 1000)}s (${last || 'no answer'}).`);
}
async function checkLocal(port, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline && !shuttingDown) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/`, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
      last = `HTTP ${r.status}`;
      try { await r.body?.cancel(); } catch {}
      if (r.status >= 200 && r.status < 400) return true;
    } catch (e) { last = e.cause?.code || e.message; }
    await sleep(300);
  }
  warn(`[!] Local check through the proxy did not pass yet (${last || 'no answer'}).`);
  return false;
}

// ---- auto-update from origin/main ---------------------------------------------------------------------------------
// Keeps `npm run friends` on the latest published main without ever risking local edits: only a clean checkout that is
// strictly behind origin/main is fast-forwarded. Everything else (offline, dirty, ahead, diverged) keeps running locally.
const UPDATE_TIMEOUT = { fetch: 20_000, merge: 120_000 };
function gitSync(args, timeout) {
  try {
    return spawnSync('git', args, {
      cwd: ROOT, encoding: 'utf8', timeout, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, // never hang on a credential prompt; fail and continue
    });
  } catch (e) {
    return { status: null, error: e, stdout: '', stderr: '' };
  }
}
const shortSha = (sha) => String(sha || '').trim().slice(0, 7) || '?';

async function autoUpdate() {
  try {
    const inside = gitSync(['rev-parse', '--is-inside-work-tree'], 10_000);
    if (inside.error || inside.status !== 0 || inside.stdout.trim() !== 'true') return; // not a git clone (e.g. zip download)
    const top = gitSync(['rev-parse', '--show-toplevel'], 10_000);
    const topPath = (top.stdout || '').trim();
    if (top.status !== 0 || !topPath) return;
    const sameRoot = WIN ? resolve(topPath).toLowerCase() === resolve(ROOT).toLowerCase() : resolve(topPath) === resolve(ROOT);
    if (!sameRoot) return; // only manage this project's own checkout, not a parent repository
    if (gitSync(['remote', 'get-url', 'origin'], 10_000).status !== 0) return; // no origin remote: nothing to check

    const couldNotCheck = '[update] could not check origin/main — using local copy';
    const headBefore = (gitSync(['rev-parse', 'HEAD'], 10_000).stdout || '').trim();
    if (!headBefore) return;

    // Explicit refspec so origin/main is updated even in clones with an unusual fetch refspec.
    const fetched = gitSync(['fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], UPDATE_TIMEOUT.fetch);
    if (fetched.error || fetched.status !== 0) { log(couldNotCheck); return; }
    const remote = (gitSync(['rev-parse', '--verify', 'refs/remotes/origin/main'], 10_000).stdout || '').trim();
    if (!remote) { log(couldNotCheck); return; }

    if (headBefore === remote) { log(`[update] already latest (origin/main ${shortSha(remote)})`); return; }

    const ancestorStatus = (a, b) => gitSync(['merge-base', '--is-ancestor', a, b], 10_000).status; // 0 = ancestor, 1 = not
    const behind = ancestorStatus('HEAD', 'origin/main');
    if (behind !== 0 && behind !== 1) { log(couldNotCheck); return; }

    if (behind === 0) {
      // Strictly behind origin/main. Fast-forward only if no tracked file has staged or unstaged changes (untracked/ignored are fine).
      const dirty = gitSync(['status', '--porcelain', '--untracked-files=no'], 15_000);
      if (dirty.error || dirty.status !== 0) { log(couldNotCheck); return; }
      if (dirty.stdout.trim()) {
        warn(`[update] Local copy differs from origin/main (behind ${shortSha(headBefore)} -> ${shortSha(remote)}, with uncommitted changes to tracked files).`);
        warn('[update] Your local edits are never overwritten; friends will run the local version. Commit or stash them, then `git pull` to update.');
        return;
      }
      const merged = gitSync(['merge', '--ff-only', 'origin/main'], UPDATE_TIMEOUT.merge);
      const headAfter = (gitSync(['rev-parse', 'HEAD'], 10_000).stdout || '').trim();
      if (merged.error || merged.status !== 0 || headAfter !== remote) {
        const detail = (merged.error?.message || merged.stderr || '').trim().split(/\r?\n/).filter(Boolean).pop();
        warn(`[update] Local copy differs from origin/main but could not be fast-forwarded${detail ? ` (${detail})` : ''}.`);
        warn('[update] Your local files are kept untouched; friends will run the local version instead.');
        return;
      }
      log(`[update] Fast-forwarded to latest origin/main ${shortSha(headAfter)} (was ${shortSha(headBefore)})`);
      return;
    }

    if (ancestorStatus('origin/main', 'HEAD') === 0) {
      warn('[update] Local copy differs from origin/main (local commits are ahead of origin/main). Your local files are kept untouched; friends will run the local version.');
    } else {
      warn('[update] Local copy differs from origin/main (history has diverged). Your local files are kept untouched; friends will run the local version. Run `git pull` and resolve it to update.');
    }
  } catch (e) {
    warn(`[update] could not check origin/main — using local copy (${e.message})`);
  }
}

// ---- main ---------------------------------------------------------------------------------------------------------
let proxyPort = 8080;

async function main() {
  const opts = parseArgs();
  if (opts.help) { log(HELP); process.exit(0); }
  proxyPort = opts.port;
  if (!opts.noUpdate) await autoUpdate();
  if (CITIES.length === 0 || !CITIES.includes(FIRST)) fail('No built city map found (expected public/map/graph.json and public/heraklion/map/graph.json).');

  const keys = ensureKeys();
  const keysEnv = childEnv(keys);
  const hasDb = !!keysEnv.DATABASE_URL;
  const hasAdmin = !!keysEnv.ADMIN_PASSWORD;

  await preflight(proxyPort);
  const built = await ensureBuild(keys, opts.rebuild, hasDb);
  if (hasDb && !built) await ensureDatabase(keys);

  // In local / LAN mode the city servers listen on all interfaces so a phone or another PC on the same Wi-Fi can
  // reach ws://<this-pc>:5181 directly (the page's WebSocket URL on http:// uses the page hostname and city port).
  // With the tunnel, everything stays on loopback and only the tunnel is public.
  const cityHost = opts.noTunnel ? '0.0.0.0' : '127.0.0.1';
  const proxyHost = opts.noTunnel ? '0.0.0.0' : '127.0.0.1';

  line(`Starting city servers: ${CITIES.map((id) => `${NAMES[id]} :${doorOf(id).port}`).join(', ')}...`);
  const cityEntries = CITIES.map((id) => startCity(id, keys, cityHost));
  const results = await Promise.allSettled(cityEntries.map((entry, i) => waitCity(entry, CITIES[i], READY.city)));
  const running = [];
  for (let i = 0; i < CITIES.length; i++) {
    const id = CITIES[i], entry = cityEntries[i], res = results[i];
    if (res.status === 'fulfilled' && !entry.exited) {
      entry.ready = true;
      targets.set(id, { id, host: '127.0.0.1', port: doorOf(id).port, alive: true });
      running.push(id);
      const free = entry.licences ?? 20;
      log(`[ok] ${NAMES[id]} city server on :${doorOf(id).port} (${free} free licences)`);
    } else {
      const msg = res.status === 'rejected' ? (res.reason?.message || String(res.reason)) : `${NAMES[id]} city server stopped just after starting`;
      if (id === FIRST) { await killEntry(entry); fail(`${msg}\n  Heraklion is the first city and has to run.`); }
      await killEntry(entry);
      warn(`[!] ${msg}\n    Continuing without ${NAMES[id]}: /${id === 'athens' ? 'athens' : id} will not have multiplayer.`);
    }
  }
  if (!running.includes(FIRST)) fail('Heraklion city server is not running.');
  for (const id of CITIES) if (!targets.has(id)) targets.set(id, { id, host: '127.0.0.1', port: doorOf(id).port, alive: false });

  await startProxy(proxyHost);
  log(`[ok] local proxy on ${opts.noTunnel ? `0.0.0.0:${proxyPort} (LAN)` : `127.0.0.1:${proxyPort}`} -> web :${WEB_PORT}, city :5181, athens :5191, thessaloniki :5201`);

  const cloudflare = { url: null, verified: false, error: null };
  const fallback = { url: null, verified: false, error: null };
  let share = null;
  if (!opts.noTunnel) {
    // 1. Cloudflare Quick Tunnel stays primary when its link is reachable within the short wait.
    try {
      const bin = await findCloudflared();
      const tunnel = await startTunnel(bin, proxyPort);
      cloudflare.url = tunnel.url;
      log(`[ok] Cloudflare Quick Tunnel: ${cloudflare.url}`);
      if (opts.cloudflareWait > 0) {
        log(`Waiting up to ${opts.cloudflareWait}s for the Cloudflare link to be reachable...`);
        cloudflare.verified = await tunnelReachable(cloudflare.url, opts.cloudflareWait * 1000, () => !tunnelDown);
      }
      if (cloudflare.verified) log('[ok] Cloudflare link is reachable from the internet');
      else if (tunnelDown) warn('[!] Cloudflare tunnel stopped before its link became reachable.');
      else if (opts.cloudflareWait === 0) warn('[!] Cloudflare reachability wait skipped (FRIENDS_CLOUDFLARE_WAIT=0).');
      else warn(`[!] Cloudflare link is not reachable after ${opts.cloudflareWait}s (trycloudflare DNS can lag 5-15 minutes).`);
    } catch (e) {
      if (shuttingDown) return;
      cloudflare.error = e;
      warn(`[!] Cloudflare Quick Tunnel could not start: ${e.message}`);
    }

    // 2. Free fallback: localhost.run over OpenSSH, only when Cloudflare is not reachable or did not start.
    if (!cloudflare.verified && !shuttingDown) {
      if (opts.noFallback) {
        warn('[!] FRIENDS_NO_FALLBACK=1 is set: not trying the free localhost.run fallback.');
      } else {
        try {
          const ssh = findSsh();
          if (!ssh) throw new Error('OpenSSH (ssh) was not found on PATH or in the usual Git for Windows / Windows OpenSSH folders. Install Git for Windows or OpenSSH Client, or use --no-tunnel.');
          log('Opening the free localhost.run fallback tunnel (OpenSSH, no account)...');
          const fb = await startFallbackTunnel(ssh, proxyPort);
          fallback.url = fb.url;
          const reachable = await tunnelReachable(fallback.url, READY.fallbackReach, () => !fb.entry.exited && !fallbackDown);
          if (!reachable) {
            await killEntry(fb.entry);
            untrack(fb.entry);
            throw new Error(`localhost.run gave ${fallback.url} but it did not answer within ${Math.round(READY.fallbackReach / 1000)}s.`);
          }
          fallback.verified = true;
          log(`[ok] localhost.run fallback tunnel is reachable: ${fallback.url}`);
        } catch (e) {
          if (shuttingDown) return;
          fallback.error = e;
          warn(`[!] Free fallback tunnel (localhost.run) failed: ${e.message}`);
        }
      }
    }
    if (shuttingDown) return;

    // 3. Pick the link to share (and set SITE_URL to it below): reachable Cloudflare > verified fallback > unverified Cloudflare.
    share = pickShareLink({ cloudflareUrl: cloudflare.url, cloudflareVerified: cloudflare.verified, fallbackUrl: fallback.url, fallbackVerified: fallback.verified });
    if (share) shareKind = share.kind;
    if (!share) {
      const extra = fallback.error ? `\n  The free localhost.run fallback also did not work: ${fallback.error.message}` : '';
      if (cloudflare.error) fail(`${cloudflare.error.message}${extra}\n  Local play still works: npm run friends -- --no-tunnel`);
      fail(`No public tunnel could be opened.${extra}\n  Local play still works: npm run friends -- --no-tunnel`);
    }
    if (share.kind === 'fallback') log('[ok] Using the free localhost.run link; the Cloudflare link stays open as an alternate.');
    else if (!share.verified && !tunnelDown) warn(`[!] Could not confirm ${share.url} from here yet; the link is printed below, check it in a browser.`);
  }

  const publicUrl = share?.url || `http://localhost:${proxyPort}`;
  line('Starting Next.js (npm start on :5180)...');
  const webEnv = childEnv(keys, { NEXT_PUBLIC_SOLO: '', CITY_URL: '', SITE_URL: publicUrl, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' });
  const npmStart = npmCommand(['start']);
  const webChild = spawn(npmStart.cmd, npmStart.args, { cwd: ROOT, env: webEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !WIN, ...npmStart.opts });
  const webEntry = track('web', webChild, { label: 'Next.js server', fatal: true, ready: false });
  pipeLines(webChild, '[web]');
  await waitWeb(webEntry, READY.web);
  if (webEntry.exited) fail(`Next.js (npm start) stopped just after starting (${webEntry.error?.message || webEntry.code || webEntry.signal}). See the [web] lines above.`);
  webEntry.ready = true;
  webTarget.alive = true;
  log(`[ok] Next.js ready on http://localhost:${WEB_PORT} (SITE_URL=${publicUrl})`);

  await checkLocal(proxyPort);

  printReady({ noTunnel: opts.noTunnel, share, cloudflareUrl: cloudflare.url, hasDb, hasAdmin, running });
}

function lanAddresses(port) {
  const out = [];
  for (const list of Object.values(networkInterfaces())) for (const a of list || []) {
    if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push(`http://${a.address}:${port}`);
  }
  return [...new Set(out)];
}

function printReady({ noTunnel, share, cloudflareUrl, hasDb, hasAdmin, running }) {
  const shareDown = share?.kind === 'cloudflare' ? tunnelDown : share?.kind === 'fallback' ? fallbackDown : false;
  line();
  line('================================================================');
  if (share && !shareDown) {
    if (share.kind === 'fallback') {
      line('  Share this link with your friends (free localhost.run fallback):');
      line();
      line(`    ${share.url}`);
      line();
      if (cloudflareUrl && !tunnelDown) {
        line('  Cloudflare Quick Tunnel is still open as an alternate (trycloudflare DNS can lag 5-15 min):');
        line(`    ${cloudflareUrl}   (not confirmed reachable yet - may start working later)`);
        line('  Always send the localhost.run link above for now; the Cloudflare one can be a backup later.');
        line();
      }
    } else {
      line('  Share this link with your friends:');
      line();
      line(`    ${share.url}`);
      line();
    }
    line('  They only open it in a browser - no install, no account, no pass.');
    line(`  On this PC: http://localhost:${proxyPort}`);
    if (!share.verified) line('  (Tunnel reachability could not be confirmed yet; give it a few seconds.)');
    if (share.kind === 'fallback') line('  (Next.js SITE_URL is the localhost.run link, so page metadata uses it; pages work on either link.)');
  } else if (noTunnel) {
    line('  Local mode (no tunnel). Open:');
    line(`    http://localhost:${proxyPort}`);
    const lan = lanAddresses(proxyPort);
    for (const u of lan) line(`    ${u}   (same Wi-Fi)`);
    if (!lan.length) line('    (No LAN address found - this PC only.)');
    line('  On the same Wi-Fi, friends open the LAN address above; WebSockets go');
    line('  directly to ports 5181/5191/5201, so allow Node through the firewall if asked.');
  } else {
    line('  Tunnel is down. Local play only:');
    line(`    http://localhost:${proxyPort}`);
  }
  line();
  line(`  Cities: ${running.map((id) => NAMES[id]).join(', ')}${running.length < CITIES.length ? ` (not running: ${CITIES.filter((id) => !running.includes(id)).map((id) => NAMES[id]).join(', ')})` : ''}`);
  if (hasDb) line(`  Database: Postgres from .env.keys (radio, admin${hasAdmin ? ' at /admin' : ' - set ADMIN_PASSWORD for /admin'}, settings, persistence).`);
  else line('  Database: none - city servers run in memory (default 20 free licences per city, no radio or admin). Add DATABASE_URL to .env.keys for those.');
  line('  Keep this window open. Press Ctrl+C to stop everything.');
  line('================================================================');
}

if (isMainModule()) {
  main().then(() => new Promise(() => {})).catch(async (err) => {
    if (!shuttingDown) console.error(`\n[!] ${err?.message || err}`);
    await shutdown(1, false);
  });
}
