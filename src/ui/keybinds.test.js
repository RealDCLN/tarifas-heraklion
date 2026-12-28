import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, GROUPS, Keybinds, STORE, actionDefault, codeLabel, isReservedCode, validCode } from './keybinds.js';

const storage = (initial) => {
  const data = {};
  if (initial !== undefined) data[STORE] = initial;
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => void (data[k] = String(v)), removeItem: (k) => void delete data[k] };
};
const fresh = (initial) => new Keybinds({ storage: storage(initial), listen: false });
const press = (code, isTrusted = true) => ({ code, isTrusted });

test('every action has one default key, unique across actions and fixed alternates', () => {
  const ids = new Set(), codes = new Map();
  for (const a of ACTIONS) {
    assert.ok(a.id && a.name && a.group, `action ${a.id} is named and grouped`);
    assert.ok(GROUPS.some((g) => g.id === a.group), `action ${a.id} has a known group`);
    assert.ok(!ids.has(a.id), `action ${a.id} is unique`);
    ids.add(a.id);
    for (const c of [a.code, ...(a.alt || [])]) {
      assert.ok(validCode(c) && !isReservedCode(c), `${a.id}: ${c} is a usable code`);
      assert.ok(!codes.has(c) || codes.get(c) === a.id, `${c} is not shared by ${a.id} and ${codes.get(c)}`);
      codes.set(c, a.id);
    }
  }
  const kb = fresh();
  for (const a of ACTIONS) {
    assert.equal(kb.code(a.id), a.code);
    assert.equal(kb.label(a.id), codeLabel(a.code));
  }
});

