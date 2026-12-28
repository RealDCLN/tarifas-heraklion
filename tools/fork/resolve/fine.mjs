// Resolver for src/game/fine.js. Upstream owns price/features; the fork keeps
// the Heraklion brand in the finer pass name.
export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  const nameRe = /export const NAME = '([^']+)';/;
  const forkName = nameRe.exec(ours)?.[1];
  if (!forkName || !nameRe.test(theirs)) return null;
  const out = theirs.replace(nameRe, () => `export const NAME = '${forkName}';`);
  if (!out.includes(forkName) || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
