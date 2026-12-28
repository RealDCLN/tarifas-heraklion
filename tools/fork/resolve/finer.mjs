// Resolver for src/ui/finer.js. Upstream owns the ticket logic; the fork prints
// the short pass name (brand dropped) and puts the full name in the title.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  if (!out.includes("import { passName } from './bits.js';")) {
    const anchor = "import { lasts } from '../game/lasts.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}\nimport { passName } from './bits.js';`);
  }
  if (!out.includes("put('b span', passName(fine.name));")) {
    const anchor = "  put('b span', fine.name);";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => "  t.title = fine.name; // the whole name on hover; on the button itself only what fits beside the crest and the price\n  put('b span', passName(fine.name));");
  }
  if (!out.includes('passName(fine.name)') || !out.includes('t.title = fine.name') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
