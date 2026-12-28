// Resolver for conflicts in src/ui/options.js. Starts from upstream and reapplies
// the fork's keybind editor and live switch labels.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = theirs;

  const bits = "import { el, keyList } from './bits.js';";
  if (!out.includes("import { keybindsPanel } from './keybinds-panel.js';")) {
    if (!out.includes(bits)) return null;
    out = out.replace(bits, () => `${bits}${nl}import { keybinds } from './keybinds.js';${nl}import { keybindsPanel } from './keybinds-panel.js';`);
  }
  // Fork Δύσκολη λειτουργία switch before the first shift too (at the wheel it comes with main's switches).
  if (!out.includes("import { hard } from '../game/hard.js';")) {
    const anchor = "import { driver } from '../game/driver.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { hard } from '../game/hard.js';`);
  }
  {
    const old = 'const graphics = hud.graphics.part(!!street, () => sheets.back()), all = [full, ...(street ? this.switches() : [])].filter(Boolean).map((s) => toggle(s, tell)), [shift, by] = gears(hud, tell), { pad } = hud;';
    const next = "const graphics = hud.graphics.part(!!street, () => sheets.back()), hardMode = street ? null : { name: 'Δύσκολη λειτουργία', now: () => hard.on, turn: () => hud.onHard?.() }, all = [full, hardMode, ...(street ? this.switches() : [])].filter(Boolean).map((s) => toggle(s, tell)), [shift, by] = gears(hud, tell), { pad } = hud;";
    if (!out.includes(next)) {
      if (!out.includes(old)) return null; // upstream changed the options list: look at it by hand
      out = out.replace(old, () => next);
    }
  }

  // toggle(): the fork accepts a function for a live key label. Only replace the
  // block when upstream has not rewritten it since the merge base.
  {
    const start = '/** Something that is on or off.';
    const end = '/** A line that leads to a page of its own:';
    if (typeof base === 'string' && base.includes(start) && base.includes(end)) {
      const bi = base.indexOf(start), bj = base.indexOf(end, bi);
      const ti = out.indexOf(start), tj = out.indexOf(end, ti >= 0 ? ti : 0);
      const oi = ours.indexOf(start), oj = ours.indexOf(end, oi >= 0 ? oi : 0);
      if (ti < 0 || tj < 0 || oi < 0 || oj < 0) return null;
      if (norm(base.slice(bi, bj)) !== norm(out.slice(ti, tj))) return null; // upstream changed toggle()
      if (!out.slice(ti, tj).includes("typeof key === 'function'")) out = out.slice(0, ti) + norm(ours.slice(oi, oj)) + out.slice(tj);
    } else if (!out.includes("typeof key === 'function'")) {
      return null;
    }
  }

  if (!out.includes("key: () => keybinds.label('fullscreen')")) {
    const re = /(name: 'Πλήρης οθόνη', key: )'U'/;
    if (!re.test(out)) return null;
    out = out.replace(re, "$1() => keybinds.label('fullscreen')");
  }
  if (!out.includes('keybindsPanel()')) {
    const re = /(^[ \t]*)page\.append\(graphics, \.\.\.all, /m;
    const m = out.match(re);
    if (!m) return null;
    out = out.replace(re, `${m[1]}const keys = keybindsPanel();${nl}${m[0]}`);
  }
  if (!out.includes(', keys);')) {
    const re = /^(.*page\.append\(graphics, [^\n]*who\(hud\))\);[ \t]*$/m;
    if (!re.test(out)) return null;
    out = out.replace(re, '$1, keys);');
  }
  if (!out.includes('keys.close()')) {
    const old = 'sheets.gone = () => (clearInterval(beat), stop.abort());';
    if (!out.includes(old)) return null;
    out = out.replace(old, 'sheets.gone = () => (clearInterval(beat), stop.abort(), keys.close());');
  }
  // The solo site has no server: hide the career and device-move pages there.
  if (!out.includes("const SOLO = process.env.NEXT_PUBLIC_SOLO === '1';")) {
    const anchor = "import { CAN, turn, whole } from './whole.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}\n\nconst SOLO = process.env.NEXT_PUBLIC_SOLO === '1'; // the public site has no server: no career or device-move pages`);
  }
  if (!out.includes('!SOLO && street?.career')) {
    const a = "...(street?.career ? [leads('Η καριέρα σας', street.career)] : [])";
    const b = "...(!SOLO && street?.career ? [leads('Η καριέρα σας', street.career)] : [])";
    if (!out.includes(a)) return null;
    out = out.replace(a, () => b);
  }
  if (!out.includes('!SOLO && move')) {
    const a = "leads('Συνέχεια σε άλλη συσκευή', move)";
    const b = "...(!SOLO && move ? [leads('Συνέχεια σε άλλη συσκευή', move)] : [])";
    if (!out.includes(a)) return null;
    out = out.replace(a, () => b);
  }
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  if (
    !out.includes("import { keybinds } from './keybinds.js';") ||
    !out.includes("const SOLO = process.env.NEXT_PUBLIC_SOLO === '1';") ||
    !out.includes('!SOLO && street?.career') ||
    !out.includes('!SOLO && move') ||
    !out.includes("import { keybindsPanel } from './keybinds-panel.js';") ||
    !out.includes("import { hard } from '../game/hard.js';") ||
    !out.includes("hardMode = street ? null : { name: 'Δύσκολη λειτουργία'") ||
    !out.includes("typeof key === 'function'") ||
    !out.includes("key: () => keybinds.label('fullscreen')") ||
    !out.includes('const keys = keybindsPanel();') ||
    !out.includes(', keys);') ||
    !out.includes('keys.close()')
  ) return null;
  return out;
}
