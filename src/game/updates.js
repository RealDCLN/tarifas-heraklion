// What is new in the game (lib/updates.ts), said once to whoever is in the city, in one line and at once, whatever they are doing: it may be that we close in five minutes.
// The city server tells every page the moment it goes out, and again whoever comes in later (licence.js). In the queue it stands on the black screen (ui/door.js).
// What is for one city only (city) comes just to those whom it concerns, and is said by itself: behind something newer for everybody nobody would hear of it.
export const SHOWN = 20; // seconds that it stays over the street
const STORE = 'tarifas-updates', KEPT = 20;
/** Where one reads all about it. /nea shows what is for one city only to those who have driven there, or who ask for it. */
export const pageOf = ({ id, city, page }) => page || `/nea${city ? `?city=${city}` : ''}#${id}`;

export class Updates {
  /** show(what): the line over the street, or null. known: they have driven before. age(): for how many milliseconds the page has been open. */
  constructor(record, show, known, age = () => Date.now() - performance.timeOrigin) {
    Object.assign(this, { record, show, age, list: [], on: null, own: null, left: 0 });
    try {
      this.seen = JSON.parse(localStorage.getItem(STORE)).map(String);
    } catch {
      this.seen = known ? [] : null; // to somebody new nothing is new
    }
  }
  /** list: the last one first. ago: milliseconds since it went out. reload: a page that was open before that does not have it yet, which is `late`. */
  hear(list) {
    const age = this.age();
    this.list = list.map((u) => ({ ...u, late: u.reload && u.ago < age }));
    if (!this.seen) this.keep(this.list.filter((u) => u.ago > age));
    if (this.on && !this.on.page && !list.some((u) => u.id === this.on.id)) this.hide(); // it was taken back
  }
  /** Something that is for this driver alone, in the same place and before all others: { id, title, page }. page: where they read about it. */
  tell(what) {
    this.own = what;
  }
  /** What they have not been told yet: of several the last one is named, and the page about them has the others. Those for one city are several of their own. */
  get next() {
    return this.list.find((u) => !this.seen.includes(u.id));
  }
  /** Every frame in which the street is there to be seen. A newer one takes the place of the one before, an older one waits until that has gone. */
  update(dt, { map }) {
    if (map.open) return; // it lies over it
    if (this.own) return void (this.say(this.own), (this.own = null));
    const { next, on, list } = this;
    if (!next || (on && list.indexOf(next) > list.findIndex((u) => u.id === on.id))) return void (on && (this.left -= dt) <= 0 && this.hide());
    const all = list.filter((u) => u.city === next.city);
    this.keep(all);
    this.say({ ...next, late: all.some((u) => u.late) });
  }
  say(what) {
    this.on = what;
    this.left = SHOWN;
    this.show(what);
    this.record.note('update', { id: what.id, ...(what.late && { late: true }) });
  }
  /** They have pressed it. */
  open() {
    if (!this.on) return;
    this.record.note('update', { id: this.on.id, ...(this.on.late && { late: true }), opened: true });
    this.hide();
  }
  hide() {
    this.on = null;
    this.show(null);
  }
  /** Nobody hears of these again. */
  keep(list) {
    this.seen = [...new Set([...list.map((u) => u.id), ...(this.seen || [])])].slice(0, KEPT);
    try {
      localStorage.setItem(STORE, JSON.stringify(this.seen));
    } catch {}
  }
}
