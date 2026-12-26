// Resolver for conflicts in src/game/tips.js. The fork prints the player's
// live keybind labels on tips and on the blocked/reverse hint.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  let out = theirs;

  if (!out.includes("import { keybinds } from '../ui/keybinds.js';")) {
    const anchor = "import { bought } from './bought.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { keybinds } from '../ui/keybinds.js';`);
  }

  const addAction = (id, key, action) => {
    const start = `{ id: '${id}', key: '${key}',`;
    if (!out.includes(start)) return false;
    if (out.includes(`${start} action: '${action}',`)) return true;
    out = out.replace(start, `${start} action: '${action}',`);
    return true;
  };
  if (!addAction('way', 'Space', 'talk')) return null;
  if (!addAction('address', 'R', 'repeat')) return null;
  if (!addAction('radio', 'N', 'radio')) return null;
  if (!addAction('map', 'M', 'map')) return null;
  if (!addAction('gps', 'G', 'gps')) return null;

  if (!out.includes('keybinds.label(tip.action)')) {
    const old = 'this.say(tip.key, tip.el, tip.pad);';
    if (!out.includes(old)) return null; // upstream changed how tips print their key
    out = out.replace(old, 'this.say(tip.action && !this.touch ? keybinds.label(tip.action) : tip.key, tip.el, tip.pad);');
  }
  if (!out.includes("keybinds.label('brake')")) {
    const old = "this.say(!this.touch && 'S',";
    if (!out.includes(old)) return null; // upstream changed the stuck/reverse hint
    out = out.replace(old, "this.say(!this.touch && keybinds.label('brake'),");
  }
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  if (!out.includes('keybinds.label(tip.action)') || !out.includes("keybinds.label('brake')") || !out.includes("import { keybinds } from '../ui/keybinds.js';")) return null;
  return out;
}
