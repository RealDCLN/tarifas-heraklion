// Hard mode: only the destination's name, no arrow, no circle on the map, no GPS route to it, and it remembers the choice.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HardMode, STORE, wireHard } from './hard.js';

const memory = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
};

test('hard mode is off unless switched on, and the choice is kept in the browser', () => {
  const storage = memory();
  const h = new HardMode(storage);
  assert.equal(h.on, false);
  assert.equal(h.toggle(), true);
  assert.equal(storage.data.get(STORE), '1');
  assert.equal(new HardMode(storage).on, true, 'a new page remembers it');
  assert.equal(h.toggle(), false);
  assert.equal(storage.data.has(STORE), false);
  h.set(true);
  assert.equal(h.on, true);
});

test('storage that throws or has junk leaves hard mode safely off', () => {
  assert.equal(new HardMode({ getItem() { throw new Error('no'); } }).on, false);
  assert.equal(new HardMode(memory({ [STORE]: 'yes' })).on, false);
  const broken = new HardMode({ getItem: () => null, setItem() { throw new Error('full'); }, removeItem() { throw new Error('no'); } });
  assert.equal(broken.set(true), true);
  assert.equal(broken.set(false), false);
  assert.equal(new HardMode(null).toggle(), true);
});

function bench(on = false) {
  const calls = [];
  const fares = {
    arrow(...a) { calls.push(['arrow', ...a]); return 'paid'; },
    point(...a) { calls.push(['point', ...a]); return 'pointed'; },
  };
  const hud = {
    job(...a) { calls.push(['job', ...a]); },
    arrow(a) { calls.push(['hud.arrow', a]); },
  };
  const map = { ride(...a) { calls.push(['ride', ...a]); } };
  const storage = memory();
  const state = new HardMode(storage);
  state.on = on;
  const originals = wireHard({ fares, hud, map, state });
  return { calls, fares, hud, map, state, originals };
}

test('the arrow cannot be bought, given, or shown while hard mode is on', () => {
  const b = bench(true);
  assert.equal(b.fares.arrow(), undefined);
  assert.deepEqual(b.calls, [], 'the paid arrow is not started at all');
  assert.equal(b.fares.point('camera'), 'pointed');
  assert.deepEqual(b.calls, [['point', 'camera'], ['hud.arrow', null]], 'the arrow on the HUD is put out after pointing');
  b.state.set(false);
  b.calls.length = 0;
  assert.equal(b.fares.arrow(), 'paid');
  b.fares.point('camera');
  assert.deepEqual(b.calls, [['arrow'], ['point', 'camera']], 'with hard mode off the original runs and points as before');
});

test('the note keeps the name but loses the lost button; the map loses the destination circle', () => {
  const b = bench(true);
  b.hud.job({ el: 'Κνωσός' }, true, false, 5);
  assert.deepEqual(b.calls.at(-1), ['job', { el: 'Κνωσός' }, false, false, 5]);
  b.map.ride({ x: 1, z: 2 }, { x: 3, z: 4 });
  assert.deepEqual(b.calls.at(-1), ['ride', null, null]);
  b.state.set(false);
  b.hud.job({ el: 'Κνωσός' }, true);
  b.map.ride({ x: 1, z: 2 }, { x: 3, z: 4 });
  assert.deepEqual(b.calls.slice(-2), [['job', { el: 'Κνωσός' }, true], ['ride', { x: 1, z: 2 }, { x: 3, z: 4 }]]);
});
