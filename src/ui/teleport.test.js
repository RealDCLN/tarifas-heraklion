// The hidden map tool: locked unless the passphrase hash matches (or this browser remembered it), real places only, and a safe road to stand on.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

process.env.CITY_ID = 'heraklion'; // every test file is a process of its own
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.location ??= { search: '?q=light' };

class Classes {
  constructor() { this.set = new Set(); }
  add(n) { this.set.add(n); }
  remove(n) { this.set.delete(n); }
  contains(n) { return this.set.has(n); }
  toggle(n, force) { const on = force === undefined ? !this.set.has(n) : !!force; on ? this.set.add(n) : this.set.delete(n); return on; }
}
class FakeEl {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = new Map();
    this.attrs = new Map();
    this.dataset = {};
    this.classList = new Classes();
    this.style = {};
    this.value = '';
    this.textContent = '';
    this.hidden = false;
    this.offsetWidth = 0;
    this._html = '';
  }
  set className(v) { this.classList = new Classes(); for (const n of String(v).split(/\s+/).filter(Boolean)) this.classList.add(n); }
  get className() { return [...this.classList.set].join(' '); }
  set innerHTML(v) { this._html = String(v); if (v === '') this.children = []; }
  get innerHTML() { return this._html; }
  append(...all) { for (const c of all) (c.parent = this), this.children.push(c); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this), (this.parent = null); }
  addEventListener(type, fn) { (this.listeners.get(type) ?? this.listeners.set(type, []).get(type)).push(fn); }
  fire(type, e = {}) { for (const fn of this.listeners.get(type) || []) fn({ preventDefault() {}, stopPropagation() {}, target: this, ...e }); }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  focus() { this.focused = true; }
  closest() { return null; }
}
globalThis.document = {
  body: { classList: { add() {} } },
  createElement: (tag) => new FakeEl(tag),
  addEventListener() {},
};
const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
globalThis.localStorage = memory();

const read = (f) => JSON.parse(readFileSync(new URL(`../../public/heraklion/map/${f}.json`, import.meta.url), 'utf8'));
const graph = read('graph'), places = read('places');
const { Nav } = await import('../game/nav.js');
const { PaperMap } = await import('./hud.js');
const T = await import('./teleport.js');
const { UNLOCK_KEY, TELEPORT_HASH, catalogue, search, roadFor, matchesCode, sha256, sha256js, isUnlocked, rememberUnlock, fold } = T;
const nav = new Nav().read(graph, places);
const groups = catalogue(nav);
const all = groups.flatMap((g) => g.items);
const find = (to) => all.find((p) => p.to === to);

test('the lock compares SHA-256 of the trimmed, lowercased passphrase, with both Web Crypto and the fallback', async () => {
  assert.equal(TELEPORT_HASH, '29928f2ed7d52cc30d15fcbce9ecb85e3c5a67b520e5f2c07ad0469cbeae8140');
  assert.equal(await sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256js('abc'), await sha256('abc')); // the fallback agrees with Web Crypto
  assert.equal(sha256js(''), await sha256(''));
  assert.equal(sha256js('Δοκιμή κωδικού'), await sha256('Δοκιμή κωδικού'));
  const dummy = await sha256('test passphrase'); // a test hash only; never the real passphrase
  assert.equal(await matchesCode('  TeSt PaSsPhRaSe  ', dummy), true);
  assert.equal(await matchesCode('TEST PASSPHRASE', dummy), true);
  assert.equal(await matchesCode('test passphrase!', dummy), false);
  assert.equal(await matchesCode('', dummy), false);
  assert.equal(await matchesCode('   ', dummy), false);
  assert.equal(await matchesCode('test passphrase', 'not-a-hash'), false);
  assert.equal(await matchesCode('test passphrase'), false, 'a wrong phrase stays locked against the real hash');
  assert.equal(await matchesCode('  ΔΟΚΙΜΗ  ', await sha256('δοκιμη')), true, 'Greek uppercase is lowered first');
});

test('the unlock is remembered in localStorage, and storage that refuses simply stays locked', () => {
  const store = memory();
  assert.equal(isUnlocked(store), false);
  assert.equal(rememberUnlock(store), true);
  assert.equal(store.getItem(UNLOCK_KEY), '1');
  assert.equal(isUnlocked(store), true);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(isUnlocked(broken), false);
  assert.equal(rememberUnlock(broken), false);
  assert.equal(isUnlocked(undefined), false);
});

