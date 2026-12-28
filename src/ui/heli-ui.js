// Το Αεροταξί: το κουμπί που ξεκινά την πτήση πάνω από την πόλη και το HUD της πτήσης
// (ύψος, ταχύτητα, η διαδρομή, κουμπιά πάνω/κάτω που κρατιούνται και έξοδος). Μπαίνει στο #ui
// δίπλα στο HUD του ταξί· το παιχνίδι το δείχνει και το γεμίζει με setActive() και update().
import { keyLabel, keybinds } from './keybinds.js';

export const STYLE_ID = 'heli-ui-style';

/** Οι φάσεις της κούρσας του αεροταξί, όπως τις δίνει το παιχνίδι, στα ελληνικά. */
export const STAGES = Object.freeze({
  pickup: 'Παραλαβή επιβάτη',
  dropoff: 'Προορισμός',
  wait: 'Επόμενος επιβάτης…',
});

const DASH = '—';
const PULSE = 350; // ms: ένα κλικ από αναγνώστη οθόνης ή πληκτρολόγιο δεν κρατά, σηκώνει για λίγο
const HELI_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.6 4.5h18.8M12 4.5v2"/><path d="M5.6 9.6H12c3.5 0 6.4 2.2 6.4 5.1v1.2H8.6a3 3 0 0 1-3-3z"/><path d="M5.6 13.3H2.6M2.6 11v4.6M9.7 15.9v3.2M15.1 15.9v3.2M7.6 19.1h9.6"/><circle cx="11.3" cy="12.3" r="1.4" fill="currentColor" stroke="none"/></svg>';

