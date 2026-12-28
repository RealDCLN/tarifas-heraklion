// Keyboard bindings for the driving and cab actions. The defaults are the keys
// the game has always used; overrides live in localStorage and are kept apart
// from the controller, whose synthetic key codes stay on the defaults.
export const STORE = 'tarifas-keys';

/** The keys that belong to the browser, the menu or the radio volume and are never reassigned. */
export const RESERVED = new Set([
  'Escape', 'Enter', 'Tab', 'Backquote', 'Slash', 'Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract', 'NumpadEnter',
  'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'CapsLock', 'ContextMenu',
  'PrintScreen', 'ScrollLock', 'Pause', 'NumLock',
]);

export const GROUPS = [
  { id: 'drive', name: 'Οδήγηση' },
  { id: 'ride', name: 'Στην κούρσα' },
  { id: 'cab', name: 'Ταξί και συσκευές' },
];

/**
 * alt: extra fixed codes that always do the same action. They cannot be taken by
 * another action, and choosing one as the action's own key is allowed.
 */
export const ACTIONS = [
  { id: 'gas', name: 'Γκάζι', group: 'drive', code: 'KeyW', alt: ['ArrowUp'] },
  { id: 'brake', name: 'Φρένο, όπισθεν', group: 'drive', code: 'KeyS', alt: ['ArrowDown'] },
  { id: 'left', name: 'Τιμόνι αριστερά', group: 'drive', code: 'KeyA', alt: ['ArrowLeft'] },
  { id: 'right', name: 'Τιμόνι δεξιά', group: 'drive', code: 'KeyD', alt: ['ArrowRight'] },
  { id: 'hand', name: 'Χειρόφρενο', group: 'drive', code: 'ShiftLeft', alt: ['ShiftRight'] },
  { id: 'gearDown', name: 'Ταχύτητα κάτω', group: 'drive', code: 'Comma' },
  { id: 'gearUp', name: 'Ταχύτητα πάνω', group: 'drive', code: 'Period' },
  { id: 'glanceLeft', name: 'Ματιά αριστερά', group: 'drive', code: 'KeyQ' },
  { id: 'glanceRight', name: 'Ματιά δεξιά', group: 'drive', code: 'KeyE' },
  { id: 'glanceBack', name: 'Ματιά πίσω', group: 'drive', code: 'KeyB' },

  { id: 'talk', name: 'Μιλάτε (κρατήστε)', group: 'ride', code: 'Space' },
  { id: 'horn', name: 'Κόρνα', group: 'ride', code: 'KeyH' },
  { id: 'arrow', name: 'Βέλος προς τα εκεί', group: 'ride', code: 'KeyT' },
  { id: 'repeat', name: 'Ξανά η διεύθυνση', group: 'ride', code: 'KeyR' },
  { id: 'answer1', name: 'Απάντηση 1', group: 'ride', code: 'Digit1', alt: ['Numpad1'] },
  { id: 'answer2', name: 'Απάντηση 2', group: 'ride', code: 'Digit2', alt: ['Numpad2'] },
  { id: 'kick', name: 'Κατεβάστε τον πελάτη', group: 'ride', code: 'KeyY' },
  { id: 'moutza', name: 'Μούτζα', group: 'ride', code: 'Digit5', alt: ['Numpad5'] },
  { id: 'flashLeft', name: 'Φλας αριστερά', group: 'ride', code: 'KeyZ' },
  { id: 'flashRight', name: 'Φλας δεξιά', group: 'ride', code: 'KeyX' },

  { id: 'map', name: 'Χάρτης', group: 'cab', code: 'KeyM' },
  { id: 'gps', name: 'GPS', group: 'cab', code: 'KeyG' },
  { id: 'radio', name: 'Ραδιόφωνο, άλλος σταθμός', group: 'cab', code: 'KeyN' },
  { id: 'silence', name: 'Κλείσιμο ραδιοφώνου', group: 'cab', code: 'Digit0', alt: ['Numpad0'] },
  { id: 'smoke', name: 'Τσιγάρο', group: 'cab', code: 'KeyF' },
  { id: 'window', name: 'Παράθυρο οδηγού', group: 'cab', code: 'KeyV' },
  { id: 'freddo', name: 'Φρέντο', group: 'cab', code: 'KeyJ' },
  { id: 'voices', name: 'Φωνές πελατών', group: 'cab', code: 'KeyK' },
  { id: 'send', name: 'Αποστολή απόδειξης ή βίντεο', group: 'cab', code: 'KeyP' },
  { id: 'visit', name: 'Άνοιγμα ειδοποίησης', group: 'cab', code: 'KeyO' },
  { id: 'fullscreen', name: 'Πλήρης οθόνη', group: 'cab', code: 'KeyU' },
  { id: 'wirelessPTT', name: 'Ασύρματος: μιλάτε (κρατήστε)', group: 'cab', code: 'KeyC' },
  { id: 'wireless', name: 'Ασύρματος: άνοιγμα / κλείσιμο', group: 'cab', code: 'KeyL' },
  { id: 'heli', name: 'Αεροταξί: πτήση πάνω από την πόλη', group: 'cab', code: 'KeyI' },
];

