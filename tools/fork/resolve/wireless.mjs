// Resolver for conflicts in src/game/wireless.js. The fork moves the wireless's
// two keys (C talk, L on/off) into the keybind editor and prints live labels.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string' || typeof base !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = theirs;

  if (!out.includes("import { keyLabel, keybinds } from '../ui/keybinds.js';")) {
    const anchor = "import { cap } from '../ui/bits.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { keyLabel, keybinds } from '../ui/keybinds.js';`);
  }
  if (!out.includes("cap('y', keyLabel('wirelessPTT'))")) {
    if (!out.includes("cap('y', 'C')")) return null;
    out = out.replace("cap('y', 'C')", "cap('y', keyLabel('wirelessPTT'))");
  }

  // Constructor: subscription for the printed key and keybind-aware listeners.
  {
    const start = "this.key = e.querySelector('.key');";
    const end = "window.addEventListener('keydown', (ev) => (this.sign";
    const bi = base.indexOf(start), bj = base.indexOf(end, bi >= 0 ? bi : 0);
    const ti = out.indexOf(start), tj = out.indexOf(end, ti >= 0 ? ti : 0);
    const oi = ours.indexOf(start), oj = ours.indexOf(end, oi >= 0 ? oi : 0);
    if (bi < 0 || bj < 0 || ti < 0 || tj < 0 || oi < 0 || oj < 0) return null;
    // The base and theirs are both upstream versions of the constructor.
    if (norm(base.slice(bi, bj)) !== norm(out.slice(ti, tj))) {
      if (!out.slice(ti, tj).includes('keybinds.onChange')) return null; // upstream changed its listeners
    } else if (!out.slice(ti, tj).includes('keybinds.onChange')) {
      out = out.slice(0, ti) + norm(ours.slice(oi, oj)) + out.slice(tj);
    }
  }

  if (!out.includes('this.offKeys?.();')) {
    const re = /^([ \t]*)this\.life\.abort\(\);[ \t]*$/m;
    const m = out.match(re);
    if (!m) return null;
    out = out.replace(re, `${m[0]}${nl}${m[1]}this.offKeys?.();`);
  }
  if (!out.includes("keyLabel('wireless')")) {
    const old = ": 'Ο ασύρματος έκλεισε. Με L ανοίγει ξανά'";
    if (!out.includes(old)) return null;
    out = out.replace(old, ": `Ο ασύρματος έκλεισε. Με ${keyLabel('wireless')} ανοίγει ξανά`");
  }
  if (!out.includes("keyLabel('wirelessPTT')} και μιλήστε")) {
    const old = "this.g.touch ? 'Έτοιμο. Κρατήστε το κουμπί και μιλήστε' : 'Έτοιμο. Κρατήστε το C και μιλήστε'";
    if (!out.includes(old)) return null;
    out = out.replace(old, "this.g.touch ? 'Έτοιμο. Κρατήστε το κουμπί και μιλήστε' : `Έτοιμο. Κρατήστε το ${keyLabel('wirelessPTT')} και μιλήστε`");
  }
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  if (
    !out.includes("import { keyLabel, keybinds } from '../ui/keybinds.js';") ||
    !out.includes('keybinds.onChange') ||
    !out.includes('keybinds.eventAction(ev)') ||
    !out.includes('this.offKeys?.();') ||
    !out.includes("keyLabel('wireless')") ||
    !out.includes("keyLabel('wirelessPTT')} και μιλήστε")
  ) return null;
  return out;
}
