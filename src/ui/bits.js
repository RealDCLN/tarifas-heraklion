// Small things that the menu and the rest of the page share.
import { keybinds } from './keybinds.js';

export const el = (tag, cls, html = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
export const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
export const bare = (to) => to.replace(/^(στ[ηο]ν?|στους|στις|στα) /, ''); // a place without its article
export const euro = (v) => v.toFixed(2).replace('.', ',') + ' €';
export const CREST = '<svg class="crest" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2.2"/><path d="M2.5 10.5h7.4M14.1 10.5h7.4M12 14.4v7.4"/></svg>'; // our own: a steering wheel
/** The short name of a pass, for the tickets and the pass where the wordmark already stands beside it: «Excellence» for «Ταρίφας Ηράκλειο Excellence». */
export const passName = (name) => String(name ?? '').replace(/^Ταρίφας(?: Ηράκλειο)? /, '');

/** What everybody needs on the first evening. */
export const KEYS = [['W A S D', 'Οδήγηση'], ['Shift', 'Χειρόφρενο'], ['Κλικ', 'Κοιτάτε γύρω'], ['H', 'Κόρνα'], ['Space', 'Μιλάτε'], ['T', 'Βέλος, με μισή κούρσα'], ['R', 'Ξανά η διεύθυνση'], ['M', 'Χάρτης'], ['N', 'Ραδιόφωνο, άλλος σταθμός']];
/** And the others, behind a button. Whatever has its key written on it where it stands is in neither: what one answers a passenger, the receipt, the wireless, and what the menu switches (options.js). */
export const MORE = [['Q E', 'Ματιά στο πλάι'], ['B', 'Ματιά πίσω'], ['Z X', 'Φλας, μαζί αλάρμ'], ['F', 'Τσιγάρο, και το πετάτε'], ['J', 'Φρέντο, μια γουλιά'], ['Y', 'Κατεβάζετε τον πελάτη'], ['5', 'Μούντζα'], ['+ − 0', 'Ένταση του ραδιοφώνου, και κλείνει'], ['G', 'Σβήνει και ανοίγει το GPS']];
/** The same on a controller, by the names of src/ui/pad.js. */
export const BUTTONS = [['rt', 'Γκάζι'], ['lt', 'Φρένο και όπισθεν'], ['ls', 'Τιμόνι, ο αριστερός μοχλός'], ['rs', 'Κοιτάτε γύρω, ο δεξιός μοχλός'], ['rb', 'Χειρόφρενο'], ['x', 'Κόρνα'], ['lb', 'Μιλάτε'], ['up', 'Βέλος, με μισή κούρσα'], ['down', 'Ξανά η διεύθυνση'], ['view', 'Χάρτης'], ['l3', 'Ραδιόφωνο, πατάτε τον αριστερό μοχλό']];
export const MORE_BUTTONS = [['down', 'Κατεβάζετε τον πελάτη, το κρατάτε πατημένο'], ['left right', 'Φλας, αλάρμ αν το κρατήσετε'], ['l3', 'Τσιγάρο, κρατάτε τον αριστερό μοχλό πατημένο'], ['r3', 'Μούντζα, πατάτε τον δεξιό μοχλό'], ['r3', 'Σβήνει και ανοίγει το GPS, τον κρατάτε πατημένο']];
/** A key on the page. pad: the button of a controller that does the same. Its name stands there instead while somebody drives with one: see .cap in style.css. */
export const cap = (pad, key = '') => `<kbd class="cap" style="--cap: var(--pad-${pad})">${key}</kbd>`;
/** Lines that are not for everybody, see style.css. */
const only = (a, b) => (a === 'Space' || a === 'lb' ? 'with-talk' : b.includes('GPS') ? 'with-gps' : '');
const lines = (list, drawn, rest = '') => list.map(([a, b]) => `<span class="${only(a, b)}${rest}">${drawn(a)}${b}</span>`).join('');
const key = (a) => `<kbd>${a}</kbd>`, button = (a) => `<i>${a.split(' ').map((id) => cap(id)).join('')}</i>`;
/** The keys, or the buttons of a controller for whoever drives with one. With thumbs there is nothing of it: what one can do there is on the screen. */
export function keyList() {
  const e = el('section', 'all');
  // The keyboard rows follow the live keybinds; the controller rows never change.
  const draw = () => {
    const K = (id) => keybinds.label(id);
    const keysNow = [
      [`${K('gas')} ${K('left')} ${K('brake')} ${K('right')}`, 'Οδήγηση', ''],
      [K('hand'), 'Χειρόφρενο', ''],
      ['Κλικ', 'Κοιτάτε γύρω', ''],
      [K('horn'), 'Κόρνα', ''],
      [K('talk'), 'Μιλάτε', 'with-talk'],
      [K('arrow'), 'Βέλος, με μισή κούρσα', ''],
      [K('repeat'), 'Ξανά η διεύθυνση', ''],
      [K('map'), 'Χάρτης', ''],
      [K('radio'), 'Ραδιόφωνο, άλλος σταθμός', ''],
    ];
    const moreNow = [
      [`${K('glanceLeft')} ${K('glanceRight')}`, 'Ματιά στο πλάι', ''],
      [K('glanceBack'), 'Ματιά πίσω', ''],
      [`${K('flashLeft')} ${K('flashRight')}`, 'Φλας, μαζί αλάρμ', ''],
      [K('smoke'), 'Τσιγάρο, και το πετάτε', ''],
      [K('freddo'), 'Φρέντο, μια γουλιά', ''],
      [K('kick'), 'Κατεβάζετε τον πελάτη', ''],
      [K('moutza'), 'Μούτζα', ''],
      [`+ − ${K('silence')}`, 'Ένταση του ραδιοφώνου, και κλείνει', ''],
      [K('gps'), 'Σβήνει και ανοίγει το GPS', 'with-gps'],
    ];
    const row = ([a, b, cls], rest = '') => `<span class="${cls}${rest}">${key(a)}${b}</span>`;
    e.innerHTML = `<div class="for-keys">${[...keysNow.map((r) => row(r)), ...moreNow.map((r) => row(r, ' rest'))].join('')}</div><div class="for-pad">${lines(BUTTONS, button)}${lines(MORE_BUTTONS, button, ' rest')}</div>
      <button><span class="for-keys">Όλα τα πλήκτρα</span><span class="for-pad">Όλα τα κουμπιά</span></button>`;
    e.lastElementChild.onclick = () => e.classList.add('whole');
  };
  draw();
  const off = keybinds.onChange(() => {
    if (!e.isConnected) return off();
    const whole = e.classList.contains('whole');
    draw();
    e.classList.toggle('whole', whole);
  });
  return e;
}
/** Nothing to talk to and nothing to buy: the solo edition, or a server that has no keys or no database and says OFF. */
export const talkless = (can) => !can || !(can.think || can.hear || can.speak || can.quick);

export const SIDES = ['μπροστά', 'δεξιά', 'πίσω', 'αριστερά'];
/** Which of SIDES an angle is on, from straight ahead to the right. was: the one said last. It stays until the angle is well past its edge, or the word would flicker there. */
export function sideOf(angle, was) {
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // from -PI to PI
  if (was !== undefined && Math.abs(turn(angle - (was * Math.PI) / 2)) < Math.PI / 4 + 0.1) return was;
  return (Math.round(turn(angle) / (Math.PI / 2)) + 4) % 4;
}

const STEP = 2000; // metres
/** The middle of the part of the city that a cab is in: its heart (CITY.heart), or a square of two kilometres. Never the cab itself: where exactly they are is for the driver to find out. */
export function partOf({ x, z }, { round, ...heart }) {
  if (Math.max(Math.abs(x - heart.x), Math.abs(z - heart.z)) < round) return heart;
  return { x: Math.round(x / STEP) * STEP, z: Math.round(z / STEP) * STEP };
}
