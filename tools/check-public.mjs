// Checks that this public repository contains no private or generated local files and no obvious secrets.
//   node tools/check-public.mjs     (npm run hygiene; also run by CI and the upstream sync workflow)
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const FORBIDDEN = [
  [/^\.env(?:\.|$)/, /^\.env\.example$/, 'environment file (only .env.example belongs here)'],
  [/^\.env\.keys$/, null, 'private keys file'],
  [/^\.data\//, null, 'local database folder'],
  [/^data\//, null, 'raw/generated data folder'],
  [/^\.venv\//, null, 'Python virtualenv'],
  [/^node_modules\//, null, 'dependencies folder'],
  [/^\.next(?:\/|$)/, null, 'Next.js build folder'],
  [/^\.vercel\//, null, 'Vercel CLI folder'],
  [/^\.claude\//, null, 'local assistant config folder'],
  [/^public\/pieces\//, null, 'generated map pieces (built by tools/pieces.mjs)'],
  [/^public\/[^/]+\/pieces\//, null, 'generated map pieces (built by tools/pieces.mjs)'],
  [/(?:^|\/)(?:\.npmrc|\.netrc|\.pypirc|known_hosts)$/i, null, 'credential/config file'],
  [/\.(?:pem|key|p12|pfx|ppk|kdbx|ovpn)$/i, null, 'key or credential file'],
  [/(?:^|\/)id_(?:rsa|ed25519|ecdsa)$/i, null, 'private key file'],
  [/(?:^|\/)(?:cookies?|credentials?)(?:\.[^/]+)?$/i, null, 'cookie/credential file'],
  [/\.(?:sqlite|sqlite3|db)$/i, null, 'database file'],
  [/\.log$/i, null, 'log file'],
  [/\.tsbuildinfo$/i, null, 'TypeScript build info'],
];

const SECRETS = [
  ['private key', /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{20,}\b/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}\b/],
  ['Stripe key', /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{20,}\b/],
  ['Stripe webhook secret', /\bwhsec_[A-Za-z0-9]{20,}\b/],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['ElevenLabs key', /\bsk_[a-f0-9]{32,}\b/],
  ['Resend key', /\bre_[A-Za-z0-9_]{20,}\b/],
  ['npm token', /\bnpm_[A-Za-z0-9]{30,}\b/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{30,}\b/],
  ['Google OAuth secret', /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{10,}\b/],
  ['Windows user path', /[A-Za-z]:\\Users\\/],
  ['Unix user home path', /\/(?:Users|home)\/[A-Za-z0-9._-]+\//],
];

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(Boolean);
const problems = [];
const isTest = (f) => /(?:^|\/)(?:.*\.)?test\.(?:ts|js)$|^tools\/test\.mjs$/.test(f);

for (const f of files) {
  const path = f.replaceAll('\\', '/');
  for (const [re, unless, why] of FORBIDDEN) {
    if (re.test(path) && !(unless && unless.test(path))) problems.push(`${path}: forbidden path — ${why}`);
  }
  if (isTest(path) || /\.(?:mp3|avif|jpg|jpeg|png|ico|bin|ttf|woff2?|wasm|zip|gz|br)$/i.test(path)) continue;
  let stat;
  try { stat = statSync(f); } catch { continue; }
  if (stat.size > 2 * 1024 * 1024) continue; // large generated/text assets are not where keys are kept; review by hand if needed
  let text;
  try { const b = readFileSync(f); if (b.includes(0)) continue; text = b.toString('utf8'); } catch { continue; }
  for (const [name, re] of SECRETS) if (re.test(text)) problems.push(`${path}: looks like a ${name}`);
}

if (problems.length) {
  console.error('Public repository check failed:\n' + [...new Set(problems)].map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`Public repository check passed (${files.length} tracked files).`);