test('the place list comes from the map itself: grouped, in Greek, deduplicated, searchable', () => {
  assert.ok(groups.length >= 10, `${groups.length} groups`);
  assert.ok(all.length >= 100, `${all.length} places`);
  assert.equal(new Set(all.map((p) => fold(p.to))).size, all.length, 'no place appears twice');
  assert.ok(groups.every((g) => g.area && g.items.length && g.items.every((p) => p.area === g.area)));
  for (const to of ['στα Λιοντάρια', 'στην Κνωσό', 'στο Λιμάνι', 'στην Αμμουδάρα', 'στον Καρτερό']) assert.ok(find(to), `${to} is offered`);
  const lions = find('στα Λιοντάρια');
  assert.ok(Number.isFinite(lions.x) && Number.isFinite(lions.z) && Number.isInteger(lions.edge));
  assert.ok(lions.area === 'Κέντρο');
  assert.deepEqual(search(groups, 'λιονταρ'), [{ area: 'Κέντρο', items: [lions] }]);
  assert.ok(search(groups, 'ΚΝΩΣΟΣ').some((g) => g.items.some((p) => p.to === 'στην Κνωσό')), 'accent- and case-insensitive Greek');
  assert.ok(search(groups, 'knossos').some((g) => g.items.some((p) => p.to === 'στην Κνωσό')), 'English names work too');
  assert.deepEqual(search(groups, 'zzzzzzz'), []);
  assert.equal(search(groups, '').length, groups.length);
});

test('every offered place stands on a drivable, open street clear of the junction ends', () => {
  for (const p of all) {
    const r = roadFor(nav, p);
    assert.ok(r && r.e && r.e.cls < 6, `${p.to} has no road`);
    assert.ok(r.s >= 0 && r.s <= r.e.len && Number.isFinite(r.s), `${p.to} s=${r.s}`);
    const margin = Math.min(12, r.e.len / 2) - 1e-6;
    assert.ok(r.s >= margin && r.s <= r.e.len - margin, `${p.to} stands clear of the ends`);
    const [x, z] = nav.at(r.e, r.s, 1);
    assert.ok(Number.isFinite(x) && Number.isFinite(z));
  }
  const lions = find('στα Λιοντάρια'), parked = roadFor(nav, lions);
  assert.equal(parked.e.i, lions.edge, 'a place with its own named street stop lands on that street');
});

test('a landmark off the road network falls back to the nearest open street, and the sea has none', () => {
  const lions = find('στα Λιοντάρια');
  const offRoad = roadFor(nav, { x: 18.7, z: -18, edge: null, to: 'στα Λιοντάρια' });
  assert.ok(offRoad && offRoad.e && offRoad.e.cls < 6, 'drivable street near the fountain square');
  assert.ok(Math.hypot(nav.at(offRoad.e, offRoad.s, 1)[0] - 18.7, nav.at(offRoad.e, offRoad.s, 1)[1] + 18) <= 260);

  const own = nav.edges[lions.edge];
  const closed = { edges: nav.edges, shut: { off: (e) => e === own }, nearest: (x, z, R, ok) => nav.nearest(x, z, R, ok) };
  const other = roadFor(closed, lions);
  assert.ok(other && other.e !== own, 'a closed street is not used');

  assert.equal(roadFor(nav, { x: 0, z: -1000, edge: null }), null, 'in the sea');
  assert.equal(roadFor(nav, { x: 20000, z: 20000, edge: null }), null, 'far outside town');
  assert.equal(roadFor(nav, { x: NaN, z: 0 }), null);
  assert.equal(roadFor(nav, null), null);
});

const prepare = () => {
  const root = new FakeEl('div'), m = Object.create(PaperMap.prototype);
  Object.assign(m, { root, nav, car: { x: 100, z: 50, h: 0.4 }, unlocked: false, onTeleport: null, view: null });
  PaperMap.prototype.buildHere.call(m, root);
  return { m, root };
};
const clicks = (m, n) => { for (let i = 0; i < n; i++) m.hereCard.fire('click'); };
const submit = async (m, value) => { m.gate.children.find((c) => c.tag === 'input').value = value; await m.gate.onsubmit({ preventDefault() {} }); };

