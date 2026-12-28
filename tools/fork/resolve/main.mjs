/**
 * Resolver for src/main.js.
 *
 * Starts from upstream (`theirs`) so every new upstream feature/API stays in place,
 * then ports the Heraklion fork's changes onto it:
 *   - solo/public-edition switch (NEXT_PUBLIC_SOLO) and silent menu talking;
 *   - hidden map teleport hook (teleport() + roadFor + map.onTeleport);
 *   - keybinds (src/ui/keybinds.js), held keys and live key labels;
 *   - visible μούτζα button and automatic crash μούτζα;
 *   - removal of the social Follow/Instagram wiring.
 *
 * Returns the merged file as a string, or null if an expected anchor is missing.
 */
export default function resolve({ path, base, ours, theirs }) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = norm(theirs);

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
      out = out.replace(line, () => `${m[0]}${nl}${indent}let moutzaLast = -Infinity; // last crash that already got its own palm${nl}${indent}mountMoutzaButton(hud.kb, () => moutza.ask()); // a button beside the menu for mouse and keyboard players too`);
    }
  }
  // Crash μούτζα: keep the fork's automatic palm on real crashes.
  if (!out.includes('crashMoutza(now, moutza, h, moutzaLast)')) {
    const loop = /^([ \t]*)if \(playing\) for \(const h of car\.hits\) ([^\n]+);[ \t]*$/m;
    const m = out.match(loop);
    if (!m) return null;
    const indent = m[1];
    out = out.replace(loop, () => `${indent}if (playing) for (const h of car.hits) {${nl}${indent}  ${m[2]};${nl}${indent}  if (crashMoutza(now, moutza, h, moutzaLast)) moutzaLast = now;${nl}${indent}}`);
  }

  // --- solo / public build switch ---
  // Fork adds SOLO; upstream's first-ride try mode (window.trying) and ?alone must stay.
  if (!out.includes('if (!SOLO) void save.begin();')) {
    if (!out.includes('void save.begin();')) return null;
    out = out.replace('void save.begin();', 'if (!SOLO) void save.begin(); // the solo site has no server to keep or bring what is here');
  }
  if (!out.includes('const SOLO =')) {
    const soloLine = ours.split(/\r?\n/).find((l) => l.startsWith('const SOLO ='));
    if (!soloLine) return null;
    const aloneRe = /^const ALONE = ([^\n;]+);[^\n]*$/m;
    const m = out.match(aloneRe);
    if (!m) return null;
    if (!/\bwindow\.trying\b/.test(m[1])) return null;
    const rhs = /\bSOLO\b/.test(m[1]) ? m[1] : `SOLO || ${m[1]}`;
    out = out.replace(aloneRe, () => `${soloLine}${nl}const ALONE = ${rhs}; // no city server, no other players: the public solo build on Vercel (NEXT_PUBLIC_SOLO=1), for tests at home (?alone), or for who only tries the first ride (trying.js)`);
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

  // --- tick: keep upstream's spared('fares', rides, dt) and map.here branch, drop only the removed follow wiring ---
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

  // Keydown/keyup: start from upstream's current handler (so new upstream keys stay) and
  // port only the keybind changes onto it. Keys that keybinds.js does not own (Escape,
  // Enter, Backquote, Slash) keep matching e.code.
  {
    const kdStart = "addEventListener('keydown', (e) => {";
    const blurStart = "addEventListener('blur',";
    const ti = out.indexOf(kdStart), tb = out.indexOf(blurStart, ti >= 0 ? ti : 0);
    if (ti < 0 || tb < 0) return null;
    const tEnd = out.indexOf(nl, tb);
    if (tEnd < 0) return null;
    let block = out.slice(ti, tEnd);
    const swaps = [
      // canonical code + held events (keyboard maps through keybinds; controller stays raw)
      [
        `  if (e.repeat) return;${nl}  keys.add(e.code);${nl}`,
        `  if (e.repeat) return;${nl}  const code = keybinds.eventCode(e); // a keyboard's own key -> canonical; a controller's synthetic key stays as it is${nl}`,
      ],
      [
        `  if (e.key === '?' || e.code === 'Slash') return e.preventDefault(), hud.help(); // in Firefox this key opens the search in the page, and every key after it is written there${nl}  if (!playing) return;`,
        `  if (e.key === '?' || e.code === 'Slash') return e.preventDefault(), hud.help(); // in Firefox this key opens the search in the page, and every key after it is written there${nl}  if (code) heldKeys.set(eventId(e), code), syncKeys();${nl}  if (!playing) return;`,
      ],
      [
        `  if (e.code === 'KeyK' && shop.sheets.kind === 'options') return voices(); // it stands there as the key for it`,
        `  if (code === 'KeyK' && shop.sheets.kind === 'options') return voices(); // it stands there as the key for it`,
      ],
      [
        `  if (hud.card && !/^(Key[WASD]|Arrow.*)$/.test(e.code)) return e.code === 'Escape' ? (e.preventDefault(), hud.card.close()) : undefined;`,
        `  if (hud.card && !/^(Key[WASD]|Arrow.*)$/.test(code || '')) return e.code === 'Escape' ? (e.preventDefault(), hud.card.close()) : undefined;`,
      ],
      [
        `  if (map.here && /^(Enter|Space|Key[WASD]|Arrow.*)$/.test(e.code)) return e.preventDefault(), map.toggle(false); // knows where they are, and off they go${nl}  tips.used(e.code);`,
        `  const go = code || (e.code === 'Enter' ? 'Enter' : null);${nl}  if (map.here && /^(Enter|Space|Key[WASD]|Arrow.*)$/.test(go || '')) return e.preventDefault(), map.toggle(false); // knows where they are, and off they go${nl}  if (code) tips.used(code);`,
      ],
      [`  if (e.code === 'KeyH') sound.horn(true);`, `  if (code === 'KeyH') sound.horn(true);`],
      // upstream's new Shift pull() follows the 'hand' binding (canonical ShiftLeft, or raw controller ShiftRight)
      [`  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') pull();`, `  if (code === 'ShiftLeft' || code === 'ShiftRight') pull();`],
      [`  if (e.code === 'Space') fares.talk.press();`, `  if (code === 'Space') fares.talk.press();`],
      [`  if (e.code === 'KeyR') fares.repeat();`, `  if (code === 'KeyR') fares.repeat();`],
      [`  if (e.code === 'KeyT') fares.arrow();`, `  if (code === 'KeyT') fares.arrow();`],
      [`  if (e.code === 'KeyY') fares.kick('key');`, `  if (code === 'KeyY') fares.kick('key');`],
      [
        `  if (/^(Digit|Numpad)[12]$/.test(e.code)) fares.answers.give(e.code.at(-1) - 1, 'key');`,
        `  if (code === 'Digit1' || code === 'Digit2') fares.answers.give(code.at(-1) - 1, 'key');`,
      ],
      [
        `  if (e.code === 'KeyK') voices(); // far from the keys one drives with: on V, next to the space bar, people switched them off without noticing`,
        `  if (code === 'KeyK') voices(); // far from the keys one drives with: on V, next to the space bar, people switched them off without noticing`,
      ],
      [`  if (e.code === 'KeyM') map.toggle();`, `  if (code === 'KeyM') map.toggle();`],
      [`  if (e.code === 'KeyN') nextStation();`, `  if (code === 'KeyN') nextStation();`],
      [
        `  if (/^(Digit|Numpad)0$/.test(e.code)) silence(); // beside the minus`,
        `  if (code === 'Digit0') silence(); // beside the minus`,
      ],
      [`  if (e.code === 'KeyF') light();`, `  if (code === 'KeyF') light();`],
      [`  if (e.code === 'KeyJ') sip();`, `  if (code === 'KeyJ') sip();`],
      [
        `  if (/^(Digit|Numpad)5$/.test(e.code)) moutza?.ask(); // one for each finger`,
        `  if (code === 'Digit5') moutza?.ask(); // one for each finger`,
      ],
      [`  if (e.code === 'KeyG') pressGps();`, `  if (code === 'KeyG') pressGps();`],
      [
        `  if (e.code === 'KeyZ' || e.code === 'KeyX') flash.press(e.code === 'KeyZ' ? -1 : 1, keys.has('KeyZ') && keys.has('KeyX')), flash.side === BOTH && record.use('hazard');`,
        `  if (code === 'KeyZ' || code === 'KeyX') flash.press(code === 'KeyZ' ? -1 : 1, keys.has('KeyZ') && keys.has('KeyX')), flash.side === BOTH && record.use('hazard');`,
      ],
      [`  if (e.code === 'KeyP') void send();`, `  if (code === 'KeyP') void send();`],
      [`  if (e.code === 'KeyO') hud.visit();`, `  if (code === 'KeyO') hud.visit();`],
      [`  if (e.code === 'KeyV') toggleWindow();`, `  if (code === 'KeyV') toggleWindow();`],
      [
        `  if (e.code === 'Period' || e.code === 'Comma') change(e.code === 'Period' ? 1 : -1);`,
        `  if (code === 'Period' || code === 'Comma') change(code === 'Period' ? 1 : -1);`,
      ],
      [
        `  keys.delete(e.code);${nl}  if (e.code === 'KeyH') sound.horn(false);${nl}  if (e.code === 'Space') fares.talk.release(true);`,
        `  const id = eventId(e), had = heldKeys.has(id), code = heldKeys.get(id);${nl}  if (had) heldKeys.delete(id), syncKeys();${nl}  if (code === 'KeyH') sound.horn(false);${nl}  if (code === 'Space') fares.talk.release(true);`,
      ],
      [
        `addEventListener('blur', () => (keys.clear(), sound.horn(false), fares.talk.release()));`,
        `addEventListener('blur', () => (heldKeys.clear(), keys.clear(), sound.horn(false), fares.talk.release()));`,
      ],
    ];
    for (const [from, to] of swaps) {
      const parts = block.split(from);
      if (parts.length !== 2) return null; // anchor missing or ambiguous: upstream changed input handling, needs a fresh look
      block = parts.join(to);
    }
    // Upstream's new keys are keybinds actions too (window, gearUp, gearDown).
    for (const keep of [`  if (code === 'KeyV') toggleWindow();`, `  if (code === 'Period' || code === 'Comma') change(code === 'Period' ? 1 : -1);`]) {
      if (!block.includes(keep)) return null;
    }
    out = out.slice(0, ti) + block + out.slice(tEnd);
  }
  out = out.replace(/(\$\{bought\.off \? 'Άνοιγμα' : 'Σβήσιμο'\} )\(G\)/, "$1(${keyLabel('gps')})");
  if (!out.includes("keyLabel('gps')") || !out.includes("keyLabel('voices')") || !out.includes("keyLabel('wireless')")) return null;

  // --- debug handle: upstream added aid/petrol/Top, fork has no Follow ---
  const dbgLine = /^(\s*window\.dbg = \{.*)$/m;
  if (!dbgLine.test(out)) return null;
  out = out.replace(dbgLine, (line) => line.replace(/\bfollow,\s*/, ''));

  // Sanity: fork hooks and upstream features in place, no social Follow leftovers, no conflict markers.
  if (!out.includes('const SOLO =') || !out.includes('if (!SOLO) void save.begin();') || !/\bwindow\.trying\b/.test(out)) return null;
  if (!out.includes('crashMoutza(now, moutza, h, moutzaLast)') || !out.includes('mountMoutzaButton(hud.kb')) return null;
  if (!out.includes("import { keybinds, keyLabel } from './ui/keybinds.js';") || !out.includes('const heldKeys = new Map();') || !out.includes('const code = keybinds.eventCode(e);')) return null;
  if (!out.includes("spared('fares', rides, dt)") || !out.includes('const movers = ') || !out.includes('does = aid')) return null;
  if (!out.includes("if (code === 'ShiftLeft' || code === 'ShiftRight') pull();") || !out.includes("if (code === 'KeyV') toggleWindow();") || !out.includes("if (code === 'Period' || code === 'Comma') change(code === 'Period' ? 1 : -1);")) return null;
  if (!out.includes('get aid() { return aid; }') || !out.includes('petrol,')) return null;
  if (/\bnew Follow\b|\bfollow\.(?:update|open|seen|opened)\b|\bfollow,|from '\.\/game\/follow\.js'/.test(out)) return null;
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;

  return out;
}
