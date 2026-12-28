// Resolver for src/ui/sale.js. Upstream owns the sale pages; the fork prints
// the Heraklion wordmark and the short pass name on the finer pass page.
export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  if (!out.includes("import { passName } from './bits.js';")) {
    const anchor = "import { lasts } from '../game/lasts.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}\nimport { passName } from './bits.js';`);
  }
  const h2Re = /^[ \t]*<h2 aria-label="\$\{fine\.name\}">.*$/m;
  const forkH2 = h2Re.exec(ours)?.[0];
  if (!forkH2 || !forkH2.includes('passName(fine.name)') || !h2Re.test(out)) return null;
  out = out.replace(h2Re, () => forkH2);
  if (!out.includes('passName(fine.name)') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
