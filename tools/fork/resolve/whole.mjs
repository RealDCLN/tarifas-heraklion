// Resolver for conflicts in src/ui/whole.js. The fork's fullscreen key follows
// src/ui/keybinds.js; everything else starts from upstream.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  let out = theirs;

  if (!out.includes("import { keybinds } from './keybinds.js';")) {
    const anchor = "import { TOUCH, awake } from './touch.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { keybinds } from './keybinds.js';`);
  }
  if (!out.includes("keybinds.eventCode(e) === 'KeyU'")) {
    const old = "if (e.code === 'KeyU') note(), void turn(); // far from the keys one drives with";
    if (!out.includes(old)) return null; // upstream changed the fullscreen key: port it by hand
    out = out.replace(old, "if (keybinds.eventCode(e) === 'KeyU') note(), void turn(); // far from the keys one drives with");
  }
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  if (!out.includes("import { keybinds } from './keybinds.js';") || !out.includes("keybinds.eventCode(e) === 'KeyU'")) return null;
  return out;
}
