// Resolver for conflicts in src/ui/bits.js. Starts from upstream and keeps the
// fork's pass-name/talkless helpers and key help that follows the player's bindings.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string' || typeof base !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = theirs;

  if (!out.includes("import { keybinds } from './keybinds.js';")) {
    const head = '// Small things that the menu and the rest of the page share.';
    if (!out.includes(head)) return null;
    out = out.replace(head, () => `${head}${nl}import { keybinds } from './keybinds.js';${nl}`);
  }

  if (!out.includes('export const passName =')) {
    const crest = /^(export const CREST = .*)$/m;
    const m = out.match(crest);
    const oursLine = ours.match(/^\/\*\* The short name of a pass[\s\S]*?\nexport const passName = .*$/m);
    if (!m || !oursLine) return null;
    const end = m.index + m[0].length;
    out = out.slice(0, end) + nl + norm(oursLine[0]) + out.slice(end);
  }

  // keyList(): dynamic keyboard rows and unchanged controller rows. Only replace
  // the block when upstream has not changed it since the merge base.
  {
    const start = '/** The keys, or the buttons of a controller for whoever drives with one.';
    const end = 'export const SIDES =';
    const bi = base.indexOf(start), bj = base.indexOf(end, bi >= 0 ? bi : 0);
    const ti = out.indexOf(start), tj = out.indexOf(end, ti >= 0 ? ti : 0);
    const oi = ours.indexOf(start), oj = ours.indexOf(end, oi >= 0 ? oi : 0);
    if (bi < 0 || bj < 0 || ti < 0 || tj < 0 || oi < 0 || oj < 0) return null;
    if (norm(base.slice(bi, bj)) !== norm(out.slice(ti, tj))) {
      if (!out.slice(ti, tj).includes('keybinds.onChange') || !out.slice(ti, tj).includes('export const talkless =')) return null; // upstream changed this block: update the rows by hand
    } else {
      const block = norm(ours.slice(oi, oj));
      if (!block.includes('keybinds.onChange') || !block.includes('export const talkless =')) return null;
      out = out.slice(0, ti) + block + out.slice(tj);
    }
  }
  // Fork static key row for the helicopter air taxi (the live HUD label comes from keybinds).
  {
    const line = out.match(/^export const MORE = \[.*\];[ \t]*\r?$/m);
    if (!line) return null;
    if (!line[0].includes("'Αεροταξί'")) out = out.replace(line[0], (s) => s.replace(/\];([ \t]*\r?)$/, "], ['I', 'Αεροταξί']];$1"));
  }

  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  if (
    !out.includes("import { keybinds } from './keybinds.js';") ||
    !out.includes('export const passName =') ||
    !out.includes('keybinds.onChange') ||
    !out.includes('export const talkless =') ||
    !out.includes("'Αεροταξί'")
  ) return null;
  return out;
}
