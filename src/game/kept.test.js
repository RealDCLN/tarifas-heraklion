import test from 'node:test';
import assert from 'node:assert/strict';
import { kept } from './kept.js';
import { FIRST } from '../cities/signs.js';

test('whoever has played in the first city finds what the browser kept, and the next cities have names of their own', () => {
  assert.equal(kept('tarifas-last', FIRST), 'tarifas-last'); // whichever city is the first of this game
  assert.equal(kept('tarifas-last', 'thessaloniki'), 'tarifas-last-thessaloniki');
  assert.equal(kept('tarifas-last', 'athens'), FIRST === 'athens' ? 'tarifas-last' : 'tarifas-last-athens');
});
