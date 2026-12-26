import assert from 'node:assert/strict';
import test from 'node:test';
import { CRASH, REST, crashMoutza } from './moutza-crash.js';

function mock() {
  const calls = [];
  return { calls, moutza: { wish: 0, hands: [{ on: false }, { on: false }], ask: () => calls.push(1) } };
}
test('a hard blow raises the μούτζα once, after a rest, and not while one is already out', () => {
  const { calls, moutza } = mock(), hit = (force) => ({ force });
  assert.equal(crashMoutza(1000, moutza, hit(0.5), -REST), false);
  assert.equal(crashMoutza(1000, moutza, hit(CRASH), -REST), true);
  assert.deepEqual(calls, [1]);
  moutza.wish = 4;
  assert.equal(crashMoutza(2000, moutza, hit(CRASH), 1000), false);
  moutza.wish = 0;
  assert.equal(crashMoutza(3000, moutza, hit(CRASH), 1000), false, 'still resting from the first crash');
  moutza.hands[1].on = true;
  assert.equal(crashMoutza(6000, moutza, hit(CRASH), 1000), false, 'one is already out of the window');
  moutza.hands[1].on = false;
  assert.equal(crashMoutza(6000, moutza, hit(CRASH), 1000), true);
  assert.equal(crashMoutza(6000, null, hit(CRASH), -REST), false);
});
