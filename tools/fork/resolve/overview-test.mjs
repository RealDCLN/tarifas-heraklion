// Resolver for src/ui/overview.test.js. Upstream's new map-note test expects
// the GPS note that the fork suppresses (the fork draws the cab itself), so
// keep upstream's new tests and adapt that first one to the fork's behavior.
const FORK_TEST = `test('only the map of somebody who drives shows their own cab, and never says the map hides it or that only a GPS shows exactly', () => {
  const car = { x: 0, z: 0, h: 0 }, says = ({ has }) => [has('Είστε εδώ'), has('Είστε κάπου εδώ'), has('ακριβώς'), has('δεν δείχνει')];
  const live = (more) => {
    const d = drawn(more);
    PaperMap.prototype.over.call(d.m);
    return d;
  };
  assert.deepEqual(says(live({ car })), [true, false, false, false]);
  assert.deepEqual(says(live({})), [false, false, false, false], 'the one in /admin');
  assert.deepEqual(says(live({ car, here: car })), [true, false, false, false], 'the first map of a shift shows the cab');
  assert.deepEqual(says(live({ car, guide: { line: () => [] } })), [true, false, false, false], 'and so does a GPS');
});
`;

export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  if (theirs.includes('never says the map hides it or that only a GPS shows exactly')) return theirs;
  const start = "test('only the map of somebody who drives says roughly where they are, and what shows it exactly', () => {";
  const end = "test('a ride opens with both its ends and the circle on it', () => {";
  const i = theirs.indexOf(start), j = theirs.indexOf(end, i + start.length);
  if (i < 0 || j < 0) return null;
  const out = theirs.slice(0, i) + FORK_TEST + theirs.slice(j);
  if (!out.includes('never says the map hides it') || !out.includes("test('a ride opens with both its ends and the circle on it'") || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
