// Resolver for conflicts in src/game/wireless.js. Upstream reworked the
// wireless (new "ways" button and radio modes); this starts from upstream's
// version and re-applies the fork's keybind changes: live labels from keybinds
// and keybinding-aware listeners.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string' || typeof base !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = norm(theirs);

  // Replace one exact occurrence; refuse ambiguous or missing anchors.
  const swap = (from, to) => {
    const i = out.indexOf(from);
    if (i < 0 || out.indexOf(from, i + from.length) >= 0) return false;
    out = out.slice(0, i) + to + out.slice(i + from.length);
    return true;
  };

  const importLine = "import { keyLabel, keybinds } from '../ui/keybinds.js';";
  if (!out.includes(importLine)) {
    const capImport = "import { cap } from '../ui/bits.js';";
    if (!swap(capImport, `${capImport}${nl}${importLine}`)) return null;
  }

  // The key button keeps upstream's extra "ways" button beside it.
  if (!out.includes("cap('y', keyLabel('wirelessPTT'))")) {
    if (!swap("${cap('y', 'C')}", "${cap('y', keyLabel('wirelessPTT'))}")) return null;
  }

  // Constructor: subscribe to keybind changes and update the printed key.
  if (!out.includes('keybinds.onChange')) {
    const re = /^([ \t]*)this\.life = new AbortController\(\);[ \t]*$/gm;
    const matches = [...out.matchAll(re)];
    if (matches.length !== 1) return null;
    const m = matches[0];
    const ind = m[1];
    const block = [
      'this.offKeys = keybinds.onChange(() => {',
      "const k = this.key?.querySelector('kbd');",
      "if (k) k.textContent = keyLabel('wirelessPTT');",
      '});',
    ].join(`${nl}${ind}`);
    out = out.replace(re, () => `${m[0]}${nl}${ind}${block}`);
  }

  // Keydown: replace only the two wireless keys, keeping upstream's Tab/ways
  // handler that follows them in the same listener.
  if (!out.includes("if (action === 'wirelessPTT') this.press();")) {
    const oldKey = [
      "      if (ev.code === 'KeyC') this.press();",
      "      if (ev.code === 'KeyL') this.turn(!this.on); // beside K, which does the same for the passenger's voice. On X, where it was, the indicator is",
    ].join(nl);
    const newKey = [
      '      const action = keybinds.eventAction(ev);',
      "      if (action === 'wirelessPTT') this.press();",
      "      if (action === 'wireless') this.turn(!this.on); // the fork's settings can move these two; by default C talks and L switches it",
    ].join(nl);
    if (!swap(oldKey, newKey)) return null;
  }
  if (!out.includes("keybinds.eventAction(ev) === 'wirelessPTT' && this.release()")) {
    if (!swap("listen('keyup', (ev) => ev.code === 'KeyC' && this.release());", "listen('keyup', (ev) => keybinds.eventAction(ev) === 'wirelessPTT' && this.release());")) return null;
  }

  // Cleanup of the keybind subscription.
  if (!out.includes('this.offKeys?.();')) {
    const re = /^([ \t]*)this\.life\.abort\(\);[ \t]*$/gm;
    const matches = [...out.matchAll(re)];
    if (matches.length !== 1) return null;
    const m = matches[0];
    out = out.replace(re, () => `${m[0]}${nl}${m[1]}this.offKeys?.();`);
  }

  // Live labels in the two toasts that name the keys.
  if (!out.includes("keyLabel('wireless')")) {
    if (!swap("'Ο ασύρματος έκλεισε. Με L ανοίγει ξανά'", "`Ο ασύρματος έκλεισε. Με ${keyLabel('wireless')} ανοίγει ξανά`")) return null;
  }
  if (!out.includes("${keyLabel('wirelessPTT')} και μιλήστε")) {
    if (!swap("'Έτοιμο. Κρατήστε το C και μιλήστε'", "`Έτοιμο. Κρατήστε το ${keyLabel('wirelessPTT')} και μιλήστε`")) return null;
  }

  // Fork identity: no hello@tarifas.cab; point scold messages to the fork's GitHub issues.
  if (!out.includes("import { ISSUES_URL } from '../links.js';")) {
    out = out.replace(importLine, () => `${importLine}${nl}import { ISSUES_URL } from '../links.js';`);
  }
  if (out.includes('hello@tarifas.cab')) {
    out = out.replaceAll('γράψτε μας στο hello@tarifas.cab με τον κωδικό ${who}.', 'γράψτε μας στο GitHub (${ISSUES_URL}) με τον κωδικό ${who}.');
  }
  if (out.includes('hello@tarifas.cab')) return null;

  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  const required = [
    importLine,
    "cap('y', keyLabel('wirelessPTT'))",
    'keybinds.onChange',
    "if (action === 'wirelessPTT') this.press();",
    "if (action === 'wireless') this.turn(!this.on);",
    "keybinds.eventAction(ev) === 'wirelessPTT' && this.release()",
    'this.offKeys?.();',
    "keyLabel('wireless')",
    "${keyLabel('wirelessPTT')} και μιλήστε",
    "import { ISSUES_URL } from '../links.js';",
    'GitHub (${ISSUES_URL}) με τον κωδικό ${who}.',
  ];
  if (!required.every((s) => out.includes(s))) return null;
  return out;
}
