/**
 * Resolver for src/main.js.
 *
 * Starts from upstream (`theirs`) so every new upstream feature/API stays in place,
 * then ports the Heraklion fork's changes onto it:
 *   - solo/public-edition switch (NEXT_PUBLIC_SOLO) and silent menu talking;
 *   - hidden map teleport hook (teleport() + roadFor + map.onTeleport);
 *   - keybinds (src/ui/keybinds.js), held keys and live key labels;
 *   - visible μούτζα button and automatic crash μούτζα;
 *   - the Αεροταξί helicopter taxi (heli.js, heli/view.js, heli-ui.js): its flight loop,
 *     input/pointer branches, streaming focus, camera, HUD, menu switch and debug handle;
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
  // Fork Αεροταξί (helicopter taxi): flight state, view and HUD. angle() restores the cab's field of view on landing.
  {
    const anchor = "import { mountMoutzaButton } from './ui/moutza-button.js';";
    const imports = [
      "import { HELI, Helicopter, AirTaxi } from './game/heli.js';",
      "import { hard, wireHard } from './game/hard.js';",
      "import { HeliView } from './heli/view.js';",
      "import { mountHeliUI } from './ui/heli-ui.js';",
      "import { angle } from './angle.js';",
    ];
    if (out.split(anchor).length !== 2) return null;
    if (!out.includes(imports[0])) out = out.replace(anchor, () => [anchor, ...imports].join(nl));
    for (const line of imports) if (out.split(line).length !== 2) return null;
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
  // Fork Αεροταξί: helicopter, air-taxi job, view and HUD wiring, taken as one block from ours right after the μούτζα button.
  {
    const oi = ours.indexOf('// ---- Αεροταξί:'), oj = ours.indexOf('const better = new Better(game, view);', oi >= 0 ? oi : 0);
    if (oi < 0 || oj < 0) return null;
    const block = norm(ours.slice(oi, oj)).replace(/\n$/, '');
    for (const need of ['function setHeli(on = !heli.active) {', 'function readHeli(dt, now) {', 'heliUI = mountHeliUI(root,', 'heli.enter({', 'pieces.hold(\'heli\'', 'wireHard({ fares, hud, map, state: hard });', 'function setHard(on = !hard.on) {']) {
      if (!block.includes(need)) return null;
    }
    const btnRe = /^([ \t]*)mountMoutzaButton\(hud\.kb, \(\) => moutza\.ask\(\)\);[^\n]*$/m;
    if (!btnRe.test(out)) return null;
    if (!out.includes('function setHeli(')) out = out.replace(btnRe, (line) => `${line}${nl}${block}`);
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

  // Fork Αεροταξί and hard mode switches in the menu's settings, before the wireless's own switches.
  {
    const heliSwitch = "{ name: 'Αεροταξί', key: () => keyLabel('heli'), now: () => heli.active, turn: () => setHeli() },";
    const hardSwitch = "{ name: 'Δύσκολη λειτουργία', now: () => hard.on, turn: () => setHard() },";
    const addHeli = !out.includes(heliSwitch), addHard = !out.includes(hardSwitch);
    if (addHeli || addHard) {
      const swRe = /^([ \t]*)\.\.\.\(extra\?\.switches \|\| \[\]\),[^\n]*$/gm;
      const found = out.match(swRe);
      if (!found || found.length !== 1) return null;
      out = out.replace(swRe, (line) => {
        const indent = line.match(/^[ \t]*/)[0], add = [addHeli ? heliSwitch : null, addHard ? hardSwitch : null].filter(Boolean);
        return add.length ? add.map((s) => `${indent}${s}`).join(nl) + nl + line : line;
      });
    }
    if (!out.includes(heliSwitch) || !out.includes(hardSwitch)) return null;
  }
  // Fork Αεροταξί: the menu and the shop pages leave the flight first, so the cab is waiting on the street below.
  {
    const brFrom = `function browse(from) {${nl}  if (!playing || door.open || hud.card) return;${nl}`;
    if (out.split(brFrom).length !== 2) return null;
    out = out.replace(brFrom, () => `${brFrom}  if (heli.active) setHeli(false);${nl}`);
    const mnFrom = `function menu(from) {${nl}  if (hud.card) return void (shop.sheets.kind === 'options' && hud.card.close());${nl}  if (!playing || door.open) return;${nl}`;
    if (out.split(mnFrom).length !== 2) return null;
    out = out.replace(mnFrom, () => `${mnFrom}  if (heli.active) setHeli(false);${nl}`);
  }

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
    // Fork Αεροταξί: in the air only Escape or the Αεροταξί key land; on the ground the same key (default I) takes off, unless a card is open.
    const heliSwaps = [
      [
        `  if (code) heldKeys.set(eventId(e), code), syncKeys();${nl}  if (!playing) return;${nl}`,
        `  if (code) heldKeys.set(eventId(e), code), syncKeys();${nl}  if (!playing) return;${nl}  const action = keybinds.eventAction(e);${nl}  if (heli.active) { // in the air every key is for the flight: only Escape or the Αεροταξί key come back down${nl}    if (e.code === 'Escape' || action === 'heli' || code === 'KeyI') e.preventDefault(), setHeli(false);${nl}    return;${nl}  }${nl}`,
      ],
      [
        `  if (hud.card && !/^(Key[WASD]|Arrow.*)$/.test(code || '')) return e.code === 'Escape' ? (e.preventDefault(), hud.card.close()) : undefined;${nl}`,
        `  if (hud.card && !/^(Key[WASD]|Arrow.*)$/.test(code || '')) return e.code === 'Escape' ? (e.preventDefault(), hud.card.close()) : undefined;${nl}  if (action === 'heli' || code === 'KeyI') return e.preventDefault(), setHeli(true), undefined; // I: Αεροταξί, works with the map open too${nl}`,
      ],
    ];
    for (const [from, to] of heliSwaps) {
      const parts = block.split(from);
      if (parts.length !== 2) return null; // upstream changed the keydown handler: needs a fresh look at the heli keys
      block = parts.join(to);
    }
    // Upstream's new keys are keybinds actions too (window, gearUp, gearDown).
    for (const keep of [`  if (code === 'KeyV') toggleWindow();`, `  if (code === 'Period' || code === 'Comma') change(code === 'Period' ? 1 : -1);`]) {
      if (!block.includes(keep)) return null;
    }
    out = out.slice(0, ti) + block + out.slice(tEnd);
  }

  // Fork Αεροταξί: mouse look in the air, map opening lands first, and the cab's HUD is never pressed from the helicopter.
  {
    const thFrom = `const turnHead = (dx, dy) => {${nl}  gaze.ty = `;
    if (out.split(thFrom).length !== 2) return null;
    out = out.replace(thFrom, () => `const turnHead = (dx, dy) => {${nl}  if (heli.active) return heli.look(dx, dy);${nl}  gaze.ty = `);
    const openFrom = 'map.onOpen = () => gaze.free && setLook(false); // the mouse is for the map now';
    if (out.split(openFrom).length !== 2) return null;
    out = out.replace(openFrom, () => 'map.onOpen = () => (heli.active && setHeli(false), gaze.free && setLook(false)); // the mouse is for the map now, and a flight does not go on under it');
    const pdFrom = `  if (!gaze.free) hold(canvas, e);${nl}`;
    if (out.split(pdFrom).length !== 2) return null;
    out = out.replace(pdFrom, () => `  if (!gaze.free && !heli.active) hold(canvas, e);${nl}`);
    const puFrom = `canvas.addEventListener('pointerup', (e) => {${nl}`;
    if (out.split(puFrom).length !== 2) return null;
    out = out.replace(puFrom, () => [
      `canvas.addEventListener('pointerup', (e) => {`,
      `  if (heli.active) {`,
      `    // a click (not a drag) locks or frees the mouse for looking around from the air; nothing on the cab's HUD is pressed`,
      `    if (drag && drag.far < 6 && e.pointerType === 'mouse') setLook(!gaze.free);`,
      `    drag = null;`,
      `    return;`,
      `  }`,
      ``,
    ].join(nl));
    const pmFrom = `  if (e.pointerType === 'mouse' && !drag) over(!gaze.free && onGps(e), !gaze.free && onLights(e));${nl}`;
    if (out.split(pmFrom).length !== 2) return null;
    out = out.replace(pmFrom, () => `  if (e.pointerType === 'mouse' && !drag && !heli.active) over(!gaze.free && onGps(e), !gaze.free && onLights(e));${nl}`);
  }
  out = out.replace(/(\$\{bought\.off \? 'Άνοιγμα' : 'Σβήσιμο'\} )\(G\)/, "$1(${keyLabel('gps')})");
  if (!out.includes("keyLabel('gps')") || !out.includes("keyLabel('voices')") || !out.includes("keyLabel('wireless')") || !out.includes("keyLabel('heli')")) return null;

  // --- tick: the Αεροταξί flies over the city while the cab waits parked below ---
  {
    // input: in the air readHeli drives the flight; landing when the shift ends or a card/black screen would take the keys.
    const inFrom = `  if (playing && !door.open && !licence.extra?.sign) readInput(dt);${nl}  else if (playing) (input.gas = input.steer = 0), (input.hand = true); // reads something on the black screen, or the sign that a strike brings${nl}  else input.gas = input.brake = input.steer = 0;${nl}`;
    const inTo = `  if (playing && !door.open && !licence.extra?.sign) { if (heli.active) readHeli(dt, now); else readInput(dt); }${nl}  else if (playing) { if (heli.active) setHeli(false); else (input.gas = input.steer = 0), (input.hand = true); } // reads something on the black screen, or the sign that a strike brings${nl}  else { if (heli.active) setHeli(false); input.gas = input.brake = input.steer = input.hand = false; } // the shift ended while flying, or nobody is driving yet${nl}`;
    if (out.split(inFrom).length !== 2) return null;
    out = out.replace(inFrom, () => inTo);

    // the cab's own physics and crashes are skipped while flying (the cab stays exactly where it was left)
    const lines = out.split(nl), at = lines.map((l, i) => (l.startsWith('  const movers = ') ? i : -1)).filter((i) => i >= 0);
    if (at.length !== 1) return null;
    const k = at[0];
    const shape = [
      /^  const movers = /,
      /^  car\.update\(dt, does, weather\.wet, movers\);$/,
      /^  if \(playing\) for \(const h of car\.hits\) \{$/,
      /^    sound\.crash\(.*record\.hit\(h, car, does\).*;$/,
      /^    if \(crashMoutza\(now, moutza, h, moutzaLast\)\) moutzaLast = now;$/,
      /^  \}$/,
      /^  if \(car\.pulse\) /,
      /^  if \(car\.kerb\) /,
    ];
    if (!shape.every((re, i) => re.test(lines[k + i] || ''))) return null;
    lines.splice(k, 8,
      '  if (!heli.active) { // while flying the cab is left standing untouched, with nothing new to crash into',
      '  ' + lines[k],
      '  ' + lines[k + 1],
      '  ' + lines[k + 2],
      '  ' + lines[k + 3],
      '  ' + lines[k + 4],
      '    }',
      '  ' + lines[k + 6],
      '  ' + lines[k + 7],
      '  } else car.hits.length = 0;',
    );
    out = lines.join(nl);

    // streaming follows the flight; the cab's street graph stays held as before, and readHeli adds the 'heli' hold
    const swaps = [
      [
        `  if (!view.rests) city.update(car.x, car.z, dt, playing ? 1 : 3);${nl}  if (wasReady && playing) south.update(dt, car, fares);${nl}  if (wasReady) pieces.update(car, !playing || fares.ride || fares.bound);${nl}`,
        `  const fx = heli.active ? heli.x : car.x, fz = heli.active ? heli.z : car.z;${nl}  if (!view.rests) city.update(fx, fz, dt, heli.active ? 2 : playing ? 1 : 3);${nl}  if (wasReady && playing) south.update(dt, heli.active ? { x: heli.x, z: heli.z } : car, fares);${nl}  if (wasReady) pieces.update(car, !playing || fares.ride || fares.bound); // the cab's graph stays; readHeli holds the streets under the flight${nl}`,
      ],
      [
        `  if ((fares.tape.on || fares.tape.flat) && fares.ride) fares.tape.trace(car);${nl}  if (fares.ride) fares.tape.drive(dt, car, () => [...traffic.cars, ...others.near], traffic.time, fares.talk.on);${nl}`,
        `  if (!heli.active) { // a passenger with us waits in the parked cab, and the film of the ride pauses too${nl}    if ((fares.tape.on || fares.tape.flat) && fares.ride) fares.tape.trace(car);${nl}    if (fares.ride) fares.tape.drive(dt, car, () => [...traffic.cars, ...others.near], traffic.time, fares.talk.on);${nl}  }${nl}`,
      ],
      [`  signals.update(traffic.time, car.x, car.z);${nl}`, `  signals.update(traffic.time, fx, fz);${nl}`],
      [`  metro.trains.update(car.x, car.z, traffic.time);${nl}`, `  metro.trains.update(fx, fz, traffic.time);${nl}`],
      [
        `  if (playing && !hud.card?.holds) spared('fares', rides, dt);${nl}  if (playing) last.update(dt), known.update(dt), record.tick(real, Math.abs(car.v) * dt);${nl}  petrol.update(dt, Math.abs(car.v) * dt, playing);${nl}`,
        `  if (!heli.active && playing && !hud.card?.holds) spared('fares', rides, dt);${nl}  if (!heli.active && playing) last.update(dt), known.update(dt), record.tick(real, Math.abs(car.v) * dt);${nl}  if (!heli.active) petrol.update(dt, Math.abs(car.v) * dt, playing);${nl}`,
      ],
      [
        `  if (fares.ride) {${nl}    people.setRider(fares.ride.p, -car.lateral, winter);${nl}    people.passenger.update(dt, { voice: sound.mouth(), heard: sound.listening, mood: fares.ride.mood, accel: car.accel, lateral: car.lateral, seat: car.springs.seat });${nl}  }${nl}`,
        `  if (!heli.active && fares.ride) {${nl}    people.setRider(fares.ride.p, -car.lateral, winter);${nl}    people.passenger.update(dt, { voice: sound.mouth(), heard: sound.listening, mood: fares.ride.mood, accel: car.accel, lateral: car.lateral, seat: car.springs.seat });${nl}  }${nl}`,
      ],
      [
        `  weather.update(dt, car, sky);${nl}`,
        `  weather.update(dt, heli.active ? { x: heli.x, z: heli.z, h: heli.yaw, v: 0, roofed: false, road: (x, z) => city.H(x, z) } : car, sky);${nl}`,
      ],
      [
        `  if (wasReady) view.adapt(now - then, stats.page, !!licence.started);${nl}`,
        `  if (wasReady && !heli.active) view.adapt(now - then, stats.page, !!licence.started); // the helicopter's flight is not the cab's driving pace${nl}`,
      ],
    ];
    for (const [from, to] of swaps) {
      const parts = out.split(from);
      if (parts.length !== 2) return null; // upstream changed tick/streaming: needs a fresh look at the heli hooks
      out = parts.join(to);
    }
  }

  // --- look(): in the air the camera follows the helicopter instead of the cab's cabin ---
  {
    const from = `function look(dt, now, car, gaze) {${nl}  eul.set(`;
    if (out.split(from).length !== 2) return null;
    const to = [
      `function look(dt, now, car, gaze) {`,
      `  if (heli.active) {`,
      `    // the view follows the helicopter; the cab's own cabin, passenger arrow and flag stay out of the picture`,
      `    heliView.updateCamera(camera, heli, { groundAt: (x, z) => city.H(x, z) });`,
      `    cabin.scene.visible = false;`,
      `    gleam.update(camera, [traffic.seenNow ?? traffic.cars, traffic.others], signals, false);`,
      `    city.coast?.sea.shine(camera, city.around(heli.x, heli.z, 300), dt);`,
      `    const lights = U.night.value > 0.2 || weather.rain > 0.1;`,
      `    headlights.update(car, lights ? Math.max(U.night.value, 0.1) : 0);`,
      `    if (DEBUG && window.dbg?.eye) {`,
      `      // free camera for looking at things from outside`,
      `      camera.position.set(...dbg.eye.at);`,
      `      camera.lookAt(...dbg.eye.to);`,
      `      camera.updateMatrixWorld();`,
      `    }`,
      `    return;`,
      `  }`,
      `  eul.set(`,
    ].join(nl);
    out = out.replace(from, () => to);
  }

  // --- debug handle: upstream added aid/petrol/Top, fork has no Follow and exposes heli, taxi, heliView ---
  const dbgLine = /^(\s*window\.dbg = \{.*)$/m;
  const dbg = out.match(dbgLine);
  if (!dbg) return null;
  if (!dbg[0].includes('heli, taxi, heliView')) {
    if (!/\bcar,/.test(dbg[0])) return null;
    out = out.replace(dbg[0], () => dbg[0].replace(/\bfollow,\s*/, '').replace(/\bcar,/, 'car, heli, taxi, heliView,'));
  } else out = out.replace(dbg[0], () => dbg[0].replace(/\bfollow,\s*/, ''));

  // Sanity: fork hooks and upstream features in place, no social Follow leftovers, no conflict markers.
  if (!out.includes('const SOLO =') || !out.includes('if (!SOLO) void save.begin();') || !/\bwindow\.trying\b/.test(out)) return null;
  if (!out.includes('crashMoutza(now, moutza, h, moutzaLast)') || !out.includes('mountMoutzaButton(hud.kb')) return null;
  if (!out.includes("import { keybinds, keyLabel } from './ui/keybinds.js';") || !out.includes('const heldKeys = new Map();') || !out.includes('const code = keybinds.eventCode(e);')) return null;
  if (!out.includes("spared('fares', rides, dt)") || !out.includes('const movers = ') || !out.includes('does = aid')) return null;
  if (!out.includes("if (code === 'ShiftLeft' || code === 'ShiftRight') pull();") || !out.includes("if (code === 'KeyV') toggleWindow();") || !out.includes("if (code === 'Period' || code === 'Comma') change(code === 'Period' ? 1 : -1);")) return null;
  if (!out.includes('get aid() { return aid; }') || !out.includes('petrol,')) return null;
  // Αεροταξί hooks: each exactly once, so a re-run or a changed anchor cannot silently duplicate or drop one.
  const once = (s) => out.split(s).length === 2;
  for (const one of [
    "import { HELI, Helicopter, AirTaxi } from './game/heli.js';",
    "import { hard, wireHard } from './game/hard.js';",
    "import { HeliView } from './heli/view.js';",
    "import { mountHeliUI } from './ui/heli-ui.js';",
    "import { angle } from './angle.js';",
    'const heli = (game.heli = new Helicopter());',
    'const taxi = (game.taxi = new AirTaxi());',
    'const heliView = (game.heliView = new HeliView(scene));',
    'function setHeli(on = !heli.active) {',
    'function readHeli(dt, now) {',
    'heliUI = mountHeliUI(root, { onToggle: (on) => setHeli(on), onUp: (on) => (heliTouch.up = !!on), onDown: (on) => (heliTouch.down = !!on) });',
    "{ name: 'Αεροταξί', key: () => keyLabel('heli'), now: () => heli.active, turn: () => setHeli() },",
    "{ name: 'Δύσκολη λειτουργία', now: () => hard.on, turn: () => setHard() },",
    'wireHard({ fares, hud, map, state: hard });',
    'function setHard(on = !hard.on) {',
    '  const action = keybinds.eventAction(e);',
    "if (e.code === 'Escape' || action === 'heli' || code === 'KeyI') e.preventDefault(), setHeli(false);",
    "if (action === 'heli' || code === 'KeyI') return e.preventDefault(), setHeli(true), undefined;",
    'if (heli.active) return heli.look(dx, dy);',
    'if (!gaze.free && !heli.active) hold(canvas, e);',
    "if (e.pointerType === 'mouse' && !drag && !heli.active) over(!gaze.free && onGps(e), !gaze.free && onLights(e));",
    'map.onOpen = () => (heli.active && setHeli(false), gaze.free && setLook(false)); // the mouse is for the map now, and a flight does not go on under it',
    'const fx = heli.active ? heli.x : car.x, fz = heli.active ? heli.z : car.z;',
    '} else car.hits.length = 0;',
    "  if (!heli.active && playing && !hud.card?.holds) spared('fares', rides, dt);",
    '  if (!heli.active) petrol.update(dt, Math.abs(car.v) * dt, playing);',
    '  weather.update(dt, heli.active ? { x: heli.x, z: heli.z, h: heli.yaw, v: 0, roofed: false, road: (x, z) => city.H(x, z) } : car, sky);',
    '  if (wasReady && !heli.active) view.adapt(now - then, stats.page, !!licence.started);',
    '    heliView.updateCamera(camera, heli, { groundAt: (x, z) => city.H(x, z) });',
    '    cabin.scene.visible = false;',
    'car, heli, taxi, heliView,',
  ]) {
    if (!once(one)) return null;
  }
  if (out.split('if (heli.active) setHeli(false);').length !== 5) return null; // browse, menu and the two landing branches in tick
  if (!out.includes('if (heli.active) { // in the air every key is for the flight')) return null;
  if (!out.includes('if (!heli.active && fares.ride) {')) return null;
  if (/\bnew Follow\b|\bfollow\.(?:update|open|seen|opened)\b|\bfollow,|from '\.\/game\/follow\.js'/.test(out)) return null;
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;

  return out;
}
