// Resolver for src/ui/bits.test.js. Keep upstream's new bits tests and append
// the fork's tests for passName() and talkless().
export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  const impRe = /^import \{([^}]*)\} from '\.\/bits\.js';$/m;
  const m = impRe.exec(out);
  if (!m) return null;
  let names = m[1].split(',').map((s) => s.trim()).filter(Boolean);
  for (const n of ['passName', 'talkless']) if (!names.includes(n)) names.push(n);
  names = names.sort();
  out = out.replace(impRe, () => `import { ${names.join(', ')} } from './bits.js';`);
  const forkStart = "\ntest('a pass on a ticket";
  const fi = ours.indexOf(forkStart);
  if (fi < 0) return null;
  const block = ours.slice(fi).trim();
  if (!block.includes('passName') || !block.includes('talkless')) return null;
  if (!out.includes("test('a pass on a ticket")) {
    out = out.replace(/\s*$/, '') + '\n\n' + block + '\n';
  }
  if (!out.includes('passName') || !out.includes('talkless') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
