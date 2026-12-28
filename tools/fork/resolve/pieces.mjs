// Resolver for src/game/pieces.js. Keep upstream's pieces logic and re-apply the
// fork's no-recorded-voices fallback for cities such as Heraklion (addresses
// come straight from the map's places.json).
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;

  if (!out.includes('getMap = (f) => load(`map/${f}.json`')) {
    const sig = "constructor(nav, get = (k) => load(`pieces/${k}.json`, 'json')) {";
    if (!out.includes(sig)) return null;
    out = out.replace(sig, () => "constructor(nav, get = (k) => load(`pieces/${k}.json`, 'json'), getMap = (f) => load(`map/${f}.json`, 'json')) {");
    const assign = 'Object.assign(this, { nav, get, here: new Map(),';
    if (!out.includes(assign)) return null;
    out = out.replace(assign, () => 'Object.assign(this, { nav, get, getMap, here: new Map(),');
  }

  if (!out.includes('nav.places.addresses = p.addresses.map')) {
    const re = /^([ \t]*)\(nav\.places\.landmarks = t\.landmarks\).*\(nav\.churches = t\.churches\);[ \t]*$/m;
    const m = re.exec(out);
    if (!m) return null;
    const i = m[1];
    const block = [
      m[0],
      `${i}if (!Object.keys(this.index.doors).length) {`,
      `${i}  // A city with no recorded voices has no doors files: its addresses come straight from the map.`,
      `${i}  const p = await this.getMap('places').catch(() => null);`,
      `${i}  if (p?.addresses) nav.places.addresses = p.addresses.map((a) => [a[0], a[1], a[2], a[3], a[4], a[5], a[6], 4, ...(a.length > 7 ? [a[7]] : [])]);`,
      `${i}}`,
    ].join('\n');
    out = out.replace(re, () => block);
  }

  if (!out.includes('Object.keys(this.index.doors).length ? [] : (this.nav.places.addresses || [])')) {
    const re = /if \(!mark\) return \[\];/;
    if (!re.test(out)) return null;
    out = out.replace(re, () => 'if (!mark) return Object.keys(this.index.doors).length ? [] : (this.nav.places.addresses || []);');
  }

  if (!out.includes('getMap = (f) =>') || !out.includes('nav.places.addresses = p.addresses.map') || !out.includes('this.nav.places.addresses || []') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
