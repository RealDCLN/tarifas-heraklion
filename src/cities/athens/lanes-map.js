// Written by tools/lanes.mjs. The lanes are those of OpenStreetMap (ODbL)
/** Which way each lane before the lights leads: [number of the street, 1 against the way it is drawn, one figure per lane as in src/game/turns.js, where that is, which light each has if not all the usual one] */
export const LANES = [[14969,0,"9222",[-133,900],[6,6,6,6]],[14971,0,"322",[-117,944],[6,6,6]],[14973,0,"11222",[-103,917],[4,4,3,3,3]],[15004,0,"226",[-136,935],[5,5,5]]];
/** Junctions with more than the two usual greens: [their number, which light stands for the first and the second of those] */
export const PLANS = [[218,[6,3]]];
/** Their greens: seconds of a whole round, from, to */
export const GREENS = [[74,0,39],[74,0,12],[74,17,39],[74,44,69]];
/** Which lights have to be red there before people walk over the end of a street: [street, 1 for its beginning, lights] */
export const WALKS = [[14973,0,[4,3]],[14854,1,[3]],[14976,1,[4,6]],[15004,0,[5]],[14858,1,[5]],[14969,0,[6]],[14971,0,[6]],[15044,1,[6]]];
/** All their posts, in place of those in the pieces of the map: x, z in 1/50 m, where it looks in 1/1000, junction, light, 1 without a post of its own, metres of its arm, which arrow it shows, and the light and the arrow at the end of the arm if those are others */
export const POSTS = [[-6943,45212,-1944,218,6,0,4,0],[-6287,44955,-1944,218,6,0,0,0],[-6728,47007,3027,218,5,0,3.25,0],[-5576,46955,1515,218,6,0,3.25,0],[-5330,45409,-110,218,3,0,5,2,4,1],[-6152,45238,-2669,218,6,0,0,0],[-5576,46955,-2966,218,5,1,0,0],[-5548,46790,2194,218,6,0,0,0],[-6924,45669,90,218,3,0,0,2],[-5487,46782,-2146,218,6,0,0,0],[-6776,46310,-294,218,4,0,0,1]];