const BY_ID = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
const DEFAULT_CODE = Object.fromEntries(ACTIONS.map((a) => [a.id, a.code]));
const LABELS = {
  Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'RShift', Backspace: 'Backspace', Delete: 'Del', Insert: 'Ins',
  Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '\\', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', NumpadAdd: 'Num +', NumpadSubtract: 'Num −',
  NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter',
};

/** The browser's code for a key in the few letters that stand on a key cap. */
export function codeLabel(code) {
  if (!code) return '';
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  m = /^Numpad(\d)$/.exec(code);
  if (m) return `Num ${m[1]}`;
  return LABELS[code] ?? code;
}

export function actionName(id) {
  return BY_ID[id]?.name ?? '';
}

export function actionDefault(id) {
  return DEFAULT_CODE[id] ?? null;
}

export function isReservedCode(code) {
  return RESERVED.has(code) || /^F(?:[1-9]|1[0-2])$/.test(String(code));
}

export function validCode(code) {
  return typeof code === 'string' && code.length > 0 && code.length <= 40 && /^[A-Za-z0-9]+$/.test(code);
}

function readStorage(storage) {
  try {
    return storage?.getItem?.(STORE) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(storage, text) {
  try {
    if (text === null) storage?.removeItem?.(STORE);
    else storage?.setItem?.(STORE, text);
  } catch {}
}

export function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** A small store of the current primary key for each action, with its listeners. */
export class Keybinds {
  constructor({ storage = defaultStorage(), listen = true } = {}) {
    this.storage = storage;
    this.listeners = new Set();
    this.keys = { ...DEFAULT_CODE };
    this.read();
    // Keep other open pages/tabs (the start page and a shift, or two tabs) on the same keys.
    if (listen && typeof addEventListener === 'function') {
      addEventListener('storage', (e) => {
        if (e.key !== STORE) return;
        this.read();
        this.emit();
      });
    }
  }

  /** Load overrides, keeping only valid and non-conflicting ones. */
  read() {
    this.keys = { ...DEFAULT_CODE };
    let raw;
    try {
      raw = JSON.parse(readStorage(this.storage) || 'null');
    } catch {
      raw = null;
    }
    if (!raw || raw.v !== 1 || !raw.k || typeof raw.k !== 'object' || Array.isArray(raw.k)) return;
    // Start with every plausible saved key together, so a coherent set (for example
    // a swap) survives, and only then drop what still clashes.
    const candidates = { ...DEFAULT_CODE };
    for (const a of ACTIONS) {
      const saved = raw.k[a.id];
      if (!validCode(saved) || isReservedCode(saved) || saved === DEFAULT_CODE[a.id]) continue;
      candidates[a.id] = saved;
    }
    const othersAlt = (id, code) => ACTIONS.some((a) => a.id !== id && a.alt?.includes(code));
    for (const a of ACTIONS) {
      if (candidates[a.id] !== DEFAULT_CODE[a.id] && othersAlt(a.id, candidates[a.id])) candidates[a.id] = DEFAULT_CODE[a.id];
    }
    // A key held by two actions: the action it belongs to by default keeps it; if
    // neither does, both fall back. Repeat because falling back can expose another clash.
    for (let round = 0; round <= ACTIONS.length; round++) {
      const byCode = new Map();
      for (const a of ACTIONS) {
        const c = candidates[a.id];
        if (!byCode.has(c)) byCode.set(c, []);
        byCode.get(c).push(a);
      }
      let changed = false;
      for (const [code, group] of byCode) {
        if (group.length < 2) continue;
        const holders = group.filter((a) => a.code === code);
        for (const a of group) {
          if (holders.length === 1 && a === holders[0]) continue;
          if (candidates[a.id] === DEFAULT_CODE[a.id]) continue;
          candidates[a.id] = DEFAULT_CODE[a.id];
          changed = true;
        }
      }
      if (!changed) break;
    }
    this.keys = candidates;
  }

  save() {
    const k = {};
    for (const a of ACTIONS) if (this.keys[a.id] !== a.code) k[a.id] = this.keys[a.id];
    writeStorage(this.storage, Object.keys(k).length ? JSON.stringify({ v: 1, k }) : null);
  }

  /** All codes that currently do this action, primary first. */
  codes(id) {
    const a = BY_ID[id];
    if (!a) return [];
    return [...new Set([this.keys[id], ...(a.alt || [])].filter(Boolean))];
  }

  /** The action that owns a physical code now, or null. */
  ownerOf(code) {
    if (!validCode(code)) return null;
    for (const a of ACTIONS) if (this.keys[a.id] === code || a.alt?.includes(code)) return a.id;
    return null;
  }

  /** Whether an action still has its default primary key. */
  isDefault(id) {
    return this.keys[id] === DEFAULT_CODE[id];
  }

  /** The primary key of an action now. */
  code(id) {
    return this.keys[id] ?? null;
  }

  /** The name printed on that key. */
  label(id) {
    return codeLabel(this.keys[id]);
  }

  /** The canonical default code for a physical key now, or null if nothing uses it. */
  canonical(code) {
    const id = this.ownerOf(code);
    return id ? DEFAULT_CODE[id] : null;
  }

  /** Which action a default (controller) code does. */
  defaultAction(code) {
    for (const a of ACTIONS) if (a.code === code || a.alt?.includes(code)) return a.id;
    return null;
  }

  /** Canonical code for a real keyboard event, or the raw code for a controller's synthetic key. */
  eventCode(e) {
    if (!e?.code) return null;
    return e.isTrusted ? this.canonical(e.code) : e.code;
  }

  /** The action an event does: the player's binding on a keyboard, the default on a controller. */
  eventAction(e) {
    if (!e?.code) return null;
    return e.isTrusted ? this.ownerOf(e.code) : this.defaultAction(e.code);
  }

  /** Whether a key code may be assigned: null, or why not. */
  problem(id, code) {
    if (!BY_ID[id]) return { ok: false, why: 'unknown' };
    if (!validCode(code)) return { ok: false, why: 'invalid' };
    if (isReservedCode(code)) return { ok: false, why: 'reserved' };
    const owner = this.ownerOf(code);
    if (owner && owner !== id) return { ok: false, why: 'conflict', conflict: owner };
    return null;
  }

  /** Change an action's key. A taken key is refused with the action that holds it. */
  set(id, code) {
    const bad = this.problem(id, code);
    if (bad) return bad;
    if (this.keys[id] === code) return { ok: true, unchanged: true };
    this.keys[id] = code;
    this.save();
    this.emit({ action: id });
    return { ok: true };
  }

  /** Put one action back on its default key. */
  reset(id) {
    if (!BY_ID[id] || this.keys[id] === DEFAULT_CODE[id]) return false;
    this.keys[id] = DEFAULT_CODE[id];
    this.save();
    this.emit({ action: id, reset: true });
    return true;
  }

  /** Put every action back on its default key. */
  resetAll() {
    let changed = false;
    for (const a of ACTIONS) {
      if (this.keys[a.id] === DEFAULT_CODE[a.id]) continue;
      this.keys[a.id] = DEFAULT_CODE[a.id];
      changed = true;
    }
    if (!changed) return false;
    this.save();
    this.emit({ reset: true, all: true });
    return true;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(detail = {}) {
    for (const fn of [...this.listeners]) {
      try {
        fn(detail);
      } catch (e) {
        console.warn('[keys]', e?.message || e);
      }
    }
  }
}

export const keybinds = new Keybinds();

/** The printed key for an action on the shared store. */
export function keyLabel(id) {
  return keybinds.label(id);
}
