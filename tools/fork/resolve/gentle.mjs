// Resolver for tools/gentle.mjs. The fork adds the Heraklion `apart`/`calm`
// helpers before gentle(); upstream keeps changing gentle() itself.
export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  const start = '/** Metres from every cell to the nearest of the seed cells';
  const end = '/** Lowers and raises the ground under the streets';
  const oi = ours.indexOf(start), oj = ours.indexOf(end, oi >= 0 ? oi : 0);
  if (oi < 0 || oj < 0) return null;
  const forkBlock = ours.slice(oi, oj);
  if (!forkBlock.includes('export function calm(') || !forkBlock.includes('function apart(')) return null;
  if (theirs.includes('export function calm(')) return theirs;
  const ti = theirs.indexOf(end);
  if (ti < 0) return null;
  const out = theirs.slice(0, ti) + forkBlock + theirs.slice(ti);
  if (!out.includes('export function calm(') || !out.includes('export function gentle(') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
