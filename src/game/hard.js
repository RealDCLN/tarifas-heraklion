// Η δύσκολη λειτουργία: ο προορισμός λέγεται μόνο με το όνομά του. Χωρίς βέλος, χωρίς κύκλο ή διαδρομή στον χάρτη,
// χωρίς σήμα για το αεροταξί. Προαιρετική, θυμάται στον browser και δεν αλλάζει τίποτα άλλο στο παιχνίδι.
export const STORE = 'tarifas-hard';
const storageOf = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export class HardMode {
  constructor(storage = storageOf()) {
    this.storage = storage;
    this.on = false;
    try {
      this.on = storage?.getItem?.(STORE) === '1';
    } catch {} // no storage: off, as before
  }
  /** Turns it on or off and remembers that in the browser. */
  set(on) {
    this.on = !!on;
    try {
      if (this.on) this.storage?.setItem?.(STORE, '1');
      else this.storage?.removeItem?.(STORE);
    } catch {}
    return this.on;
  }
  toggle() {
    return this.set(!this.on);
  }
}

export const hard = new HardMode();

/**
 * Puts the hard mode in front of the passenger's destination helpers: no arrow (paid or given), no arrow button on the
 * note, no destination mark or circle on the paper map, and the arrow HUD goes out as soon as it is switched on.
 * The originals go on doing the work when it is off; whatever is already on the road is brought into line by the game.
 */
export function wireHard({ fares, hud, map, state = hard } = {}) {
  const arrow = fares.arrow.bind(fares), point = fares.point.bind(fares), job = hud.job.bind(hud), ride = map.ride.bind(map);
  fares.arrow = (...args) => (state.on ? undefined : arrow(...args));
  fares.point = (...args) => {
    const out = point(...args);
    if (state.on) hud.arrow(null);
    return out;
  };
  hud.job = (dest, lost, ...rest) => job(dest, state.on ? false : lost, ...rest);
  map.ride = (from, mark) => ride(state.on ? null : from, state.on ? null : mark);
  return { arrow, point, job, ride, state };
}
