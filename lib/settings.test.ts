import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, MOST, Settings } from './settings';

test('everybody who drives may speak on the wireless until an admin says otherwise, in each city by itself', () => {
  assert.deepEqual([DEFAULTS.speak, ...['open', 'paid', 'closed', 'x', null].map((speak) => Settings.parse({ speak }).speak)], ['open', 'open', 'paid', 'closed', 'open', 'open']);
});
test('no city is full before all its numbers are taken, until an admin says otherwise', () => assert.deepEqual([DEFAULTS.full, DEFAULTS.least, Settings.parse({ full: 101 }).full, Settings.parse({ full: 75, least: 30 }).full], [100, 20, 100, 75]));
test('there are 20 free licences until an admin says otherwise, and never more than 80', () => {
  assert.deepEqual([DEFAULTS.licences, MOST], [20, 80]);
  assert.deepEqual([12, 20, 80, 81, 0, 'x'].map((licences) => Settings.parse({ licences }).licences), [12, 20, 80, 20, 20, 20]);
});