test('the map is locked by default: no teleport button, no list, and only five quick taps ask for the passphrase', () => {
  globalThis.localStorage = memory();
  const { m, root } = prepare();
  assert.equal(m.unlocked, false);
  assert.equal(root.children.some((c) => c.classList.contains('tele-btn') || c.classList.contains('tele-panel')), false);
  assert.equal(m.teleBtn, undefined);
  clicks(m, 4);
  assert.equal(m.gate, undefined, 'four taps do nothing');
  assert.equal(m.teleBtn, undefined);
  clicks(m, 1);
  assert.ok(m.gate, 'the fifth tap opens the quiet passphrase dialog');
  assert.ok(m.gate.classList.contains('gate'));
  assert.equal(m.gate.children.some((c) => c.tag === 'input' && c.type === 'password'), true);
  assert.equal(m.teleBtn, undefined, 'still no picker');
  assert.equal(root.children.some((c) => c.classList.contains('tele-btn') || c.classList.contains('tele-panel')), false);
  m.gate.children.find((c) => c.tag === 'div').children.find((c) => c.textContent === 'Άκυρο' || c.innerHTML === 'Άκυρο')?.onclick?.();
  assert.equal(m.gate, null, 'cancel closes it');
});

test('a wrong passphrase refuses quietly and leaves everything locked; the right one mounts the picker and is remembered', async () => {
  globalThis.localStorage = memory();
  const { m, root } = prepare();
  m.gateHash = await sha256('test code'); // injected test hash; the real hash is untouched
  clicks(m, 5);
  assert.ok(m.gate);
  await submit(m, 'not the code');
  assert.equal(m.unlocked, false);
  assert.equal(m.teleBtn, undefined);
  assert.equal(root.children.some((c) => c.classList.contains('tele-btn') || c.classList.contains('tele-panel')), false);
  assert.equal(globalThis.localStorage.getItem(UNLOCK_KEY), null);
  assert.equal(m.gate.children.find((c) => c.tag === 'input').value, '', 'the wrong text is cleared');
  assert.ok(m.gate.classList.contains('no'), 'only a quiet shake');
  assert.equal(m.gate.children.some((c) => /λάθος|error|wrong/i.test(c.innerHTML || c.textContent)), false, 'no error words');

  await submit(m, '  TEST CODE  ');
  assert.equal(m.unlocked, true);
  assert.equal(m.gate, null, 'dialog closes');
  assert.equal(globalThis.localStorage.getItem(UNLOCK_KEY), '1');
  assert.ok(m.teleBtn && m.telePanel, 'the tool is mounted');
  assert.equal(root.children.includes(m.teleBtn), true);
  assert.equal(m.teleBtn.textContent || m.teleBtn.innerHTML, 'Τηλεμεταφορά');
  assert.equal(m.telePanel.classList.contains('on'), true, 'the picker opens ready to use');
  assert.match(m.teleList.innerHTML, /tele-go/);
  assert.match(m.teleList.innerHTML, /στα Λιοντάρια/);
  assert.doesNotMatch(m.teleList.innerHTML, /\d+\.\d+/, 'no coordinates in the DOM');

  // a fresh page with the stored flag mounts the tool without asking again
  const second = prepare();
  second.m.unlocked = isUnlocked();
  if (second.m.unlocked) PaperMap.prototype.mountTeleport.call(second.m);
  assert.equal(second.m.unlocked, true);
  assert.ok(second.m.teleBtn);
});

test('choosing a place asks main.js to move the cab, closes the map on success and reports a failure in place', async () => {
  globalThis.localStorage = memory();
  const { m } = prepare();
  m.unlocked = true;
  PaperMap.prototype.mountTeleport.call(m);
  PaperMap.prototype.openTeleport.call(m, true);
  const place = find('στην Κνωσό');
  let got = null, closed = null;
  m.onTeleport = async (p) => ((got = p), true);
  m.toggle = (on) => (closed = on);
  m.view = { x: 0, z: 0, k: 0.2 };
  m.pinned = { x: 1, z: 2, el: 'x' };
  m.part = { x: 0, z: 0 };
  const ok = await m.jumpTo(place);
  assert.equal(ok, true);
  assert.equal(got, place);
  assert.equal(closed, false, 'map closes on the new street');
  assert.equal(m.view, null, 'next opening centres on the new part of town');
  assert.equal(m.pinned, null);
  assert.equal(m.telePanel.classList.contains('on'), false);
  assert.equal(m.teleSay.textContent, '');

  // failure keeps the map open and says so
  PaperMap.prototype.openTeleport.call(m, true);
  m.onTeleport = async () => false;
  m.toggle = () => assert.fail('must not close the map when there is no road');
  assert.equal(await m.jumpTo(place), false);
  assert.equal(m.teleSay.textContent, 'Δεν βρέθηκε δρόμος για εκεί.');
  assert.equal(m.telePanel.classList.contains('on'), true);
  assert.equal(m.teleBusy, false);
  assert.equal(await m.jumpTo(null), false);
});