const num = (v) => {
  if (typeof v === 'string' && v.trim() !== '') v = Number(v);
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Μέτρα κάτω από χίλια, αλλιώς χιλιόμετρα με ένα δεκαδικό: 840 → «840 μ.», 1420 → «1,4 χλμ.». Χωρίς τιμή → ''. */
export function formatDistance(m) {
  const v = num(m);
  if (v === null) return '';
  const r = Math.max(0, Math.round(v));
  if (r < 1000) return `${r} μ.`;
  return `${(Math.max(0, v) / 1000).toFixed(1).replace('.', ',')} χλμ.`;
}

/** Η φάση της κούρσας στα λόγια· ό,τι άλλο μη κενό κείμενο μένει όπως ήρθε. */
export function stageText(stage) {
  if (typeof stage !== 'string' || !stage.trim()) return DASH;
  return STAGES[stage] ?? stage.trim();
}

/**
 * Ό,τι γράφει το HUD της πτήσης, έτοιμο ως κείμενα. Ό,τι λείπει δεν σπάει τίποτα:
 * ύψος και ταχύτητα δείχνουν «—», τα υπόλοιπα μηδέν ή «—».
 */
export function formatInfo(info) {
  const i = info && typeof info === 'object' ? info : {};
  const altitude = num(i.altitude), speed = num(i.speed), fare = num(i.fare);
  const completed = num(i.completed), earned = num(i.earned);
  const target = typeof i.targetName === 'string' && i.targetName.trim() ? i.targetName.trim() : DASH;
  return {
    altitude: altitude === null ? DASH : String(Math.round(Math.max(0, altitude))),
    speed: speed === null ? DASH : String(Math.round(Math.abs(speed))),
    stage: stageText(i.stage),
    target,
    distance: formatDistance(i.distance),
    fare: `+${Math.round(fare ?? 0)} €`,
    tally: `Ολοκληρωμένες: ${Math.max(0, Math.round(completed ?? 0))} · Έσοδα: ${Math.round(earned ?? 0)} €`,
  };
}

const STYLE = `
/* Αεροταξί: το κουμπί που ξεκινά την πτήση (κάτω αριστερά, μακριά από τα χειριστήρια του ταξί) */
.heli-btn { position: absolute; left: max(22px, env(safe-area-inset-left)); bottom: max(24px, env(safe-area-inset-bottom)); z-index: 3; display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 7px 12px 7px 11px; border: 1px solid rgba(242,176,8,.6); border-radius: 999px; background: rgba(27,26,23,.92); color: #f6f1e4; font: 700 14px/1.2 var(--text, Commissioner, sans-serif); cursor: pointer; box-shadow: 0 6px 18px rgba(0,0,0,.42); pointer-events: auto; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; transition: background .15s, border-color .15s; }
.heli-btn svg, .heli-eyebrow svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.heli-btn svg { width: 19px; height: 19px; color: var(--cab, #f2b008); }
.heli-btn:hover { background: #14130f; border-color: var(--cab, #f2b008); }
.heli-btn:focus-visible { outline: 3px solid var(--cab, #f2b008); outline-offset: 3px; }
.heli-btn kbd { margin: 0 0 0 2px; padding: 2px 6px; border: 1.5px solid rgba(246,241,228,.5); border-radius: 4px; background: rgba(246,241,228,.1); color: var(--cab, #f2b008); font: 700 12px/1.2 var(--text, Commissioner, sans-serif); }
#ui:not(.playing) .heli-btn, #ui:has(> .map.on) .heli-btn, body.heli .heli-btn { display: none; } /* μόνο ενώ παίζετε, ποτέ πάνω από ανοιχτό χάρτη, ποτέ εν πτήσει */

/* το επίπεδο της πτήσης: ό,τι δεν ανήκει εκεί κρύβεται, το δικό μας μένει */
body.heli .stats, body.heli .prompt, body.heli .talkbar, body.heli .job, body.heli .arrow, body.heli .choices, body.heli .advice, body.heli .keys, body.heli .credit, body.heli .receipt, body.heli .plate { display: none !important; }
.heli-hud { position: absolute; inset: 0; z-index: 3; display: none; pointer-events: none; color: #f6f1e4; font-family: var(--text, Commissioner, sans-serif); }
body.heli .heli-hud { display: block; }
.heli-panel { position: absolute; left: max(22px, env(safe-area-inset-left)); top: max(18px, env(safe-area-inset-top)); display: grid; gap: 9px; width: min(332px, calc(100vw - 44px)); padding: 12px 13px 11px; border: 1px solid rgba(242,176,8,.45); border-left: 4px solid var(--cab, #f2b008); border-radius: 6px; background: rgba(27,26,23,.93); color: #f6f1e4; box-shadow: 0 10px 30px rgba(0,0,0,.42); -webkit-backdrop-filter: blur(7px); backdrop-filter: blur(7px); }
.heli-eyebrow { display: flex; align-items: center; gap: 7px; margin: 0; color: var(--cab, #f2b008); font: 800 12px/1 var(--text, Commissioner, sans-serif); letter-spacing: .18em; }
.heli-eyebrow svg { width: 20px; height: 20px; }
.heli-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
.heli-stat { display: grid; gap: 3px; min-width: 0; padding: 6px 9px 7px; border-radius: 4px; background: rgba(246,241,228,.07); }
.heli-stat > span { color: rgba(246,241,228,.74); font: 600 11.5px/1.2 var(--text, Commissioner, sans-serif); letter-spacing: .03em; }
.heli-stat b { color: #fffdf4; font: 800 23px/1 var(--text, Commissioner, sans-serif); font-variant-numeric: tabular-nums; }
.heli-stat b small { margin-left: 3px; color: rgba(246,241,228,.7); font: 600 11px/1 var(--text, Commissioner, sans-serif); letter-spacing: 0; }
.heli-job { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px 10px; align-items: baseline; padding: 8px 10px 8px 11px; border: 1px solid rgba(242,176,8,.26); border-radius: 4px; background: rgba(242,176,8,.11); }
.heli-stage { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--cab, #f2b008); font: 800 11.5px/1.3 var(--text, Commissioner, sans-serif); letter-spacing: .09em; text-transform: uppercase; }
.heli-stage::before { content: ''; flex: none; width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: heli-pulse 1.2s ease-in-out infinite alternate; }
@keyframes heli-pulse { from { opacity: .3; } }
.heli-target { min-width: 0; color: #fffdf4; font: 700 16px/1.25 var(--text, Commissioner, sans-serif); overflow-wrap: anywhere; }
.heli-target small { margin-left: 5px; color: rgba(246,241,228,.78); font: 600 13px/1.2 var(--text, Commissioner, sans-serif); white-space: nowrap; }
.heli-target small:empty { display: none; }
.heli-fare { justify-self: end; color: var(--cab, #f2b008); font: 800 21px/1 var(--game, 'Game euro', Commissioner, sans-serif); font-variant-numeric: tabular-nums; white-space: nowrap; }
.heli-tally { grid-column: 1 / -1; margin-top: 2px; padding-top: 6px; border-top: 1px solid rgba(246,241,228,.14); color: rgba(246,241,228,.82); font: 600 12px/1.35 var(--game, 'Game euro', Commissioner, sans-serif); font-variant-numeric: tabular-nums; }
.heli-help { margin: 0; padding-top: 8px; border-top: 1px solid rgba(246,241,228,.14); }
.heli-keys-help { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 10px; align-items: center; }
.heli-help-row { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; min-width: 0; color: rgba(246,241,228,.88); font: 600 12px/1.25 var(--text, Commissioner, sans-serif); }
.heli-help-row > span { margin-left: 2px; white-space: nowrap; }
.heli-help kbd { display: inline-grid; place-items: center; min-width: 22px; height: 22px; margin: 0; padding: 0 6px; border: 1px solid rgba(246,241,228,.45); border-radius: 4px; background: rgba(246,241,228,.1); color: #fffdf4; font: 700 11px/1 var(--text, Commissioner, sans-serif); white-space: nowrap; }
.heli-touch-help { display: none; padding-top: 8px; color: rgba(246,241,228,.86); font: 600 12.5px/1.4 var(--text, Commissioner, sans-serif); text-wrap: pretty; }
.heli-touch-help b { color: #fffdf4; font-weight: 800; }
.touch .heli-touch-help { display: block; }
@media (pointer: coarse) { .heli-touch-help { display: block; } }

/* τα κουμπιά της πτήσης: πάνω και κάτω κρατιούνται, η έξοδος είναι κλικ */
.heli-controls { position: absolute; left: 50%; bottom: max(22px, env(safe-area-inset-bottom)); translate: -50% 0; display: flex; align-items: center; gap: 8px; padding: 7px; border: 1px solid rgba(242,176,8,.3); border-radius: 14px; background: rgba(27,26,23,.84); box-shadow: 0 8px 26px rgba(0,0,0,.4); pointer-events: none; -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
.heli-controls button { pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 48px; padding: 0 14px; border: 1.5px solid rgba(246,241,228,.42); border-radius: 10px; background: rgba(12,15,21,.9); color: #fffdf4; font: 700 15px/1 var(--text, Commissioner, sans-serif); white-space: nowrap; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; transition: background .12s, border-color .12s, color .12s; }
.heli-controls .heli-hold { min-width: 92px; }
.heli-controls .heli-hold:hover { background: #000; border-color: rgba(246,241,228,.72); }
.heli-controls .heli-hold.down { background: var(--cab, #f2b008); border-color: var(--cab, #f2b008); color: #1b1a17; }
.heli-controls .heli-exit { background: var(--cab, #f2b008); border-color: var(--cab, #f2b008); color: #1b1a17; font-weight: 800; }
.heli-controls .heli-exit:hover { background: #ffc528; border-color: #ffc528; }
.heli-controls button:focus-visible { outline: 3px solid var(--cab, #f2b008); outline-offset: 3px; }

/* με δάχτυλα: τιμόνι και πεντάλ μένουν στις γωνίες κάτω, οπότε το κουμπί και το HUD δεν τα πατάνε */
.touch .heli-btn { left: auto; right: 70px; top: 12px; bottom: auto; min-height: 44px; } /* οριζόντια: αριστερά από το πλέγμα των extras, πάνω δεξιά */
.touch .heli-panel { left: 14px; top: 12px; width: min(300px, calc(100% - 334px)); gap: 6px; padding: 9px 10px 8px; }
.touch .heli-controls { left: auto; right: 70px; top: 12px; bottom: auto; translate: 0 0; gap: 5px; padding: 5px; border-radius: 12px; }
.touch .heli-controls button { min-height: 46px; padding: 0 11px; font-size: 13.5px; }
.touch .heli-controls .heli-hold { min-width: 0; }
@media (pointer: coarse) and (orientation: landscape) and (max-height: 520px) {
  .touch .heli-touch-help { display: none; } /* χαμηλή οθόνη: το πάνελ μένει πάνω από το τιμόνι */
  .touch .heli-job { padding: 6px 8px 6px 9px; gap: 2px 8px; }
  .touch .heli-tally { margin-top: 0; padding-top: 4px; }
}
@media (orientation: landscape) and (max-width: 560px) {
  .touch .heli-stats { grid-template-columns: 1fr; gap: 4px; }
  .touch .heli-stat { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 4px 8px 5px; }
  .touch .heli-stat b { font-size: 19px; }
  .touch .heli-touch-help { display: none; }
}
@media (orientation: portrait) {
  .touch .heli-btn { left: 14px; right: auto; top: auto; bottom: 236px; } /* πάνω από το τιμόνι, αριστερά */
  .touch .heli-panel { width: min(260px, calc(100% - 224px)); gap: 6px; padding: 9px 10px 8px; } /* αφήνει άπλετο το πλέγμα των extras δεξιά */
  .touch .heli-stats { grid-template-columns: 1fr; gap: 4px; }
  .touch .heli-stat { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 4px 8px 5px; }
  .touch .heli-stat b { font-size: 19px; }
  .touch .heli-job { padding: 7px 8px 7px 9px; gap: 2px 8px; }
  .touch .heli-target { font-size: 15px; }
  .touch .heli-fare { font-size: 19px; }
  .touch .heli-tally { margin-top: 1px; padding-top: 5px; font-size: 11.5px; }
  .touch .heli-touch-help { display: none; } /* τα πλήκτρα είναι μπροστά στα μάτια */
  .touch .heli-controls { left: 14px; right: 14px; top: auto; bottom: 300px; translate: 0 0; justify-content: center; gap: 8px; } /* πάνω από το τιμόνι, κάτω από τα λόγια */
  .touch .heli-controls button { flex: 1 1 0; max-width: 124px; min-height: 52px; padding: 0 8px; font-size: 14px; }
}
@media (orientation: portrait) and (max-height: 680px) {
  .touch .heli-controls { bottom: 236px; } /* κοντές οθόνες: ακριβώς πάνω από το τιμόνι */
}
@media (prefers-reduced-motion: reduce) {
  .heli-btn, .heli-controls button { transition: none; }
  .heli-stage::before { animation: none; }
}
`;

const HUD_HTML = `
  <div class="heli-panel">
    <p class="heli-eyebrow">${HELI_ICON}<span>ΑΕΡΟΤΑΞΙ</span></p>
    <div class="heli-stats">
      <div class="heli-stat"><span>Υψόμετρο</span><b><span data-heli="altitude">${DASH}</span><small>μ.</small></b></div>
      <div class="heli-stat"><span>Ταχύτητα</span><b><span data-heli="speed">${DASH}</span><small>χλμ/ώ</small></b></div>
    </div>
    <div class="heli-job">
      <div class="heli-stage"><span data-heli="stage">${DASH}</span></div>
      <div class="heli-target"><span data-heli="target">${DASH}</span><small data-heli="distance"></small></div>
      <div class="heli-fare" data-heli="fare"></div>
      <div class="heli-tally" data-heli="tally"></div>
    </div>
    <div class="heli-help heli-keys-help for-keys" aria-label="Χειριστήρια"></div>
    <p class="heli-help heli-touch-help">Στην οθόνη: <b>▲ Πάνω</b>, <b>▼ Κάτω</b>, <b>Έξοδος</b>. Το τιμόνι και τα πεντάλ δουλεύουν όπως στο ταξί.</p>
  </div>
  <div class="heli-controls" role="group" aria-label="Χειριστήρια πτήσης">
    <button type="button" class="heli-hold heli-up" aria-label="Πάνω, κρατήστε πατημένο">▲ Πάνω</button>
    <button type="button" class="heli-hold heli-down" aria-label="Κάτω, κρατήστε πατημένο">▼ Κάτω</button>
    <button type="button" class="heli-exit" aria-label="Έξοδος από το Αεροταξί">Έξοδος</button>
  </div>`;

const FIELDS = ['altitude', 'speed', 'stage', 'target', 'distance', 'fare', 'tally'];
const HELP = [
  [['gas', 'brake'], 'μπρος–πίσω'],
  [['left', 'right'], 'στροφή'],
  [['glanceLeft', 'glanceRight'], 'πλαϊνά'],
  [['talk'], 'πάνω'],
  [['hand'], 'κάτω'],
  [['heli', 'Esc'], 'έξοδος'],
  [['=Σύρσιμο'], 'στροφή'],
  [['=Κλικ'], 'ματιά'],
];
const chip = (text) => `<kbd>${esc(text)}</kbd>`;
/** Οι οδηγίες χειρισμού· ό,τι αρχίζει από «=» είναι λέξη του ποντικιού, τα άλλα ονόματα του keybinds.js και αλλάζουν μαζί του. */
const helpHTML = (label = keyLabel) => HELP.map(([keys, does]) => `<span class="heli-help-row">${keys.map((k) => chip(k.startsWith('=') ? k.slice(1) : label(k))).join('')}<span>${esc(does)}</span></span>`).join('');

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = STYLE;
  document.head?.append(s);
}