test('key names are printed the way the help prints them, including alternates', () => {
  assert.deepEqual(
    ['KeyW', 'Digit5', 'Numpad5', 'Numpad0', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowLeft', 'Comma', 'Slash'].map(codeLabel),
    ['W', '5', 'Num 5', 'Num 0', 'Space', 'Shift', 'RShift', '↑', '←', ',', '/'],
  );
  const kb = fresh();
  assert.equal(kb.ownerOf('ArrowUp'), 'gas');
  assert.equal(kb.ownerOf('Numpad5'), 'moutza');
  assert.equal(kb.canonical('ShiftRight'), 'ShiftLeft');
  assert.equal(kb.canonical('Numpad1'), 'Digit1');
  assert.equal(kb.canonical('KeyC'), 'KeyC');
  assert.equal(kb.canonical('KeyV'), 'KeyV');
  assert.equal(kb.canonical('Comma'), 'Comma');
  assert.equal(kb.canonical('Period'), 'Period');
});

test('changing a key frees the old one and never takes one that is in use', () => {
  const kb = fresh(), changes = [];
  kb.onChange((d) => changes.push(d));
  assert.deepEqual(kb.set('horn', 'KeyJ'), { ok: false, why: 'conflict', conflict: 'freddo' });
  assert.equal(kb.code('horn'), 'KeyH', 'the conflict left it alone');
  assert.equal(kb.code('freddo'), 'KeyJ');
  assert.deepEqual(changes, [], 'nothing changed, nobody was told');

  assert.deepEqual(kb.set('freddo', 'Digit8'), { ok: true });
  assert.deepEqual(kb.set('horn', 'KeyJ'), { ok: true });
  assert.equal(kb.code('horn'), 'KeyJ');
  assert.equal(kb.canonical('KeyJ'), 'KeyH');
  assert.equal(kb.canonical('KeyH'), null, 'the old key does nothing now');
  assert.equal(kb.label('horn'), 'J');
  assert.equal(changes.length, 2);
  assert.ok(changes.every((d) => d.action));
  assert.equal(kb.set('horn', 'KeyJ').unchanged, true, 'setting the same key changes nothing');
  assert.equal(changes.length, 2);
});

test('a key of another action, even a fixed alternate, is refused; own alternates are allowed', () => {
  const kb = fresh();
  assert.deepEqual(kb.set('horn', 'ArrowUp'), { ok: false, why: 'conflict', conflict: 'gas' });
  assert.deepEqual(kb.set('horn', 'Numpad5'), { ok: false, why: 'conflict', conflict: 'moutza' });
  assert.equal(kb.set('gas', 'ArrowUp').ok, true, 'gas may move onto its fixed alternate');
  assert.equal(kb.canonical('ArrowUp'), 'KeyW');
  assert.equal(kb.canonical('KeyW'), null, 'the old W is free');
  assert.equal(kb.set('horn', 'KeyW').ok, true, 'and another action can take it');
  assert.equal(kb.canonical('KeyW'), 'KeyH');
  assert.equal(kb.set('hand', 'ShiftRight').ok, true);
  assert.equal(kb.canonical('ShiftRight'), 'ShiftLeft');
  assert.equal(kb.canonical('ShiftLeft'), null);
});

test('reserved, modifier and invalid keys cannot be bound', () => {
  const kb = fresh();
  for (const c of ['Escape', 'Enter', 'Tab', 'Backquote', 'Slash', 'Equal', 'Minus', 'NumpadAdd', 'F5', 'F12', 'ControlLeft', 'AltLeft', 'MetaLeft', 'CapsLock']) {
    assert.deepEqual(kb.set('horn', c), { ok: false, why: 'reserved' }, c);
  }
  for (const c of ['', 'Key-H', 'not a code', 'x'.repeat(41), null, undefined, 5]) {
    assert.deepEqual(kb.set('horn', c), { ok: false, why: 'invalid' }, String(c));
  }
  assert.deepEqual(kb.set('', 'KeyV'), { ok: false, why: 'unknown' });
  assert.equal(kb.code('horn'), 'KeyH');
});

test('real keyboards follow the binding while a controller keeps the default keys', () => {
  const kb = fresh();
  kb.set('freddo', 'Digit8');
  kb.set('horn', 'KeyJ');
  assert.equal(kb.eventCode(press('KeyJ')), 'KeyH', 'a keyboard J is now the horn');
  assert.equal(kb.eventCode(press('KeyH')), null, 'a keyboard H does nothing');
  assert.equal(kb.eventCode(press('KeyH', false)), 'KeyH', 'the controller still presses H');
  assert.equal(kb.eventAction(press('KeyJ')), 'horn');
  assert.equal(kb.eventAction(press('KeyH')), null);
  assert.equal(kb.eventAction(press('KeyH', false)), 'horn');
  assert.equal(kb.eventAction(press('Digit5', false)), 'moutza');
  assert.equal(kb.eventAction(press('KeyC', false)), 'wirelessPTT');
  assert.equal(kb.eventCode(press('Escape')), null, 'Esc is handled apart from bindings');
  assert.equal(kb.eventCode(press('Escape', false)), 'Escape');
});

test('bindings persist, reset one or all, and ignore corrupt or conflicting saved data', () => {
  const s = storage();
  const kb = new Keybinds({ storage: s, listen: false });
  kb.set('freddo', 'Digit8');
  kb.set('horn', 'KeyJ');
  assert.equal(s.data[STORE], JSON.stringify({ v: 1, k: { horn: 'KeyJ', freddo: 'Digit8' } }));
  const again = new Keybinds({ storage: s, listen: false });
  assert.deepEqual([again.code('horn'), again.code('freddo')], ['KeyJ', 'Digit8']);
  assert.equal(again.label('horn'), 'J');

  assert.equal(again.reset('horn'), true);
  assert.equal(again.code('horn'), 'KeyH');
  assert.equal(again.code('freddo'), 'Digit8');
  assert.equal(again.reset('horn'), false);
  assert.equal(again.resetAll(), true);
  assert.equal(again.resetAll(), false);
  assert.equal(s.data[STORE], undefined, 'defaults need no saved entry');
  assert.ok(ACTIONS.every((a) => again.code(a.id) === actionDefault(a.id)));

  for (const bad of ['not json', 'null', '[]', '{"v":2,"k":{"horn":"KeyJ"}}', '{"v":1,"k":[]}']) {
    const b = new Keybinds({ storage: storage(bad), listen: false });
    assert.equal(b.code('horn'), 'KeyH', bad);
  }
  const clash = new Keybinds({ storage: storage(JSON.stringify({ v: 1, k: { horn: 'KeyJ' } })), listen: false });
  assert.deepEqual([clash.code('horn'), clash.code('freddo')], ['KeyH', 'KeyJ'], 'an override that collides with another action\'s default is ignored');
  const altClash = new Keybinds({ storage: storage(JSON.stringify({ v: 1, k: { horn: 'ArrowUp', freddo: 'Digit8' } })), listen: false });
  assert.deepEqual([altClash.code('horn'), altClash.code('freddo')], ['KeyH', 'Digit8'], 'a fixed alternate stays with its action');
  const swapped = new Keybinds({ storage: storage(JSON.stringify({ v: 1, k: { horn: 'KeyJ', freddo: 'KeyH' } })), listen: false });
  assert.deepEqual([swapped.code('horn'), swapped.code('freddo')], ['KeyJ', 'KeyH'], 'a coherent saved swap stays');
  const reserved = new Keybinds({ storage: storage(JSON.stringify({ v: 1, k: { horn: 'Escape', gas: 'ArrowUp', hand: 'ShiftRight' } })), listen: false });
  assert.deepEqual([reserved.code('horn'), reserved.code('gas'), reserved.code('hand')], ['KeyH', 'ArrowUp', 'ShiftRight']);
  const broken = new Keybinds({ storage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }, listen: false });
  assert.equal(broken.set('horn', 'Digit8').ok, true, 'storage that throws does not break playing');
  assert.equal(broken.code('horn'), 'Digit8');
});
