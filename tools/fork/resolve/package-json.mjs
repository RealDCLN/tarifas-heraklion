// Resolver for package.json. Start from upstream's manifest so new dependencies,
// scripts and fields arrive, then restore the fork-owned identity and scripts.
const OWN_KEYS = ['name', 'description', 'license', 'repository', 'homepage', 'bugs'];
const OWN_SCRIPTS = ['predev', 'build', 'test', 'hygiene', 'friends', 'fetch', 'map', 'fetch:athens'];

export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string') return null;
  let o, t;
  try {
    o = JSON.parse(ours);
    t = JSON.parse(theirs);
  } catch {
    return null;
  }
  if (!o || !t || typeof o !== 'object' || typeof t !== 'object' || !o.scripts || !t.scripts) return null;
  for (const k of OWN_KEYS) if (o[k] !== undefined) t[k] = o[k];
  for (const k of OWN_SCRIPTS) if (o.scripts[k] !== undefined) t.scripts[k] = o.scripts[k];
  // Fork keeps the city-aware test runner and health check; upstream's types script and new deps stay.
  if (t.scripts.test !== 'node tools/test.mjs' || !t.scripts.hygiene) return null;
  const eol = theirs.includes('\r\n') ? '\r\n' : '\n';
  const out = JSON.stringify(t, null, 2).replace(/\n/g, eol) + eol;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
