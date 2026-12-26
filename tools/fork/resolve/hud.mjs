/**
 * Resolver for src/ui/hud.js.
 *
 * Starts from upstream (`theirs`) so its new receipt/swap and map-rank changes stay,
 * then ports the Heraklion fork's HUD work:
 *   - removes the Instagram/Follow line and its PAGE import;
 *   - adds the "you are here" location card and its hidden teleport panel;
 *   - draws the player's own cab/edge marker on the map;
 *   - keeps the map centered on the cab when it opens.
 *
 * Large fork-only blocks are taken verbatim from `ours`, so they stay in sync with
 * the fork without being duplicated here. Returns the merged file or null.
 */
export default function resolve({ path, base, ours, theirs }) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = theirs;

  // --- imports ---
  // Fork removes the social Follow page/import.
  out = out.replace(/^import \{ PAGE \} from '\.\.\/game\/follow\.js';[ \t]*\r?\n/m, '');

  if (!out.includes("import { locate } from './locate.js';")) {
    const anchor = "import { brief } from '../game/onair.js';";
    const at = out.indexOf(anchor);
    if (at < 0) return null;
    const end = at + anchor.length;
    out =
      out.slice(0, end) +
      `${nl}import { locate } from './locate.js';${nl}import { catalogue, isUnlocked, matchesCode, rememberUnlock, search } from './teleport.js';` +
      out.slice(end);
  }

  // Fork keybinds: its labels follow the player's bindings on the fixed HUD buttons.
  if (!out.includes("import { keyLabel, keybinds } from './keybinds.js';")) {
    const anchor = "import { locate } from './locate.js';";
    const at = out.indexOf(anchor);
    if (at < 0) return null;
    out = out.slice(0, at + anchor.length) + `${nl}import { keyLabel, keybinds } from './keybinds.js';` + out.slice(at + anchor.length);
  }

  // --- remove the Follow line from the keys bar and its method ---
  out = out.replace(/<a class="onair insta" href="\$\{PAGE\}"[^`]*?<\/a>/g, '');
  out = out.replace(
    /[ \t]*\/\*\*[^\r\n]*\*\/\r?\n[ \t]*follow\(on\) \{\r?\n[ \t]*const a = this\.kb\.children\[3\];[\s\S]*?\r?\n[ \t]*\}\r?\n/,
    '',
  );

  // --- PaperMap constructor: location card + hidden teleport hook ---
  {
    const startAnchor = '    root.append(this.c, this.spot, this.shut);';
    const endAnchor = '    this.view = null;';
    const oi = ours.indexOf(startAnchor);
    if (oi < 0) return null;
    const oj = ours.indexOf(endAnchor, oi + startAnchor.length);
    if (oj < 0) return null;
    // Additions only, without the leading newline, so they sit between the existing two lines.
    const ctorAdd = norm(ours.slice(oi + startAnchor.length, oj)).replace(/^\r?\n/, '');
    if (!out.includes('this.buildHere(root)')) {
      const ri = out.indexOf(startAnchor);
      if (ri < 0) return null;
      const vi = out.indexOf(endAnchor, ri + startAnchor.length);
      if (vi < 0) return null;
      out = out.slice(0, vi) + ctorAdd + out.slice(vi);
    }
  }

  // --- PaperMap methods: here card, passphrase gate, teleport panel ---
  {
    const methodsStart = '  /** The card at the top right of the map:';
    const toggleAnchor = '  toggle(on = !this.open) {';
    const mi = ours.indexOf(methodsStart);
    const mj = ours.indexOf(toggleAnchor, mi >= 0 ? mi : 0);
    if (mi < 0 || mj < 0) return null;
    const methodsBlock = norm(ours.slice(mi, mj));
    if (!out.includes('  buildHere(root) {')) {
      const ti = out.indexOf(toggleAnchor);
      if (ti < 0) return null;
      out = out.slice(0, ti) + methodsBlock + out.slice(ti);
    }
  }

  // --- PaperMap.toggle: close transient UI, keep the cab in sight on open ---
  {
    const oldHereLine = "    if (!on && this.here) (this.here = null), this.spot.classList.remove('on');";
    if (out.includes(oldHereLine) && !out.includes('this.shutGate?.();')) {
      const replacement =
        `    if (!on) {${nl}` +
        `      this.shutGate?.(); // a passphrase half typed is not left over the street${nl}` +
        `      this.openTeleport(false);${nl}` +
        `      this.hereCard?.classList.remove('on');${nl}` +
        `    }${nl}` +
        oldHereLine;
      out = out.replace(oldHereLine, () => replacement);
    }

    const oldViewLine =
      '    this.view ??= this.mark ? this.both() : { ...this.part, k: Math.min(innerWidth, innerHeight) / 6200 };';
    if (out.includes(oldViewLine) && !out.includes('const home = () =>')) {
      const replacement =
        `    const home = () => ({ ...this.part, k: Math.min(innerWidth, innerHeight) / 6200 });${nl}` +
        `    this.view ??= this.mark ? this.both() : home();${nl}` +
        `    if (this.car && !this.here && !this.mark && !this.inSight()) this.view = home(); // the cab is always in sight when its map opens${nl}` +
        `    this.hereCard?.classList.add('on');${nl}` +
        `    this.sayHere();`;
      out = out.replace(oldViewLine, () => replacement);
    }
  }

  // --- over(): own cab marker and edge pointer ---
  {
    const oldGuideLine =
      '    if (this.guide && !this.here) cab(g, (this.car.x - x) * k + W / 2, (this.car.z - z) * k + H / 2, this.car.h, 0.7); // it knows where it is';
    if (out.includes(oldGuideLine)) {
      const replacement =
        `    if (this.car && !this.here) this.markHere(g, W, H); // where the driver is, turned the way the cab faces${nl}` +
        `    if (this.open) this.sayHere();`;
      out = out.replace(oldGuideLine, () => replacement);
    }
  }

  // --- draw/way(): fork no longer shows the "map does not show where you are" note ---
  out = out.replace(
    /\r?\n[ \t]*\/\/ many wait for themselves[^\r\n]*\r?\n[ \t]*if \(this\.car && !this\.guide && !this\.here\) say\([^\r\n]*\r?\n/,
    nl,
  );

  // --- keybind labels on the fixed HUD buttons ---
  out = out.replace(/cap\('up', 'T'\)/g, "cap('up', keyLabel('arrow'))");
  {
    const startAnchor = '    this.jb.append(this.note, this.kick, this.new);';
    const endAnchor = '  /** under: the same in the player\'s language. */';
    if (!out.includes('keybinds.onChange(() => this.labels())')) {
      const oi = ours.indexOf(startAnchor), oj = ours.indexOf(endAnchor, oi >= 0 ? oi : 0), ti = out.indexOf(startAnchor), tj = out.indexOf(endAnchor, ti >= 0 ? ti : 0);
      if (oi < 0 || oj < 0 || ti < 0 || tj < 0) return null;
      out = out.slice(0, ti + startAnchor.length) + norm(ours.slice(oi + startAnchor.length, oj)) + out.slice(tj);
    }
  }
  if (!out.includes("if (key === 'Space') key = keyLabel('talk');")) {
    const anchor = "    if (key === 'Tap' && this.pad?.on) key = 'Space'; // with a controller at a phone the button is held";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}    if (key === 'Space') key = keyLabel('talk'); // keybinds.js`);
  }
  out = out.replace('<kbd class="for-keys">0</kbd>', "<kbd class=\"for-keys\">${esc(keyLabel('silence'))}</kbd>");
  out = out.replace(/<kbd>O<\/kbd>/g, "<kbd>${esc(keyLabel('visit'))}</kbd>");
  out = out.replace('<kbd>P</kbd>', "<kbd>${esc(keyLabel('send'))}</kbd>");

  // --- markHere / markEdge methods ---
  {
    const markStart = "  /** The player's cab on the map:";
    const wayStart = '  /** What the GPS has in mind, in pen:';
    const bi = ours.indexOf(markStart);
    const bj = ours.indexOf(wayStart, bi >= 0 ? bi : 0);
    if (bi < 0 || bj < 0) return null;
    const markBlock = norm(ours.slice(bi, bj));
    if (!out.includes('  markHere(g, W, H) {')) {
      const wi = out.indexOf(wayStart);
      if (wi < 0) return null;
      out = out.slice(0, wi) + markBlock + out.slice(wi);
    }
  }

  // Sanity: fork wiring is present, social Follow and conflicts are not.
  if (
    !out.includes('this.buildHere(root)') ||
    !out.includes('markHere(g, W, H)') ||
    !out.includes("import { keyLabel, keybinds } from './keybinds.js';") ||
    !out.includes('keybinds.onChange(() => this.labels())') ||
    !out.includes("keyLabel('talk')") ||
    !out.includes("keyLabel('silence')") ||
    !out.includes("keyLabel('visit')") ||
    !out.includes("keyLabel('send')") ||
    /from '\.\.\/game\/follow\.js'/.test(out) ||
    /^[ \t]*follow\(on\) \{/m.test(out) ||
    out.includes('this.car && !this.guide && !this.here')
  ) {
    return null;
  }
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;

  return out;
}
