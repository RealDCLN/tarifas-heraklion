// Resolver for src/street/souvlaki.test.js. Keep upstream's test changes, but
// use the city's TALK pack for the seller line when it has one (Heraklion).
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  if (!out.includes("{ TALK } = await import('#talk')")) {
    const anchor = "{ SAY } = await import('../game/souvlaki.js')";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}, { TALK } = await import('#talk')`);
  }
  const lineRe = /^.*s\.heard\.at\(-1\).*SAY\.souvlaki_sold\[0\].*$/m;
  const m = lineRe.exec(out);
  if (!m) return null;
  if (!m[0].includes('TALK.snack')) {
    const next = m[0].replace('SAY.souvlaki_sold[0]', 'TALK.snack?.say?.souvlaki_sold?.[0] ?? SAY.souvlaki_sold[0]');
    out = out.replace(m[0], () => next);
  }
  if (!out.includes('TALK.snack?.say?.souvlaki_sold?.[0]') || !out.includes("{ TALK } = await import('#talk')") || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
