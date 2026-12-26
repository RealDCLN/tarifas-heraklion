// Heraklion's destinations: the places everybody knows are really on its map, and a driver hears more than the same one or two.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.CITY_ID = 'heraklion'; // every test file is a process of its own
globalThis.location = new URL('http://localhost/?q=light');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)) };

const read = (f) => JSON.parse(readFileSync(new URL(`../../../public/heraklion/map/${f}.json`, import.meta.url), 'utf8'));
const graph = read('graph'), places = read('places'), stops = read('stops');
const { PLACES } = await import('./doors.js');
const { unrecorded } = await import('../../game/doors.js');
const { Nav } = await import('../../game/nav.js');
const { cut } = await import('../../../tools/pieces.mjs');
const { Pieces, ROUND } = await import('../../game/pieces.js');
const { Fares } = await import('../../game/fares.js');
const { Way } = await import('../../game/way.js');
const { SPAWNS } = await import('./roads.js');

const files = cut(graph, places, stops);
const pieces = new Pieces(new Nav(), async (k) => JSON.parse(JSON.stringify(files.get(k))), async (f) => (f === 'places' ? places : null));
await pieces.begin({ x: 255, z: -363, ...ROUND });
await pieces.rest();
const nav = pieces.nav, known = nav.places.famous.map((f) => [f[0], f[1], f[2] / 10, f[3] / 10]), ways = new Way(nav, known);
const cab = (x, z) => {
  const h = nav.nearest(x, z, 300, (e) => e.main && e.cls < 4) || nav.nearest(x, z, 300, (e) => e.main), [cx, cz, dx, dz] = nav.at(h.e, h.s, 1);
  return { x: cx, z: cz, h: Math.atan2(dz, dx), v: 0 };
};
const fare = (good, car) => Object.assign(Object.create(Fares.prototype), {
  g: { nav, car, pieces, sound: { recorded: () => false, learn() {}, preload() {} } },
  ways, p: { voice: 'stavros', tourist: false }, good, done: good, t: 100, lately: [], bound: null, tourist: false,
});
const rides = async (good, x, z, n) => {
  const car = cab(x, z), f = fare(good, car), out = [];
  for (let k = 0; k < n; k++) {
    f.bound = null;
    await f.expect({ voice: 'stavros', tourist: false });
    const to = f.bound?.to;
    assert.ok(to, `no destination from ${x}, ${z} after ${k} rides`);
    out.push({ to, dist: ways.plan(car, to)?.dist ?? Infinity });
    f.asked(to);
  }
  return out;
};
const tally = (list, of = (r) => r.to.en) => {
  const counts = new Map();
  for (const r of list) counts.set(of(r), (counts.get(of(r)) || 0) + 1);
  return { distinct: counts.size, most: Math.max(...counts.values()) };
};

test('every place of Heraklion that everybody knows stands on a named street of the map', () => {
  const fromMap = places.famous.filter((f) => !unrecorded(f[1])).length;
  assert.ok(PLACES.length >= 45, `${PLACES.length} places`);
  assert.equal(nav.places.famous.length, fromMap + PLACES.length);
  assert.equal(new Set(nav.places.famous.map((f) => f[1])).size, nav.places.famous.length, 'two places share a name');
  for (const [to, en] of PLACES) {
    assert.match(to, /^στ(ο|η|ον|ην|α|ις|ους|ου) /, to);
    assert.match(en, /^[ -~]+$/, en);
    assert.ok(nav.places.famous.some((f) => f[1] === en), en);
  }
});

test('a page with no recorded voices still has the map\'s addresses and landmarks', async () => {
  assert.deepEqual(files.get('first').index.doors, {});
  assert.equal(nav.places.addresses.length, places.addresses.length);
  assert.equal((await pieces.doors('stavros')).length, places.addresses.length);
});

test('a beginner is not sent far from any place where a shift starts', async () => {
  for (const [name, x, z] of SPAWNS) {
    const car = cab(x, z), f = fare(0, car);
    f.bound = null;
    await f.expect({ voice: 'stavros', tourist: false });
    const to = f.bound?.to, dist = to && (ways.plan(car, to)?.dist ?? Infinity);
    assert.ok(dist > 300 && dist < 2200, `${name}: ${Math.round(dist)} m`);
  }
});

test('nobody hears the same one or two places all evening, even where few are near', async () => {
  const atStart = await rides(0, 255, -363, 40), karteros = await rides(0, 2400, 50, 40), knossos = await rides(0, 2500, 4500, 40);
  for (const [label, list, least, most] of [['start', atStart, 15, 10], ['Karteros', karteros, 6, 14], ['Knossos', knossos, 6, 15]]) {
    const { distinct, most: top } = tally(list);
    assert.ok(distinct >= least && top <= most, `${label}: ${distinct} different, one asked ${top} times`);
  }
});

test('higher ranks hear landmarks and numbers, and never get left without a destination', async () => {
  for (const [good, x, z, least] of [[4, 255, -363, 15], [4, 2500, 4500, 10], [12, 60, 60, 15], [12, -3500, 0, 15]]) {
    const list = await rides(good, x, z, 40), { distinct } = tally(list);
    assert.ok(distinct >= least, `${good} from ${x}, ${z}: ${distinct} different`);
    assert.ok(list.some((r) => r.to.radius === 60 || r.to.radius === 34), `${good} from ${x}, ${z}: only famous places`);
  }
});
