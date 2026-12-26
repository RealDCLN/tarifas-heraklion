// Resolver for conflicts in src/game/talk.js. Starts from upstream and reapplies
// the fork's draft-city/offline talking adaptations and live talk-key labels.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  let out = theirs;

  if (!out.includes("import { keybinds } from '../ui/keybinds.js';")) {
    const anchor = "import { Ears } from '../ui/ears.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { keybinds } from '../ui/keybinds.js';`);
  }

  // Fork: the city's own openers/talks come first, and a draft city reads them on the subtitle.
  if (!out.includes('plain: v.plain ??')) {
    const old = 'plain: v.paid !== undefined && !v.think';
    if (!out.includes(old)) return null; // upstream changed the talk status shape
    out = out.replace(old, 'plain: v.plain ?? (v.paid !== undefined && !v.think)');
  }
  if (!out.includes('on || ((this.can = { ...this.can')) {
    const old = 'ready.then((on) => on || (this.can = {})); // nobody to write it down: no conversations';
    if (!out.includes(old)) return null; // upstream changed the ready fallback
    out = out.replace(old, 'ready.then((on) => on || ((this.can = { ...this.can, hear: false, speak: false, quick: false, think: false, plain: true }), this.g.hud.plain(true))); // nobody to write it down: no conversations, and the page says so');
  }
  if (!out.includes('TALK.draft &&')) {
    const start = '  /** Nobody can answer them, or there is no microphone:';
    const end = '    if (!o) return false;';
    const oi = ours.indexOf(start), oj = ours.indexOf(end, oi >= 0 ? oi : 0);
    const ti = out.indexOf(start), tj = out.indexOf(end, ti >= 0 ? ti : 0);
    if (oi < 0 || oj < 0 || ti < 0 || tj < 0) return null;
    const block = ours.slice(oi, oj).replace(/\r?\n/g, nl);
    if (!block.includes('TALK.draft &&')) return null;
    out = out.slice(0, ti) + block + out.slice(tj);
  }

  // Fork keybinds: live labels for the microphone bar and short-press hint.
  out = out.replace(/this\.g\.touch \? 'Tap' : 'Space'/g, "this.g.touch ? 'Tap' : keybinds.label('talk')");
  out = out.replace(": 'Space'} όσο μιλάτε", ": keybinds.label('talk')} όσο μιλάτε");
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  if (!out.includes("import { keybinds } from '../ui/keybinds.js';")) return null;
  if (!out.includes('plain: v.plain ??') || !out.includes('on || ((this.can = { ...this.can') || !out.includes('TALK.draft &&')) return null;
  if (out.includes("this.g.touch ? 'Tap' : 'Space'") || out.includes(": 'Space'} όσο μιλάτε")) return null;
  if ((out.match(/keybinds\.label\('talk'\)/g) || []).length < 2) return null;
  return out;
}
