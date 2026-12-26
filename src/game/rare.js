// Who the rare passengers are is in guests.js. Here: which ride is one of theirs, and how it goes.
import { CITY } from '#here';
import { LOOKS } from '../cab/guests.js';
import { means } from './answers.js';
import { AWAY, GUESTS, NAMES, opening, where } from './guests.js';
import { plain } from './out.js';
import { raised } from './decks.js';
import { open } from './workshop.js';

const OFTEN = 1 / 5; // of all who wait at the kerb, until this player has met them all (the owner's choice)
const MET = 'tarifas-guests'; // kept in the browser, for all cities together: each comes once
const REACH = [3300, 5500], MORE = 150; // metres to where they go, as the crow flies, for a beginner and for the others; and what the cab may still come closer while they wait
const FIRST = 13, LEAST = 15, MOST = 50, SEIZED = 8; // seconds until the first thing they say on the way, and between two: spread over the way that is left. What waits for its moment may follow sooner
const NEAR = 200, PACE = 7; // metres before the end where they fall silent, and metres a second that a cab makes with lights and all
const BEND = 0.9, AFTER = 5, SETTLES = 3; // radians: what counts as a turn, for so many seconds after it, and how fast the heading before it is forgotten
const AGAIN = 45; // seconds until the same is said to another crash
const PURSE = 9; // seconds to choose how one is paid. Whoever says nothing gets money

export class Rare {
  constructor(fares) {
    this.f = fares;
    this.met = JSON.parse(localStorage.getItem(MET) || '[]');
  }
  /** Who of them stands there now, instead of anybody else: the start of a hailer, or nothing. at: where that is. */
  next(at, luck = Math.random()) {
    const { f } = this;
    if (luck > OFTEN || !f.done || f.stranger) return;
    const can = NAMES.filter((id) => !AWAY.includes(id) && !this.met.includes(id) && !f.hail.some((p) => p.guest === id) && f.g.sound.recorded(GUESTS[id].mum, id) && this.places(id, at).length), guest = can[Math.floor((luck / OFTEN) * can.length)];
    if (!guest) return;
    const { woman, old } = GUESTS[guest].person;
    return { guest, voice: guest, woman, old, tourist: false, look: { ...LOOKS[guest].look, guest } };
  }
  /** Where this one may want to go from there: rows of places.json, in no order. all: if none is within reach, the nearest that is a ride at all. */
  places(id, { x, z }, all) {
    const { g: { nav }, rank, least } = this.f, far = (q) => Math.hypot(q[2] / 10 - x, q[3] / 10 - z);
    const goes = nav.places.famous.filter((q) => GUESTS[id].goes[CITY.id]?.includes(q[0]) && far(q) > least + (all ? 0 : MORE) && !raised(nav.edges[q[4]], q[2] / 10, q[3] / 10));
    const near = goes.filter((q) => far(q) < REACH[+(rank > 0)]).sort(() => Math.random() - 0.5);
    return near.length || !all ? near : goes.sort((a, b) => far(a) - far(b)).slice(0, 1);
  }
  /** How they ask for it: see `known` in fares.js. */
  asks(id, to) {
    return { forms: [opening(id, to)], again: [where(id, to), ''] };
  }
  /** One of them has got in. was: the same ride, before the page was closed. */
  board(R, was) {
    const { f } = this, id = R.p.guest;
    R.rare = was?.rare ?? { said: [], at: FIRST, h: f.g.car.h };
    if (was) return;
    this.met = [...this.met, id];
    try {
      localStorage.setItem(MET, JSON.stringify(this.met));
    } catch {}
    f.g.record.note('guest', { who: id });
    const { crash, road } = GUESTS[id];
    f.g.sound.preload([crash, road[0]], id);
  }
  /** A new game. */
  forget() {
    this.met = [];
    localStorage.removeItem(MET);
  }
  /** Who they are, for those who talk to them. */
  person(R) {
    return GUESTS[R.p.guest].person;
  }
  say(R, line, aside) {
    return this.f.say(line, '', undefined, aside);
  }

