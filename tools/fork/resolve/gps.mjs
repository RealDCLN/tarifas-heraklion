// Resolver for conflicts in src/game/gps.js. Keeps upstream's GPS logic and reapplies the fork's hard mode:
// while hard mode is on, a passenger's destination is not led to (a pin the driver set on the map still is).
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  let out = theirs;
  const imp = "import { called } from './way.js';";
  const hardImp = "import { hard } from './hard.js';";
  if (!out.includes(hardImp)) {
    if (!out.includes(imp)) return null;
    out = out.replace(imp, () => `${imp}${nl}${hardImp}`);
  }
  const marker = '    if (hard.on && this.g.fares.ride) return null;';
  if (!out.includes(marker)) {
    const old = `  get dest() {${nl}    return this.g.fares.ride?.dest ?? this.goal;${nl}  }`;
    const next =
      `  /** Where it leads to, or null. In hard mode a passenger's place is not shown or led to either (a pin of one's own still is). */${nl}` +
      `  get dest() {${nl}${marker}${nl}    return this.g.fares.ride?.dest ?? this.goal;${nl}  }`;
    if (!out.includes(old)) return null; // upstream changed get dest(): look at it by hand
    out = out.replace(old, () => next);
  }
  if (!out.includes(hardImp) || !out.includes(marker) || !out.includes('return this.g.fares.ride?.dest ?? this.goal;')) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
