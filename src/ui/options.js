// The menu of the game. In the street one button opens it, and Esc, and the cab stands meanwhile. On the first page it is behind «Ρυθμίσεις», with less in it.
// Whatever one sets once and then forgets belongs here and not over the street: there stands only what one needs while driving.
import { driver } from '../game/driver.js';
import { el, keyList } from './bits.js';
import { keybinds } from './keybinds.js';
import { keybindsPanel } from './keybinds-panel.js';
import { plainOne, ticket } from './pay.js';
import { CAN, turn, whole } from './whole.js';

const BEAT = 500; // milliseconds between two looks at what may have changed: the pictures a second, or a switch that has a key as well

/** Something that is on or off. key: does the same, or a function for its current printed name. now(): whether it is on. */
function toggle({ name, key, now, turn }, tell) {
  const shown = () => (typeof key === 'function' ? key() : key);
  const b = el('button', 'switch', `<span>${name}${key ? ` <kbd class="for-keys">${shown()}</kbd>` : ''}</span><i></i>`);
  b.setAttribute('role', 'switch');
  b.tell = () => {
    b.setAttribute('aria-checked', !!now());
    const k = b.querySelector('kbd');
    if (k && typeof key === 'function') k.textContent = shown();
  };
  b.onclick = () => (turn(), tell());
  return b;
}
/** A line that leads to a page of its own: open(from). */
function leads(name, open) {
  const b = el('button', 'switch', `<span>${name}</span><svg viewBox="0 0 10 16" aria-hidden="true"><path d="M1.5 1.5 8 8l-6.5 6.5"/></svg>`);
  b.onclick = () => open(b);
  return b;
}
/** Who is at the wheel. Greek has a word for each of them, and the hands are others (game/driver.js). */
function who(hud) {
  const e = el('div', 'who', '<h3>Οδηγεί</h3><div class="chips" role="group" aria-label="Οδηγεί"><button>Ταξιτζής</button><button>Ταξιτζού</button></div>'), both = e.querySelectorAll('button');
  const tell = () => both.forEach((b, i) => b.setAttribute('aria-pressed', driver.woman === !!i));
  both.forEach((b, i) => (b.onclick = () => {
    if (driver.woman === !!i) return;
    driver.woman = !!i;
    tell();
    hud.onDriver?.(driver.woman);
  }));
  tell();
  return e;
}

export class Options {
  constructor(hud) {
    this.hud = hud;
  }
  /** What the game can switch while one drives, as for toggle() (main.js). */
  switches() {
    return [];
  }
  /** sheets: where it opens (sheet.js), out of the button `from`. street: what there is only at the wheel (game/shop.js), or nothing on the first page: can: what the server says to whoever could have a pass, shop(from): the page about it, news(from): what is new, unread: and they have not read it, top(from): the leaderboard, once the city has said who is on it, home(): back to the first page. */
  show(sheets, from, street) {
    const { hud } = this, e = sheets.show('options', from, `<div class="page"><h2>${street ? 'Μενού' : 'Ρυθμίσεις'}</h2></div>`), page = e.querySelector('.page');
    const full = CAN && { name: 'Πλήρης οθόνη', key: () => keybinds.label('fullscreen'), now: whole, turn: () => (hud.onUse?.('full screen'), void turn()) };
    const tell = () => (graphics.isConnected && hud.graphics.tell(graphics), all.forEach((b) => b.tell()));
    const graphics = hud.graphics.part(!!street, () => sheets.back()), all = [full, ...(street ? this.switches() : [])].filter(Boolean).map((s) => toggle(s, tell));
    const keys = keybindsPanel();
    page.append(graphics, ...all, ...(street?.top ? [leads('Κατάταξη', street.top)] : []), ...(street ? [this.news(street)] : []), who(hud), keys);
    if (street) this.road(e, page, street);
    tell();
    const beat = setInterval(tell, BEAT), stop = new AbortController();
    document.addEventListener('fullscreenchange', tell, { signal: stop.signal });
    sheets.gone = () => (clearInterval(beat), stop.abort(), keys.close());
    return e;
  }
  /** One line for what is new in the game, with a mark as long as they have not read it. */
  news({ news, unread }) {
    return leads(`Τα νέα${unread ? ' <b>Νέο</b>' : ''}`, news);
  }
  road(e, page, { can, shop, home }) {
    e.querySelector('.back').lastChild.textContent = 'Πίσω στο ταξί';
    page.append(keyList());
    if (can) {
      const offer = el('div', 'tickets one', ticket(plainOne(can)));
      offer.firstChild.onclick = () => shop(offer.firstChild);
      page.append(offer);
    }
    const b = el('button', 'home', 'Αρχική σελίδα');
    b.onclick = home;
    page.append(b, el('p', 'small', 'Η βάρδια σας μένει. Αν αργήσετε, ίσως βρείτε ουρά.'));
  }
}
