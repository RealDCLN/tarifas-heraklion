// Where the cab is, in Greek: real streets and neighbourhoods of Heraklion on the map, and the map marker that moves with the cab.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

process.env.CITY_ID = 'heraklion'; // every test file is a process of its own
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.location ??= { search: '?q=light' };
globalThis.document ??= { body: { classList: { add() {} } }, createElement: () => ({ getContext: () => null, style: {}, addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {} }), addEventListener() {} };

const read = (f) => JSON.parse(readFileSync(new URL(`../../public/heraklion/map/${f}.json`, import.meta.url), 'utf8'));
const graph = read('graph'), places = read('places');
const { CITY } = await import('#here');
const { Nav } = await import('../game/nav.js');
const { locate, inSea, streetTitle, areaAt, nearPlace, AREAS } = await import('./locate.js');
const { SEA } = await import('../cities/heraklion/coast.js');
const { PaperMap } = await import('./hud.js');
const nav = new Nav().read(graph, places);

const at = (to) => {
  const f = nav.places.famous.find((p) => p[0] === to);
  assert.ok(f, `no place «${to}» in the map's places`);
  return { x: f[2] / 10, z: f[3] / 10, px: f[5] / 10, pz: f[6] / 10, edge: f[4] };
};
const clean = (s) => !/\b\d+\.\d+\b/.test(s) && !/\b(?:NaN|undefined|null|\[object)/.test(s);

test('the map knows the street and the neighbourhood of a cab on real Heraklion streets', () => {
  const centre = locate(nav, 0, 0, SEA);
  assert.equal(centre.area, 'Κέντρο');
  assert.match(centre.title, /^Οδός /);
  assert.match(centre.street, /[Α-Ωα-ωίϊΐόάέύϋΰήώ]{3}/);
  assert.ok(centre.detail.startsWith('Κέντρο'), centre.detail);
  assert.match(centre.detail, /Κοντά /); // a known landmark is close
  assert.ok(clean(centre.title) && clean(centre.detail));

  // a named main street of the centre: the title keeps the map's spelling and adds «Οδός»
  const mid = (edge) => nav.at(edge, edge.len / 2, 1), near = ([x, z]) => Math.hypot(x - 500, z - 600);
  const e = nav.edges.filter((edge) => edge && edge.cls < 5 && edge.main && nav.names[edge.name]?.[0] === 'Δημοκρατίας').sort((a, b) => near(mid(a)) - near(mid(b)))[0];
  assert.ok(e, 'Δημοκρατίας is on the map');
  const [x, z] = mid(e);
  const lib = locate(nav, x, z, SEA);
  assert.equal(lib.title, 'Οδός Δημοκρατίας');
  assert.equal(lib.area, 'Ανάληψη');
  assert.ok(lib.detail.startsWith(lib.area), lib.detail);
});

test('the neighbourhoods read in Greek, from the places the map already has', () => {
  const cases = [
    ['στο Λιμάνι', 'Λιμάνι'],
    ['στο Ενετικό Λιμάνι', 'Λιμάνι'],
    ['στην Κνωσό', 'Κνωσός'],
    ['στη Νέα Αλικαρνασσό', 'Νέα Αλικαρνασσός'],
    ['στον Καρτερό', 'Καρτερός'],
    ['στους Πατέλες', 'Πατέλες'],
    ['στην Αμμουδάρα', 'Αμμουδάρα'],
    ['στο Γιόφυρο', 'Γιόφυρος'],
    ['στο Γάζι', 'Γάζι'],
    ['στα Καμίνια', 'Καμίνια'],
    ['στη Φιλοθέη', 'Φιλοθέη'],
    ['στη Νέα Φορτέτσα', 'Νέα Φορτέτσα'],
    ['στη Φορτέτσα', 'Φορτέτσα'],
    ['στα Νέα Αλάτσατα', 'Νέα Αλάτσατα'],
    ['στις Μεσαμπελιές', 'Μεσαμπελιές'],
    ['στον Κατσαμπά', 'Κατσαμπάς'],
    ['στο Ατσαλένιο', 'Ατσαλένιο'],
    ['στην Καλλιθέα', 'Καλλιθέα'],
  ];
  for (const [to, name] of cases) {
    const p = at(to), l = locate(nav, p.x, p.z, SEA);
    assert.equal(l.area, name, to);
    assert.ok(l.title === name || l.title.startsWith('Οδός '), `${to}: ${l.title}`);
    assert.ok(clean(l.title) && clean(l.detail), `${to}: ${l.title} / ${l.detail}`);
    assert.ok(!/[a-z]{4,}/i.test(l.title.replace(/[^A-Za-z]/g, '')) || /Οδός/.test(l.title), `${to} has no English slug: ${l.title}`);
  }
  // the names shown are the nominative Greek forms, not the prompts with «στην/στον/στους»
  const knossos = at('στην Κνωσό');
  assert.equal(areaAt(nav, knossos.x, knossos.z, SEA).name, 'Κνωσός');
  for (const list of Object.values(AREAS)) assert.ok(list[0] && !/^(στην|στον|στους|στις|στα|στο|στη) /.test(list[0]), list[0]);
});

test('every neighbourhood anchor comes from a place on the map, not from invented coordinates', () => {
  const prompts = new Set(nav.places.famous.map((f) => f[0]));
  for (const key of Object.keys(AREAS)) assert.ok(prompts.has(key), `${key} is not in nav.places.famous`);
});

test('sea, off the map and unknown places fall back quietly, without coordinates or ids', () => {
  assert.equal(inSea(SEA, 0, -1000), true);
  assert.equal(inSea(SEA, 0, 0), false);
  const sea = locate(nav, 0, -1000, SEA);
  assert.deepEqual([sea.title, sea.sea], ['Θάλασσα', true]);
  assert.equal(sea.detail, 'Δεν υπάρχει δρόμος εδώ');
  assert.equal(sea.street, '');

  const far = locate(nav, -20000, 5000, SEA);
  assert.equal(far.area, 'Έξω από την πόλη');
  assert.equal(far.title, 'Έξω από την πόλη');
  assert.equal(far.detail, 'Δεν υπάρχει δρόμος εδώ');

  const blank = locate({}, 10, 10, null);
  assert.ok(blank.title && clean(blank.title), blank.title);
  assert.equal(streetTitle(''), '');
  assert.equal(streetTitle('Λεωφόρος Δημοκρατίας'), 'Λεωφόρος Δημοκρατίας');
  assert.equal(streetTitle('25ης Αυγούστου'), 'Οδός 25ης Αυγούστου');
  assert.equal(streetTitle('Πάροδος Καλοκαιρινού'), 'Πάροδος Καλοκαιρινού');
});

test('the location label does not expose numbers, ids or English slugs', () => {
  for (const to of ['στα Λιοντάρια', 'στην Κνωσό', 'στο Λιμάνι', 'στο Αρχαιολογικό Μουσείο']) {
    if (!nav.places.famous.some((f) => f[0] === to)) continue;
    const p = at(to), l = locate(nav, p.px ?? p.x, p.pz ?? p.z, SEA);
    assert.ok(clean(l.title) && clean(l.detail), `${to}: ${l.title} | ${l.detail}`);
    assert.ok(!/[a-z]{4,}/.test(l.title), `${to}: ${l.title}`);
    assert.ok(!/[a-z]{4,}/.test(l.detail), `${to}: ${l.detail}`);
  }
  const lions = nav.places.famous.find((p) => p[0] === 'στα Λιοντάρια');
  assert.ok(lions, 'the Lions fountain is on the map');
  assert.ok(nearPlace(nav, lions[5] / 10, lions[6] / 10, 40)?.to === 'στα Λιοντάρια');
});

test('every anchor in the Greek area table is reachable and the map details update as the cab moves', () => {
  const card = (m) => {
    m.hereCard = { classList: { toggle: (c, on) => (on ? m.classes.add(c) : m.classes.delete(c)) } };
    m.classes = new Set();
    m.hereTitle = { textContent: '' };
    m.hereSub = { textContent: '', hidden: false };
    return m;
  };
  const m = card(Object.assign(Object.create(PaperMap.prototype), { nav, sea: SEA, car: { x: 0, z: 0 } }));
  m.sayHere();
  const first = [m.hereTitle.textContent, m.hereSub.textContent];
  assert.match(first[0], /^Οδός /);
  assert.match(first[1], /^Κέντρο/);
  const said = m.saidHere;
  m.sayHere(); // nothing changed: it does not write the page again
  assert.equal(m.saidHere, said);

  m.car = { x: 621, z: -259 }; // the port
  m.sayHere();
  assert.equal(m.hereTitle.textContent, 'Οδός Νεάρχου');
  assert.match(m.hereSub.textContent, /^Λιμάνι/);
  assert.notEqual(m.saidHere, said);

  m.car = { x: 0, z: -1000 }; // in the sea: handled gracefully
  m.sayHere();
  assert.equal(m.hereTitle.textContent, 'Θάλασσα');
  assert.equal(m.hereSub.textContent, 'Δεν υπάρχει δρόμος εδώ');
  assert.ok(m.classes.has('sea'));

  m.car = { x: 621, z: -259 };
  m.sayHere();
  assert.ok(!m.classes.has('sea'));
});

test('the you-are-here marker follows the live cab position and heading, and points from the edge when panned off screen', () => {
  const spy = () => {
    const calls = [];
    return {
      calls,
      save: () => calls.push(['save']),
      restore: () => calls.push(['restore']),
      translate: (x, y) => calls.push(['translate', x, y]),
      rotate: (a) => calls.push(['rotate', a]),
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, fill() {}, stroke() {}, fillText() {},
      measureText: (t) => ({ width: t.length * 8 }),
    };
  };
  const m = Object.assign(Object.create(PaperMap.prototype), { view: { x: 0, z: 0, k: 1 }, car: { x: 100, z: 50, h: 0.5 }, labels: [], label(g, t, a, b, ink) { this.labels.push({ t, a, b, ink }); } });
  const one = spy();
  m.markHere(one, 400, 300);
  assert.deepEqual(one.calls.find((c) => c[0] === 'translate'), ['translate', 300, 200]);
  assert.ok(one.calls.some((c) => c[0] === 'rotate' && Math.abs(c[1] - 0.5) < 1e-9), 'arrow turned with the heading');
  assert.equal(m.labels.at(-1).t, 'Είστε εδώ');
  assert.equal(m.labels.at(-1).ink, '#da2e1c');

  // the same map, the cab driven and turned: the next overlay paints it where it is now
  Object.assign(m.car, { x: -40, z: 20, h: 2.1 });
  const two = spy();
  m.markHere(two, 400, 300);
  assert.deepEqual(two.calls.find((c) => c[0] === 'translate'), ['translate', 160, 170]);
  assert.ok(two.calls.some((c) => c[0] === 'rotate' && Math.abs(c[1] - 2.1) < 1e-9));

  // panned far away: the marker stays on the nearest edge and still says where the cab is
  Object.assign(m.car, { x: 5000, z: 0, h: 0 });
  const three = spy();
  m.markHere(three, 400, 300);
  const edge = three.calls.find((c) => c[0] === 'translate');
  assert.equal(edge[1], 400 - 34);
  assert.equal(edge[2], 150);
  assert.equal(m.labels.at(-1).t, 'Είστε εδώ');

  // and the map opens on the cab's part of town when the old view does not show it
  const t = Object.assign(Object.create(PaperMap.prototype), { car: { x: 5000, z: 5000 }, view: { x: 0, z: 0, k: 0.1 }, c: { clientWidth: 400, clientHeight: 300 } });
  assert.equal(t.inSight(), false);
  t.view = { x: 5000, z: 5000, k: 0.1 };
  assert.equal(t.inSight(), true);
});
