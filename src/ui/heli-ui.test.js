import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, formatDistance, formatInfo, mountHeliUI, stageText } from './heli-ui.js';

test('distance is in metres under a kilometre and in one-decimal kilometres above it', () => {
  assert.deepEqual(
    [0, 1, 84.4, 840, 950, 999, 999.6, 1000, 1420, 1849, 12345, '820', -25, null, undefined, NaN, '', 'far'].map(formatDistance),
    ['0 μ.', '1 μ.', '84 μ.', '840 μ.', '950 μ.', '999 μ.', '1,0 χλμ.', '1,0 χλμ.', '1,4 χλμ.', '1,8 χλμ.', '12,3 χλμ.', '820 μ.', '0 μ.', '', '', '', '', ''],
  );
});

test('the stage of the air-taxi job is said in Greek for every phase the game sends', () => {
  assert.deepEqual(Object.keys(STAGES), ['pickup', 'dropoff', 'wait']);
  assert.deepEqual(['pickup', 'dropoff', 'wait'].map(stageText), ['Παραλαβή επιβάτη', 'Προορισμός', 'Επόμενος επιβάτης…']);
  assert.equal(stageText('  Άλλη φάση '), 'Άλλη φάση');
  assert.deepEqual(['', '   ', null, undefined, 5].map(stageText), ['—', '—', '—', '—', '—']);
});

test('formatInfo turns the game info into the strings of the flight HUD', () => {
  assert.deepEqual(formatInfo({ altitude: 119.6, speed: 64.2, stage: 'dropoff', targetName: 'Κνωσός', distance: 820.4, fare: 12.4, completed: 3, earned: 36 }), {
    altitude: '120',
    speed: '64',
    stage: 'Προορισμός',
    target: 'Κνωσός',
    distance: '820 μ.',
    fare: '+12 €',
    tally: 'Ολοκληρωμένες: 3 · Έσοδα: 36 €',
  });
  assert.deepEqual(formatInfo({ altitude: 240, speed: -85, stage: 'wait', targetName: '  Λιμάνι  ', distance: 1420, fare: 0, completed: 0, earned: 0 }), {
    altitude: '240',
    speed: '85',
    stage: 'Επόμενος επιβάτης…',
    target: 'Λιμάνι',
    distance: '1,4 χλμ.',
    fare: '+0 €',
    tally: 'Ολοκληρωμένες: 0 · Έσοδα: 0 €',
  });
  assert.deepEqual(formatInfo({ altitude: '95', speed: '40.4', distance: '1250', fare: '8', completed: '2', earned: '16' }), {
    altitude: '95',
    speed: '40',
    stage: '—',
    target: '—',
    distance: '1,3 χλμ.',
    fare: '+8 €',
    tally: 'Ολοκληρωμένες: 2 · Έσοδα: 16 €',
  });
});

test('missing or odd info never breaks the flight HUD', () => {
  const empty = { altitude: '—', speed: '—', stage: '—', target: '—', distance: '', fare: '+0 €', tally: 'Ολοκληρωμένες: 0 · Έσοδα: 0 €' };
  for (const bad of [undefined, null, {}, 'x', 5, [], { altitude: NaN, speed: Infinity, stage: 7, targetName: 9, completed: -2 }]) assert.deepEqual(formatInfo(bad), empty, String(bad));
  assert.equal(formatInfo({ distance: -5 }).distance, '0 μ.', 'a distance below zero is no distance');
  assert.deepEqual(Object.keys(formatInfo({})), ['altitude', 'speed', 'stage', 'target', 'distance', 'fare', 'tally']);
});

test('without a page to mount on, the controller is a harmless no-op', () => {
  const c = mountHeliUI(null, { onToggle: () => assert.fail('no toggle') });
  assert.equal(c.button, null);
  assert.equal(c.hud, null);
  assert.equal(typeof c.setActive, 'function');
  assert.equal(typeof c.update, 'function');
  assert.equal(typeof c.destroy, 'function');
  c.setActive(true);
  c.update({ altitude: 100 });
  c.destroy();
});
