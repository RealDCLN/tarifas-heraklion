/**
 * Resolver for src/main.js.
 *
 * Starts from upstream (`theirs`) so every new upstream feature/API stays in place,
 * then ports the Heraklion fork's changes onto it:
 *   - solo/public-edition switch (NEXT_PUBLIC_SOLO) and silent menu talking;
 *   - hidden map teleport hook (teleport() + roadFor + map.onTeleport);
 *   - removal of the social Follow/Instagram wiring.
 *
 * Returns the merged file as a string, or null if an expected anchor is missing.
 */
export default function resolve({ path, base, ours, theirs }) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = theirs;

  // --- imports ---
  // Fork removes the Follow/Instagram feature and its module.
  out = out.replace(/^import \{ Follow \} from '\.\/game\/follow\.js';[ \t]*\r?\n/m, '');

  // Fork teleport helper.
  if (!out.includes("import { roadFor } from './ui/teleport.js';")) {
    const door = "import { Door } from './ui/door.js';";
    const at = out.indexOf(door);
    if (at < 0) return null;
    const end = at + door.length;
    out = out.slice(0, end) + `${nl}import { roadFor } from './ui/teleport.js';` + out.slice(end);
  }
  // Fork keybinds (src/ui/keybinds.js): keyboard events map through the player's bindings.
  if (!out.includes("import { keybinds, keyLabel } from './ui/keybinds.js';")) {
    const anchor = "import { roadFor } from './ui/teleport.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { keybinds, keyLabel } from './ui/keybinds.js';`);
  }

  // Fork crash μούτζα and visible button.
  {
    const moutzaImport = "import { Moutza } from './cab/moutza.js';";
    const at = out.indexOf(moutzaImport);
    if (at < 0) return null;
    if (!out.includes("import { crashMoutza } from './cab/moutza-crash.js';")) {
      const end = at + moutzaImport.length;
      out = out.slice(0, end) + `${nl}import { crashMoutza } from './cab/moutza-crash.js';${nl}import { mountMoutzaButton } from './ui/moutza-button.js';` + out.slice(end);
    }
  }
  {
    const line = /^([ \t]*)const moutza = \(game\.moutza = new Moutza\(game, smoke\.fingers, cross\.fingers\)\);.*$/m;
    const m = out.match(line);
    if (!m) return null;
    if (!out.includes('let moutzaLast =')) {
      const indent = m[1];
      out = out.replace(line, `${m[0]}${nl}${indent}let moutzaLast = -Infinity; // last crash that already got its own palm${nl}${indent}mountMoutzaButton(hud.kb, () => moutza.ask()); // a button beside the menu for mouse and keyboard players too`);
    }
  }
  // Crash μούτζα: keep the fork's automatic palm on real crashes.
  if (!out.includes('crashMoutza(now, moutza, h, moutzaLast)')) {
    const loop = /^([ \t]*)if \(playing\) for \(const h of car\.hits\) ([^\n]+);[ \t]*$/m;
    const m = out.match(loop);
    if (!m) return null;
    const indent = m[1];
    out = out.replace(loop, `${indent}if (playing) for (const h of car.hits) {${nl}${indent}  ${m[2]};${nl}${indent}  if (crashMoutza(now, moutza, h, moutzaLast)) moutzaLast = now;${nl}${indent}}`);
  }

  // --- solo / public build switch ---
  if (!out.includes('const SOLO =')) {
    const soloLines = ours
      .split(/\r?\n/)
      .filter((l) => l.startsWith('const SOLO =') || l.startsWith('const ALONE ='));
    if (soloLines.length < 2) return null;
    const aloneRe = /^const ALONE = .*params\.has\('alone'\).*$/m;
    if (!aloneRe.test(out)) return null;
    out = out.replace(aloneRe, () => soloLines.join(nl));
  }

  // --- remove Follow wiring (fork drops social follow) ---
  out = out.replace(/^const follow = new Follow\(record, \(on\) => hud\.follow\(on\)\);[ \t]*\r?\n/m, '');
  out = out.replace(/^hud\.follows = !follow\.opened;[ \t]*\r?\n/m, '');
  out = out.replace(/^hud\.onFollows = \(\) => follow\.seen\('load'\);[ \t]*\r?\n/m, '');
  out = out.replace(/^hud\.onFollow = \(at\) => follow\.open\(at\);[ \t]*\r?\n/m, '');

  // --- solo talking: no pass, no voice, plain menu ---
  {
    const ourLines = ours.split(/\r?\n/);
    const si = ourLines.findIndex((l) => l.startsWith('const SILENT ='));
    if (si < 0) return null;
    let ei = si;
    while (ei < ourLines.length && !ourLines[ei].startsWith('else void status()')) ei++;
    if (ei >= ourLines.length) return null;
    const talkBlock = ourLines.slice(si, ei).join(nl);
    const talkNeedle = 'if (/[?&](k|pay|code)=/.test(location.search)) hud.talks({ think: true });';
    const ti = out.indexOf(talkNeedle);
    if (ti >= 0) {
      out = out.slice(0, ti) + talkBlock + out.slice(ti + talkNeedle.length);
    } else if (!out.includes('if (SOLO) hud.talks(SILENT);')) {
      return null;
    }
  }

  // --- hidden teleport tool ---
  {
    const from = 'const AROUND_HERE =';
    const to = 'const south = (game.south = new South(game, Q.further ?? Q.radius));';
    const oi = ours.indexOf(from);
    const oj = ours.indexOf(to, oi >= 0 ? oi : 0);
    if (oi < 0 || oj < 0) return null;
    const teleBlock = norm(ours.slice(oi, oj));
    if (!out.includes(from)) {
      const ti = out.indexOf(to);
      if (ti < 0) return null;
      out = out.slice(0, ti) + teleBlock + out.slice(ti);
    }
  }
  if (!out.includes('map.onTeleport = teleport')) {
    out = out.replace(/^map\.onOpen = .*$/m, (line) =>
      `${line}${nl}map.onTeleport = teleport; // only reachable once the map's hidden passphrase has unlocked its tool`,
    );
    if (!out.includes('map.onTeleport = teleport')) return null;
  }

  // --- tick: keep upstream's top.update, drop only the removed follow.update ---
  out = out.replace(/follow\.update\(dt, game, updates\.on\),\s*/g, '');
  out = out.replace(/top\.update\(dt, game, updates\.on \|\| follow\.on\)/g, 'top.update(dt, game, updates.on)');

  // --- keybinds: canonical key set with held events; switches and tooltips print live labels ---
  {
    const oi = ours.indexOf('// ---- controls'), oj = ours.indexOf('let station = null;', oi >= 0 ? oi : 0);
    if (oi < 0 || oj < 0) return null;
    if (!out.includes('const heldKeys = new Map();')) {
      const controlsRe = /\/\/ ---- controls\r?\nconst keys = new Set\(\);[ \t]*\r?\nlet station = null;/;
      if (!controlsRe.test(out)) return null; // upstream changed the controls block: needs a fresh look
      const block = norm(ours.slice(oi, oj + 'let station = null;'.length));
      out = out.replace(controlsRe, () => block);
    }
  }
  out = out.replace(/name: 'Φωνές πελατών', key: 'K'/g, "name: 'Φωνές πελατών', key: () => keyLabel('voices')");
  out = out.replace(/name: 'Ασύρματος', key: 'L'/g, "name: 'Ασύρματος', key: () => keyLabel('wireless')");
  if (!out.includes('const code = keybinds.eventCode(e);')) {
    const kdStart = "addEventListener('keydown', (e) => {";
    const blurStart = "addEventListener('blur',";
    const oi = ours.indexOf(kdStart), ob = ours.indexOf(blurStart, oi >= 0 ? oi : 0);
    const ti = out.indexOf(kdStart), tb = out.indexOf(blurStart, ti >= 0 ? ti : 0);
    if (oi < 0 || ob < 0 || ti < 0 || tb < 0) return null;
    const oEnd = ours.indexOf('\n', ob), tEnd = out.indexOf('\n', tb);
    if (oEnd < 0 || tEnd < 0) return null;
    const theirBlock = norm(out.slice(ti, tEnd));
    const baseKey = typeof base === 'string' ? base.indexOf(kdStart) : -1;
    if (baseKey >= 0) {
      const baseBlur = base.indexOf(blurStart, baseKey), baseEnd = baseBlur >= 0 ? base.indexOf('\n', baseBlur) : -1;
      if (baseEnd < 0 || norm(base.slice(baseKey, baseEnd)) !== theirBlock) return null; // upstream changed input handling: port it by hand
    } else {
      const plain = /^addEventListener\('keydown', \(e\) => \{[\s\S]*?e\.code === 'KeyO'\) hud\.visit\(\);\r?\n\}\);\r?\naddEventListener\('keyup',[\s\S]*?\);\r?\naddEventListener\('blur',/;
      if (!plain.test(theirBlock)) return null;
    }
    out = out.slice(0, ti) + norm(ours.slice(oi, oEnd)) + out.slice(tEnd);
  }
  out = out.replace(/(\$\{bought\.off \? 'Άνοιγμα' : 'Σβήσιμο'\} )\(G\)/, "$1(${keyLabel('gps')})");
  if (!out.includes("keyLabel('gps')") || !out.includes("keyLabel('voices')") || !out.includes("keyLabel('wireless')")) return null;

  // --- debug handle: upstream added Top, fork has no Follow ---
  const dbgLine = /^(\s*window\.dbg = \{.*)$/m;
  if (!dbgLine.test(out)) return null;
  out = out.replace(dbgLine, (line) => line.replace(/\bfollow,\s*/, ''));

  // Sanity: no social Follow leftovers, no conflict markers.
  if (!out.includes('crashMoutza(now, moutza, h, moutzaLast)') || !out.includes('mountMoutzaButton(hud.kb')) return null;
  if (!out.includes("import { keybinds, keyLabel } from './ui/keybinds.js';") || !out.includes('const heldKeys = new Map();') || !out.includes('const code = keybinds.eventCode(e);')) return null;
  if (/\bnew Follow\b|\bfollow\.(?:update|open|seen|opened)\b|from '\.\/game\/follow\.js'/.test(out)) return null;
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;

  return out;
}
