// A real crash gets a μούτζα from the driver: the open palm goes out of the window
// at whoever was hit, at most once per crash and not again for a moment.

export const CRASH = 1.6, REST = 4000; // m/s of the blow, and milliseconds before another crash gets its own palm

/** Whether a hit should raise the hand now, and does it. now and last are in milliseconds; false: no gesture. */
export function crashMoutza(now, moutza, hit, last) {
  if (!moutza || !hit || hit.force < CRASH || now - last < REST) return false;
  if (moutza.wish > 0 || moutza.hands?.some((hand) => hand.on)) return false;
  moutza.ask();
  return true;
}
