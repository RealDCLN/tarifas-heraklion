// What the workers lay over the map of Heraklion. See ../athens/ground.js.
// greens: tools/greens.mjs. arrows, over, ways, ends, guides, cinemas: tools/avenues.mjs. poles: tools/poles.mjs, read by the workers from the city's poles.bin.
import { ARROWS, CINEMAS, ENDS, GUIDES, OVER, WAYS } from './avenues-map.js';
import { FUEL } from './fuel-map.js';
import { GREENS } from './greens-map.js';
import { STANDS } from './stands-map.js';

export default {
  stands: STANDS, fuel: FUEL,
  gone: {}, known: {}, rim: {}, seen: {},
  levels: '',
  quarters: false, says: { 'Αθήνα · Μύκονος': 'Ηράκλειο · Μάλια', 'Acropolis view, almost': 'θέα στον Ψηλορείτη', 'Πειραιάς · Λονδίνο': 'Ηράκλειο · Ρέθυμνο' },
  rails: {}, greens: GREENS, yards: { GROVES: [], LINES: [], SCHOOLS: [], TAUGHT: {} }, arrows: ARROWS, over: OVER, ways: WAYS, ends: ENDS, guides: GUIDES, cinemas: CINEMAS,
  works: { BOARDS: [], LINES: [], NAMES: [], RINGS: [], SPRAYS: [], THINGS: [], WORDS: [] },
  sites: [],
};
