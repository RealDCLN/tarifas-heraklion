// Resolver for tools/pieces.mjs. In the fork the root map (public/map) is Athens
// while CITY_ID defaults to Heraklion, so `all` must spawn Athens too and skip
// the current city (which the parent process itself handles).
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  const desired = [
    "  // The game's first city has its map in public/ itself, the others in public/<id>/map: Athens is the root one here, also when Heraklion is loaded (CITY_ID defaults to it).",
    "  const others = process.argv[2] !== 'all' ? [] : ['athens', ...globSync('public/*/map/graph.json', { cwd: new URL('..', import.meta.url) }).map((f) => f.split(/[\\\\/]/)[1])].filter((id) => id !== CITY.id).map((id) => new Promise((ok, no) => spawn(process.execPath, [import.meta.filename], { env: { ...process.env, CITY_ID: id }, stdio: 'inherit' }).on('exit', (code) => (code === 0 ? ok() : no(new Error(`${id}: ${code}`)))))); // each loads what is said of its own city",
  ].join('\n');
  if (theirs.includes("['athens', ...globSync('public/*/map/graph.json'")) return theirs;
  const re = /^[ \t]*const others = process\.argv\[2\] !== 'all' \? \[\] : .*$/m;
  if (!re.test(theirs)) return null;
  let out = theirs.replace(re, () => desired);
  // A city without an Overture trades list (the fork's Heraklion) gets empty trade squares
  // so the map workers do not wait for files that are not there.
  const tradeLine = "  if (sold.length) for (const [k, v] of trade(told, mapped(all), Array.from({ length: sold.length / 2 }, (_, k) => sold.subarray(k * 2, k * 2 + 2)))) files.set(k, v);";
  if (!out.includes('empty trade squares')) {
    if (!out.includes(tradeLine)) return null;
    const extra = [
      tradeLine,
      '  else for (const sheet of SHEETS) for (const f of readdirSync(inPublic(`${sheet}/c`))) {',
      '    // A city without an Overture trades list (the fork\'s Heraklion keeps its own shops): empty trade squares, so the workers load at once.',
      '    const [i, j] = f.split(\'.\')[0].split(\'_\').map(Number);',
      '    files.set(`trade/${sheet}_${Math.floor(i / 8)}_${Math.floor(j / 8)}`, new Uint8Array(0));',
      '  }',
    ].join('\n');
    out = out.replace(tradeLine, () => extra);
  }
  if (!out.includes("'athens', ...globSync('public/*/map/graph.json'") || !out.includes('filter((id) => id !== CITY.id)') || !out.includes('empty trade squares')) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
