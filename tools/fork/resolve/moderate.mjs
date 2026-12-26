// The wireless runs in a city server: use the loaded city (CITY_ID in tests/tools),
// falling back to the fork's first city when nothing is set.
export default function resolve({ theirs }) {
  if (theirs.includes('process.env.CITY_ID || FIRST')) return theirs;
  const out = theirs.replace('this.o.city ?? FIRST', 'this.o.city ?? (process.env.CITY_ID || FIRST)');
  return out === theirs ? null : out;
}