const NOTHING = Object.freeze({ setActive() {}, update() {}, button: null, hud: null, destroy() {} });

/**
 * Βάζει το κουμπί του Αεροταξί και το HUD της πτήσης στο root (#ui). Γυρίζει χειριστήριο:
 * setActive(on), update(info), button, hud, destroy().
 * onToggle(on): το κουμπί ζητά !active, η Έξοδος ζητά false. onUp(on)/onDown(on): κρατιέται και αφήνεται.
 */
export function mountHeliUI(root, { onToggle = () => {}, onUp = () => {}, onDown = () => {} } = {}) {
  if (!root || typeof document === 'undefined' || typeof root.append !== 'function') return NOTHING;
  injectStyle();

  let active = false;

  // Το κουμπί που ξεκινά την πτήση: χωρίς .playing κρύβεται, και στον αέρα το σβήνει το body.heli.
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'heli-btn';
  button.innerHTML = `${HELI_ICON}<span>Αεροταξί</span><kbd class="for-keys"></kbd>`;

  const hud = document.createElement('div');
  hud.className = 'heli-hud';
  hud.setAttribute('role', 'region');
  hud.setAttribute('aria-label', 'Αεροταξί: πτήση πάνω από την πόλη');
  hud.innerHTML = HUD_HTML;

  const cells = {};
  for (const k of FIELDS) cells[k] = hud.querySelector(`[data-heli="${k}"]`);
  const help = hud.querySelector('.heli-keys-help');
  const shown = { altitude: DASH, speed: DASH, stage: DASH, target: DASH, distance: '', fare: '', tally: '' };

  // Ό,τι γράφει ένα κλειδί αλλάζει μαζί με τα πλήκτρα του παίκτη.
  const relabel = () => {
    const key = keyLabel('heli');
    const title = `Αεροταξί (${key})`;
    if (button.title !== title) button.title = title;
    if (button.getAttribute('aria-label') !== title) button.setAttribute('aria-label', title);
    const k = button.querySelector('kbd');
    if (k && k.textContent !== key) k.textContent = key;
    if (help) help.innerHTML = helpHTML();
  };
  relabel();

  button.addEventListener('click', (e) => {
    e.preventDefault();
    button.blur();
    onToggle(!active);
  });

  // ---- Πάνω / Κάτω: κρατιούνται με ποντίκι, δάχτυλο ή πλήκτρο και αφήνονται πάντα
  const up = hud.querySelector('.heli-up'), down = hud.querySelector('.heli-down'), exit = hud.querySelector('.heli-exit');
  const HOLD = { up: { el: up, cb: onUp, pid: null, pulse: 0 }, down: { el: down, cb: onDown, pid: null, pulse: 0 } };
  const held = (h) => h.el.classList.contains('down');
  const press = (h, pid = null) => {
    if (held(h)) return; // ένα δάχτυλο τη φορά: το δεύτερο πάνω στο ίδιο κουμπί δεν κάνει κάτι
    h.pid = pid;
    h.el.classList.add('down');
    h.el.dataset.down = 'true';
    h.cb(true);
  };
  const release = (h) => {
    if (h.pulse) {
      clearTimeout(h.pulse);
      h.pulse = 0;
    }
    if (!held(h)) return;
    h.pid = null;
    h.el.classList.remove('down');
    delete h.el.dataset.down;
    h.cb(false);
  };
  const releaseAll = () => {
    release(HOLD.up);
    release(HOLD.down);
  };

  for (const h of Object.values(HOLD)) {
    const b = h.el;
    const isKey = (e) => e.key === ' ' || e.key === 'Enter' || e.code === 'Space' || e.code === 'Enter';
    let keyed = -1e9; // πότε ήταν το τελευταίο πάτημα/άφημα πλήκτρου, για να μη μετρήσει το κλικ που ακολουθεί
    b.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return; // μόνο το αριστερό κουμπί του ποντικιού
      e.preventDefault();
      press(h, e.pointerId ?? null);
    });
    // αφήνεται και όταν το δάχτυλο φύγει από πάνω του, ή όπου αλλού κι αν σηκωθεί (window: πιο κάτω)
    const stop = () => {
      if (!held(h)) return;
      release(h);
      b.blur();
    };
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointercancel', stop);
    b.addEventListener('pointerleave', stop);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => {
      if (!isKey(e)) return;
      e.preventDefault();
      e.stopPropagation();
      keyed = e.timeStamp;
      if (!e.repeat) press(h);
    });
    b.addEventListener('keyup', (e) => {
      if (!isKey(e)) return;
      e.preventDefault();
      e.stopPropagation();
      keyed = e.timeStamp;
      release(h);
    });
    b.addEventListener('click', (e) => {
      e.preventDefault();
      b.blur();
      if (e.detail !== 0 || held(h) || h.pulse) return; // με ποντίκι ή δάχτυλο κρατήθηκε ήδη από το pointerdown
      if (e.timeStamp >= keyed && e.timeStamp - keyed < 500) return; // το κλικ που ακολουθεί το Space ή το Enter
      h.pulse = setTimeout(() => {
        h.pulse = 0;
        release(h);
      }, PULSE);
      press(h);
    });
  }

  exit.addEventListener('click', (e) => {
    e.preventDefault();
    exit.blur();
    if (active) onToggle(false);
  });

  // Το άφημα μετράει ό,τι κι αν γίνει: έξω από το κουμπί, σε άλλο παράθυρο, ή όταν χαθεί το παράθυρο.
  const win = root.ownerDocument?.defaultView ?? globalThis;
  const onWinPointer = (e) => {
    for (const h of Object.values(HOLD)) if (held(h) && h.pid !== null && h.pid === e.pointerId) release(h);
  };
  const onWinBlur = () => releaseAll();
  win.addEventListener?.('pointerup', onWinPointer);
  win.addEventListener?.('pointercancel', onWinPointer);
  win.addEventListener?.('blur', onWinBlur);

  root.append(button, hud);
  const offKeys = keybinds.onChange(relabel);

  const setActive = (next) => {
    const on = !!next;
    active = on;
    document.body?.classList.toggle('heli', on);
    hud.classList.toggle('on', on);
    if (!on) releaseAll();
  };

  // Τα νούμερα αλλάζουν κάθε καρέ: πρώτα γίνονται κείμενα, και η σελίδα γράφεται μόνο ό,τι άλλαξε.
  const update = (info) => {
    if (!active) return;
    const next = formatInfo(info);
    for (const k of FIELDS) {
      if (next[k] === shown[k] || !cells[k]) continue;
      shown[k] = next[k];
      cells[k].textContent = next[k];
    }
  };

  const destroy = () => {
    releaseAll();
    offKeys?.();
    win.removeEventListener?.('pointerup', onWinPointer);
    win.removeEventListener?.('pointercancel', onWinPointer);
    win.removeEventListener?.('blur', onWinBlur);
    active = false;
    document.body?.classList.remove('heli');
    button.remove();
    hud.remove();
    document.getElementById(STYLE_ID)?.remove();
  };

  setActive(false); // καθαρή αρχή: ό,τι έμεινε από παλιά δεν δείχνει πτήση
  return { setActive, update, button, hud, destroy };
}
