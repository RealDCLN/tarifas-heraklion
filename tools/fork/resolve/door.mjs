// Resolver for src/ui/door.js. The fork points banned/near players to GitHub
// issues (ISSUES_URL) instead of the upstream author's hello@tarifas.cab mailto.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  if (!out.includes("import { ISSUES_URL } from '../links.js';")) {
    const anchor = "import { euros, till } from './pay.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}\nimport { ISSUES_URL } from '../links.js';`);
  }
  for (const key of ['banned', 'near']) {
    const re = new RegExp(`^[ \\t]*${key}: \\[.*$`, 'm');
    const fl = re.exec(ours)?.[0], tl = re.exec(theirs)?.[0];
    if (!fl || !tl) return null;
    if (tl === fl) continue;
    if (typeof base === 'string') {
      const bl = re.exec(base)?.[0];
      if (!bl || tl !== bl) return null; // upstream changed this message: integrate by hand
    }
    out = out.replace(re, () => fl);
  }
  if (!out.includes('ISSUES_URL') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
