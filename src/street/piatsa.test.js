// What is written down of those who queue at a taxi rank: /admin counts it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), location: new URL('http://localhost/?q=light') });
const { Piatsa } = await import('./piatsa.js'), { STANDS } = await import('../game/stands.js');

const ME = 7, { key } = STANDS[0];
/** Our cab at the first rank. say: what the city says of it at so many seconds, [cabs in line, who waits, who walks to which cab]. */
function queue() {
  const notes = [], clock = { frame: 0 }, none = () => {};
  const g = { car: { x: 0, z: 0 }, others: { mine: ME, all: new Map() }, fares: { state: 'free', p: null, g: { licence: { line: { on: true } } } }, clock, record: { note: (...n) => notes.push(n) } };
  const q = Object.assign(new Piatsa({ g, frame: 1 }), { one: (n, seed, stand) => ({ n, stand }), come: none, show: none, over: none });
  q.up.set(key, {});
  return { q, notes, say: (secs, ...at) => ((clock.frame = secs * 1000), q.hear({ at: at.length ? [[key, ...at]] : [] }), q.update(0.1, true)) };
}

test('whoever gets into the queue is written down once, with who stood there already', () => {
  const { notes, say } = queue();
  say(1, [3, ME], [[1, 5, 0], [2, 6, 9000]], []), say(2, [3, ME], [[1, 5, 0], [2, 6, 9000]], []), say(3, [ME], [[2, 6, 9000]], []);
  assert.deepEqual(notes, [['stand', { at: key, place: 2, there: 1 }]]);
});
test('and whoever drives off without anybody, after how long', () => {
  const { notes, say } = queue();
  say(1, [ME], [], []), say(31, [ME], [], []), say(41);
  assert.deepEqual(notes[1], ['rank', { at: key, secs: 40, place: 1 }]);
});
test('whoever gets a passenger has not left, and waited since they came', () => {
  const { q, notes, say } = queue();
  say(1, [ME], [], []), say(21, [], [], [[ME, 4, 5]]), say(25, [], [], [[ME, 4, 5]]), say(26);
  assert.deepEqual([notes.length, q.since], [1, 1000]);
});
test('also when somebody who stood there comes over at once', () => {
  const { q, notes, say } = queue();
  say(5, [], [], [[ME, 4, 5]]), say(9);
  assert.deepEqual([notes, q.since], [[['stand', { at: key, place: 1, there: 1 }]], 5000]);
});