  // ---- on the way
  update(R, d, dt) {
    const { f } = this, { car, sound } = f.g, S = R.rare, G = GUESTS[R.p.guest], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const bend = wrap(car.h - S.h);
    if (Math.abs(bend) > BEND) S.bend = R.t;
    S.h += bend * Math.min(1, dt / SETTLES);
    if (f.talk.busy) S.at = Math.max(S.at, R.t + 8); // the two of them have something to talk about
    if (d < NEAR || !open(f, R)) return;
    const left = G.road.filter((l) => !S.said.includes(l.ask ?? l.says ?? l) && (!l.in || l.in === CITY.id)), c = { ...f.scene(), turned: R.t - S.bend < AFTER };
    const l = (S.said.length && R.t > S.last + SEIZED && left.find((q) => q.when?.(c))) || (R.t >= S.at && left.find((q) => !q.when));
    if (!l) return;
    const text = l.ask ?? l.says ?? l;
    S.said.push(text);
    S.last = R.t;
    S.at = R.t + Math.min(MOST, Math.max(LEAST, (R.left - NEAR) / PACE / left.length));
    this.say(R, text);
    if (l.ask) this.question(R, l);
    else if (S.said.length === 1 && f.talk.price && !f.g.first.on && f.talk.offers(15, true)) f.g.record.note('pass', { at: 'question' }); // it is now that one would want to answer
    const next = left.find((q) => q !== l && !q.when);
    if (next) sound.preload(next.ask ? [next.ask, ...next.answers.map((a) => a[1])] : [next.says ?? next], R.p.voice);
  }
  /** what: ask, answers, yes or first and second, as in guests.js. then(i): what comes of it. */
  question(R, { answers, yes, first, second }, then, more) {
    const hears = (text, says) => {
      if (yes) return means(yes)(text, says);
      const t = [plain(text), ...(text.match(/\d+/g) || [])].join(' ');
      return says.some((s) => plain(s) === t) ? plain(says[0]) === t : first.test(t) ? true : second.test(t) ? false : undefined;
    };
    R.ask = Object.assign(answers.map(([mine, reply], i) => [[mine, ''], then ? [] : [[reply, '']], 0, () => then?.(i)]), { to: R.p.guest, hears, late: then ? 0 : 30, ...more });
  }
  /** What they say to a crash, or nothing if they have just said it. */
  crash(R) {
    if (R.rare.hit + AGAIN > R.t) return null;
    R.rare.hit = R.t;
    return [GUESTS[R.p.guest].crash, ''];
  }
  /** Directions, as this one gives them. What is their own comes with the first of them only, and he who whispers whispers all of them. */
  way(R, lines) {
    const { way: [before, after], whispers } = GUESTS[R.p.guest], once = !R.rare.way, own = (l) => (once && l ? [[l, '']] : []);
    R.rare.way = true;
    return [...own(before), ...lines.map(([el, ...more], i) => [whispers && !i ? `[whispers] ${el}` : el, ...more]), ...own(after)];
  }
  /** The arrow has been asked for, which needs no words. They have some. */
  arrow(R) {
    const [before, after] = GUESTS[R.p.guest].way;
    if (R.rare.way || !open(this.f, R)) return;
    R.rare.way = true;
    this.say(R, before || after);
  }
  here(R) {
    return [GUESTS[R.p.guest].here, ''];
  }
  /** For whatever else has to be said. */
  mum(R) {
    return [GUESTS[R.p.guest].mum, ''];
  }

  // ---- at the end
  /** The cab has arrived: is there still something to settle? They ask once, and wait for the answer. */
  settles(R) {
    const { f } = this, { pays } = GUESTS[R.p.guest], S = R.rare;
    if (!pays || S.pays !== undefined || R.out) return false;
    if (!S.asked) {
      S.asked = true;
      f.hold(false, true);
      f.queue.length = 0;
      this.say(R, pays.ask);
      this.question(R, pays, (i) => (S.pays = i), { silent: 0, secs: PURSE });
    } else if (!R.ask && !f.asking) S.pays = 0; // they drove on, or the page was closed
    return S.pays === undefined;
  }
  /** What the receipt says of it. free: nothing was paid, in money. */
  ends(R) {
    const { pays, bye, stars, tip } = GUESTS[R.p.guest], i = R.rare.pays ?? 0;
    return { bye: [pays ? pays.answers[i][1] : bye, ''], stars, tip: tip ?? 0, free: !!pays && i === 1, line: `${R.p.guest}${i}` };
  }
}
