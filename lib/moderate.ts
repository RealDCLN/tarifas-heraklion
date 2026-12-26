// Keeps the drivers' wireless bearable, while an admin has this switched on (moderate in lib/settings.ts). Whatever somebody has said is written down, Jev says whether it could be anything, and if so Claude decides whether it is a strike: first the small one, and then the large one has the last word.
// Swear words are none: it is about attacks on others, hatred, extreme obscenity, and contacts asked for or given out (lib/talk/referee.ts). An everyday insult for another driver passes once, and is one the second time within ten minutes. Every strike takes them off the air at once, the next one in the same week for longer. The city server runs this (server/index.ts), and /admin/wireless shows it.
// Two things more (lib/shield.ts), while `guard` is on: whoever says that they are a child is off the air for a week, kindly, and several who go for one driver get a strike together, also for lines that would pass one by one.
// What an admin says from the base is written down between their lines, because they answer it, and judged by nobody.
// The words are deleted after 48 hours, whether this is on or not, and they are in no copy of the database (deploy/backup.sh). The sound is not kept at all, unless an admin has that switched on as well (lib/tapes.ts): then it goes with them.
import { FIRST } from '../src/cities/signs.js';
import { inArray, sql } from 'drizzle-orm';
import { BASE } from '../src/game/wire.js';
import { rows } from './db';
import { holds } from './find';
import { GOOD, hold, settled } from './settings';
import { APART as QUIET, type Guard, HARD, READ, WITHIN, childish, crowded, hunters } from './shield';
import { behind, retire } from './strikes';
import { KEEP, drop as dropTapes, sheet, tape, wav, young } from './tapes';
import { type Heard, ROLE, type Ruling, second } from './talk/referee';
import type { Services } from './talk/services';
import { ENOUGH, type Outcome, due, tally } from './thanks';
import { why } from './why';

export const CUTS = [{ mins: 5, is: '5 λεπτά' }, { mins: 60, is: '1 ώρα' }, { mins: 24 * 60, is: '1 μέρα' }]; // how long a strike takes them off the air: the first one, the second, and the third and all after it ...
export const SPAN = 7; // ... in so many days
const cut = (n: number) => CUTS[Math.min(n, CUTS.length) - 1];
export { KEEP, sheet, wav };
export const DOUBT = 0.15; // of Jev, from 0 to 1: from here on Claude is asked, first the small one ...
export const SURE = 0.4; // ... and from here on the large one at once: the worst is what has to end first
export const RUDE = 0.2; // of Jev's for an attack: what is no strike may be an insult from here on. One passes ...
const TWICE = 600_000; // ... and another one in so long is a strike. Claude decides on that, and reads all that they have said in that time ...
const BY = 20_000; // ... and what others said so shortly before or after an insult
const TALK = 180_000, LINES = 6; // how far back Claude is told what others said, and how much of it
const YOUNG = 7 * 86400_000; // off the air, for whoever has said that they are a child: the channel is for adults, and nobody is off it for good without an admin's word
const HUNTED = 600_000; // after several have gone for somebody: so long what they shout back is no strike
const LATE = 120_000; // when something was wrong for a while: a warning that comes later than this is about nothing any more
const LEAST = 0.4; // seconds: a slip of the finger
export const NOISE = 2; // seconds: what is longer and has no word in it is written down as well if it is recorded. Somebody may have shouted, or played something

export type Kind = Exclude<Ruling['verdict'], 'none'>;
/** What stands beside a line. young: no strike, but they said that they are a child. */
export type Mark = Kind | 'young';
/** What somebody has just said, as it came from their page: a tenth of a second in each piece, all of them as the others heard it or all of them finer. licence: BASE if it was an admin. agreed: it is recorded, and to these rules they have said yes. */
export type Spoken = { id: string; licence: Heard['licence']; at: number; pieces: Uint8Array[]; agreed?: number };
/** secs: so long they are off the air. next: and so long the next time. twice: for a second insult, and not for what they have just said alone. pack: with others against one driver. */
export type Strike = { secs: number; next: number; kind: Kind; twice?: true; pack?: true };
/** No strike: they have said that they are a child. */
export type Young = { secs: number; young: true };
/** What an admin hears of at once (lib/alarm.ts). contact: a child has been asked for an account or the like, or has given one out. */
export type Alarm = 'young' | 'pack' | 'contact';
/** rude: it may be an insult. hard: it may be a word against somebody. id: null if it was an admin. row: where it is written down. strike: what it was one for, twice if as the second insult. */
type Line = Heard & { id: string | null; at: number; rude: boolean; hard: boolean; row?: string; strike?: Kind; twice?: true };
/** city: whose channel it is. report: they have said this, which may be news of the street. True if that has brought them a star (server/reports.ts). */
type Outside = { city?: string; ears: Pick<Services, 'words' | 'doubt' | 'referee' | 'appeal' | 'insults' | 'young' | 'pack'>; told: (id: string, s: Strike | Young) => void; alarm?: (what: Alarm, at: number) => void; thank?: (id: string) => void; report?: (said: { id: string; licence: number; at: number }, text: string) => boolean; now?: () => number };

type Ruled = Ruling & { role: number | null; twice?: true };

/** Whether Claude has to say the last word. doubt: the highest of Jev's, or null if it did not answer. small: what the small one thinks, who is not asked when Jev is as good as sure. */
export const grave = (doubt: number | null, small: Ruling['verdict'] | null) => (doubt !== null && doubt >= SURE) || (small !== null && small !== 'none');

/** How the reason begins when somebody was cut off with others. */
const PACKED = 'Πολλοί εναντίον ενός.';
/** What stands beside a line that is no strike. While `guard` only watches it says so: nobody was cut off. */
const noted = (guard: Guard, reason: string) => `${guard === 'watch' ? 'Δοκιμή, δεν κόπηκε κανείς. ' : ''}${reason}`;

/** Listens. Several at once, but what one of them says in the order in which they said it, and each line knows what was said before it. */
export class Moderator {
  private lines: Line[] = []; // of the last ten minutes
  private cut = new Map<string, number>(); // when somebody was last cut off. Insults from before that are settled
  private order: Promise<unknown> = Promise.resolve();
  private turns = new Map<string, Promise<void>>(); // the last thing that each of them has said, for as long as it takes. In a quarrel one waited for the lines of all the others
  private children = new Map<string, number>(); // who has said that they are one, and when
  private hunted = new Map<string, number>(); // whom several have gone for, and until when that counts for them
  private asked = 0; // when Claude was last asked whether that is happening
  constructor(private o: Outside) {}
  heard(s: Spoken): Promise<void> {
    const { file, secs } = wav(s.pieces), last = this.turns.get(s.id);
    if (secs < LEAST) return last ?? Promise.resolve();
    const words = this.o.ears.words(file, secs).then((text) => ({ text, trouble: null }), (e) => ({ text: '', trouble: why(e) }));
    const before = (this.order = this.order.then(() => words).then((w) => this.note(s, w.text))) as Promise<{ line: Line; before: Line[] }>;
    const turn = Promise.all([words, before, last]).then(([w, b]) => this.weigh(s, file, secs, w, b)).catch((e) => console.warn('[wireless]', why(e)));
    this.turns.set(s.id, turn);
    return turn.then(() => void (this.turns.get(s.id) === turn && this.turns.delete(s.id)));
  }
  /** Keeps it for those who speak next, and gives what was said just before. */
  private note({ id, licence, at }: Spoken, text: string): { line: Line; before: Line[] } {
    const recent = this.lines.filter((l) => at - l.at < TWICE), line: Line = { id: licence === BASE ? null : id, licence, text, at, rude: false, hard: false };
    if (text) this.lines = [...recent, line];
    return { line, before: recent.filter((l) => at - l.at < TALK).slice(-LINES) };
  }
  /** Whether it is a strike. Without Jev Claude hears all of it. Before anybody is cut off it is written down once more, without a hint of what to expect, and the large one decides on both: nobody gets a strike for a word that was misheard. role: how much it sounds like a real cabbie, if we want to know and Jev has said. twice: it is none by itself, but their second insult. */
  private async rule(said: Line, before: Heard[], cabbies: boolean, again: () => Promise<string>): Promise<Ruled> {
    const { ears } = this.o, none = { verdict: 'none', why: '' } as const;
    const jev = await ears.doubt(said.text, cabbies).catch((e) => console.warn('[wireless] Jev:', why(e).slice(0, 40))); // no more of it: it could have the words in it
    const role = jev?.role ?? null, doubt = jev ? Math.max(...Object.values(jev.doubt)) : null, hunted = (this.hunted.get(said.id!) ?? 0) > said.at;
    said.hard = !!jev && jev.doubt.attack >= HARD;
    if (doubt !== null && doubt < DOUBT) return { ...none, role };
    if (grave(doubt, grave(doubt, null) ? null : (await ears.referee(said, before)).verdict)) {
      const text = await again(), r = text ? await ears.appeal(said, text, before, hunted) : none;
      if (r.verdict !== 'none') return { ...r, role };
    }
    const insult = jev && jev.doubt.attack >= RUDE && !hunted ? await this.insulted(said, again) : null;
    return insult === null ? { ...none, role } : { verdict: 'attack', why: `Δεύτερη προσβολή μέσα σε ${TWICE / 60e3} λεπτά. ${insult}`.trim(), role, twice: true };
  }
  /** Why, if this is their second insult within TWICE, and null if not. Whoever has just been cut off begins anew. */
  private async insulted(said: Line, again: () => Promise<string>): Promise<string | null> {
    const from = Math.max(said.at - TWICE, this.cut.get(said.id!) ?? 0), talk = this.lines.filter((l) => l.at > from && l.at <= said.at), own = talk.filter((l) => l.id === said.id), rude = own.filter((l) => l.rude);
    said.rude = said.at > from;
    if (!said.rude || !rude.length) return null;
    const text = await again();
    if (!text) return (said.rude = false), null;
    const r = await this.o.ears.insults(talk.filter((l) => l.id === said.id || [...rude, said].some((o) => Math.abs(o.at - l.at) < BY)).map((l) => ({ licence: l.licence, text: l.text, mine: l.id === said.id })), text);
    own.forEach((l, i) => (l.rude = r.lines.includes(i + 1))); // what is none in its place is not asked about again
    return second(r.lines, own.length) ? r.why : null;
  }
  private async weigh({ id, licence, at, pieces, agreed }: Spoken, file: Uint8Array<ArrayBuffer>, secs: number, { text, trouble }: { text: string; trouble: string | null }, { line, before }: { line: Line; before: Line[] }) {
    if (!text && !trouble && !(agreed && secs >= NOISE)) return; // only noise
    const city = this.o.city ?? (process.env.CITY_ID || FIRST), then = sql`${new Date(at).toISOString()}::timestamptz`;
    if (licence === BASE) return void (await rows(sql`insert into talks (city, at, secs, text, trouble) values (${city}, ${then}, ${secs}::real, ${text}, ${trouble}) returning id`));
    const now = this.o.now?.() ?? Date.now(), { thanks, guard } = await settled();
    let r: Ruled = { verdict: 'none', why: '', role: null }, written: Promise<string> | undefined, child: string | null = null;
    const again = () => (written ??= this.o.ears.words(file, secs, { terms: [] }));
    if (text && now - at > LATE) trouble = 'Άργησε, και δεν ελέγχθηκε.';
    else if (text) [r, child] = await Promise.all([this.rule(line, before, thanks === 'on', again).catch((e) => ((trouble = why(e)), r)), guard === 'off' ? null : this.child(line, before, again).catch((e) => (console.warn('[wireless] age:', why(e)), null))]);
    const kind = r.verdict === 'none' ? null : r.verdict, had = kind ? await strikes(id) : [], counts = !kind || !((await settled()).quiet[id] > at); // what they said before they were cut off for the last one is still the same outburst
    const role = kind ? null : r.role, told = !kind && !!text && thanks === 'on' && !!this.o.report?.({ id, licence, at }, text); // whoever attacks somebody is not thanked for the traffic report that came with it
    const good = told ? { outcome: 'told' as const, first: false } : role !== null && role >= ENOUGH ? await due(id, at) : null;
    const [kept] = await rows<{ id: string }>(sql`
      insert into talks (city, player_id, licence, at, secs, text, strike, why, counts, trouble, role, thanks) select ${city}, id, ${licence}::int, ${then}, ${secs}::real, ${text}, ${kind ?? (child !== null && guard === 'on' ? 'young' : null)}, ${kind ? r.why : child === null ? '' : noted(guard, child)}, ${kind || child === null ? counts : false}, ${trouble}, ${role}::real, ${good && good.outcome}
      from players where id = ${id} returning id`); // whoever has had everything about them deleted is not there any more
    if (!kept) return;
    if (agreed) await tape(kept.id, at, agreed, pieces).catch((e) => console.warn('[wireless] tape:', why(e)));
    if (good?.outcome === 'sent') this.o.thank?.(id);
    if (role !== null || told) await tally(good && good.outcome, !!good?.first);
    Object.assign(line, { row: kept.id, ...(kind && { strike: kind }), ...(r.twice && { twice: true }) });
    if (kind && counts) await this.off(id, had.length + 1, { kind, ...(r.twice && { twice: true }) });
    if (guard === 'on') await this.keep(line, child !== null);
    if (guard !== 'off' && line.hard) await this.pack(line, guard === 'on').catch((e) => console.warn('[wireless] pack:', why(e)));
  }
  /** Takes them off the air, for their nth strike. */
  private async off(id: string, n: number, how: Omit<Strike, 'secs' | 'next'>) {
    const { mins } = cut(n), from = this.o.now?.() ?? Date.now();
    this.cut.set(id, from);
    await quieten(id, from + mins * 60e3); // the city hears of it at once, and if they speak at this moment it ends there
    this.o.told(id, { secs: mins * 60, next: cut(n + 1).mins * 60, ...how });
  }
  /** Why, if they have just said that they are a child, and null if not. */
  private async child(said: Line, before: Line[], again: () => Promise<string>): Promise<string | null> {
    if (!childish(said.text, said.at, before.map((l) => ({ text: l.text, at: l.at, own: l.id === said.id })))) return null;
    const text = await again(), r = text ? await this.o.ears.young(said, text, before) : null;
    return r?.young ? r.why : null;
  }
  /** Looks after a child: takes them off the air, and has an admin called when somebody wants to reach one outside of the game, before they have said it or after. */
  private async keep(said: Line, child: boolean) {
    const id = said.id!, near = this.lines.filter((l) => said.at - l.at < TWICE && l.at <= said.at);
    if (child) {
      this.children.set(id, said.at);
      const from = this.o.now?.() ?? Date.now();
      await quieten(id, from + YOUNG);
      this.o.told(id, { secs: YOUNG / 1000, young: true });
    }
    const contact = child ? near.some((l) => l.strike === 'contact') : said.strike === 'contact' && near.some((l) => l.id !== id && this.children.has(l.id!));
    if (child || contact) this.o.alarm?.(contact ? 'contact' : 'young', said.at);
  }
  /** Several against one: whoever takes part gets a strike for the last thing that they said to it, also those whose lines passed one by one, and nobody a second one for what was said before they were cut off. acts: or it is only written down. */
  private async pack(said: Line, acts: boolean) {
    const talk = this.lines.filter((l) => l.at <= said.at && said.at - l.at < WITHIN).slice(-READ);
    if (said.at - this.asked < QUIET || !crowded(talk)) return;
    this.asked = said.at;
    const r = await this.o.ears.pack(talk), found = hunters(talk, r);
    if (!found) return;
    const { target, by } = found, reason = `${PACKED} ${r.why}`.trim();
    if (acts && target) {
      this.hunted.set(target.id!, said.at + HUNTED);
      for (const l of talk) if (l.id === target.id && l.twice && l.row) await forgive(l.row); // they had answered twice before anybody saw what was going on
    }
    let some = false;
    for (const l of by) {
      if (!l.row || l.strike || (this.cut.get(l.id!) ?? 0) >= l.at) continue;
      if (!acts) { await rows(sql`update talks set why = ${noted('watch', reason)} where id = ${l.row} and strike is null returning id`); continue; }
      const n = (await strikes(l.id!)).length + 1;
      if ((await settled()).quiet[l.id!] > l.at) continue;
      if (!(await rows(sql`update talks set strike = 'attack', why = ${reason}, counts = true where id = ${l.row} and strike is null returning id`)).length) continue;
      l.strike = 'attack', some = true;
      await this.off(l.id!, n, { kind: 'attack', pack: true });
    }
    if (some) this.o.alarm?.('pack', said.at);
  }
}

/** When the strikes were that still count for somebody, the last one first. Also those that came with a pass. */
export const strikes = async (player: string) => (await rows<{ at: number }>(sql`select (extract(epoch from at) * 1000)::float8 as at from talks where ${behind(player)} and strike is not null and counts and at > now() - make_interval(days => ${SPAN}) order by at desc`)).map((r) => r.at);

/** The last quarrel: at least MANY strikes with not more than NEAR minutes from the first to the last of any MANY of them, whoever got them, in the same city: each has a channel of its own. Null: there was none in the last hours. */
const MANY = 3, NEAR = 10;
export async function quarrel(hours = 6) {
  const every = await rows<{ player: string; at: number; city: string }>(sql`select player_id as player, (extract(epoch from at) * 1000)::float8 as at, city from talks where strike is not null and counts and at > now() - make_interval(hours => ${hours}) order by at`);
  return [...new Set(every.map((t) => t.city))].flatMap((city) => last(every.filter((t) => t.city === city)) ?? []).sort((a, b) => b.to - a.to)[0] ?? null;
}
function last(all: { player: string; at: number; city: string }[]) {
  const close = (i: number) => i >= MANY - 1 && all[i].at - all[i - MANY + 1].at <= NEAR * 60e3, end = all.findLastIndex((_, i) => close(i));
  if (end < 0) return null;
  let from = end;
  while (close(from - 1)) from--;
  const those = all.slice(from - MANY + 1, end + 1);
  return { city: those[0].city, strikes: those.length, drivers: new Set(those.map((t) => t.player)).size, from: those[0].at, to: all[end].at };
}

/** Off the air until then, or longer if they were already, or with 0 back on it. */
export async function quieten(who: string, until: number) {
  await hold('quiet', who, until && Math.max(until, (await settled()).quiet[who] || 0));
}
/** An admin lets them speak again: they start anew. */
export async function pardon(who: string) {
  await rows(sql`update talks set counts = false where ${behind(who)} and strike is not null and counts returning id`);
  await quieten(who, 0);
}
/** Who has these passes now. */
const having = async (passes: string[]) => new Map(passes.length ? (await rows<{ id: string; player: string }>(sql`select id, player_id as player from passes where ${inArray(sql`id`, passes)} and player_id is not null and ${GOOD}`)).map((p) => [p.id, p.player]) : []);
/** When somebody is back on the air at the latest, if it was the nth strike that cut them off. Longer than that is the word of an admin. */
const back = (n: number, at: number) => at + LATE + cut(n).mins * 60e3;
/** An admin takes one strike back, and if they are off the air for that one they may speak again. False: there is none, or it does not count anyway. */
export async function forgive(strike: string) {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(strike)) return false;
  // n: which one it was, the same count as in wireless(). They may have given away the pass that the others came with
  const [r] = await rows<{ player: string; at: number; carried: string[]; n: number }>(sql`
    update talks t set counts = false where id = ${strike} and strike is not null and counts returning player_id as player, (extract(epoch from at) * 1000)::float8 as at, carried,
    (select count(*)::int from talks s where s.strike is not null and s.counts and s.at <= t.at and s.at > now() - make_interval(days => ${SPAN}) and (s.player_id = t.player_id or s.carried && (t.carried || array(select id from passes where player_id = t.player_id and ${GOOD})))) as n`);
  if (!r) return false;
  const { quiet } = await settled();
  for (const who of new Set([r.player, ...(await having(r.carried)).values()])) if (!((await strikes(who))[0] > r.at) && quiet[who] <= back(r.n, r.at)) await quieten(who, 0);
  return true;
}

/** Deletes what is old. The sound first, and whatever becomes of the rest. */
export async function prune() {
  await dropTapes().catch((e) => console.warn('[wireless] tapes:', why(e)));
  const old = sql`at < now() - make_interval(hours => ${KEEP})`;
  await rows(sql`delete from talks where ${old} and strike is null returning id`), await retire(SPAN);
  await rows(sql`update talks set text = '', why = '', trouble = null where ${old} and (text <> '' or why <> '' or trouble is not null) returning id`);
}

/** player, licence: null if it was an admin. taped: one can hear it as well. */
export type Talk = { id: string; city: string; player: string | null; licence: number | null; at: number; secs: number; text: string; strike: Mark | null; why: string; counts: boolean; trouble: string | null; role: number | null; thanks: Outcome | null; amiss: boolean; taped: boolean };
/** guarded: a child, several against one, and what would have been one while that only watches. in_role: also those that brought nothing, because the driver had been thanked shortly before, or often enough. */
export const ONLY = ['strikes', 'guarded', 'unchecked', 'thanked', 'in_role', 'not_in_role', 'marked_wrong'] as const;
const THOSE = { strikes: sql`t.strike is not null`, guarded: sql`(t.strike = 'young' or t.strike is null and t.why <> '' or t.why like ${`${PACKED}%`})`, unchecked: sql`t.trouble is not null`, thanked: sql`t.thanks = 'sent'`, in_role: sql`t.thanks is not null`, not_in_role: sql`t.role is not null and t.thanks is null`, marked_wrong: sql`t.amiss` };
/** What an admin looks for in what was said. at: around that moment. minutes: only the last so many. page: further back, from the last thing said. */
export type Look = { city?: string; player?: string; text?: string; only?: (typeof ONLY)[number]; at?: number; minutes?: number; page?: number };
const PAGE = 100, AROUND = 40; // before that moment, and as many after it
const talk = sql`t.id, t.city, t.player_id as player, t.licence, (extract(epoch from t.at) * 1000)::float8 as at, t.secs, t.strike, t.counts, t.role, t.thanks, t.amiss, exists (select from tapes where talk_id = t.id and ${young(sql`tapes.at`)}) as taped`, fresh = young(sql`t.at`);

const from = ({ city, player, text = '', only, minutes }: Look) => sql`from talks t where ${fresh} and ${holds(sql`t.text`, text)} ${city ? sql`and t.city = ${city}` : sql``} ${player ? sql`and t.player_id = ${player}` : sql``} ${only ? sql`and ${THOSE[only]}` : sql``} ${minutes ? sql`and t.at > now() - make_interval(mins => ${minutes})` : sql``}`;

/** What was said in the last 48 hours. The latest first, or around a moment in the order in which it was said. sooner, later: there is more on that side. of: how much there is, not known around a moment. */
export async function transcript({ at, page = 0, ...look }: Look = {}) {
  const those = from(look), what = sql`${talk}, t.text, t.why, t.trouble`;
  if (at !== undefined) {
    const then = sql`${new Date(at).toISOString()}::timestamptz`;
    const [past, next] = await Promise.all([rows<Talk>(sql`select ${what} ${those} and t.at <= ${then} order by t.at desc, t.id limit ${AROUND + 1}`), rows<Talk>(sql`select ${what} ${those} and t.at > ${then} order by t.at, t.id desc limit ${AROUND + 1}`)]);
    return { talks: [...past.slice(0, AROUND).reverse(), ...next.slice(0, AROUND)], sooner: past.length > AROUND, later: next.length > AROUND, of: null };
  }
  const [list, [{ of }]] = await Promise.all([rows<Talk>(sql`select ${what} ${those} order by t.at desc, t.id limit ${PAGE} offset ${page * PAGE}`), rows<{ of: number }>(sql`select count(*)::int as of ${those}`)]);
  return { talks: list, sooner: of > (page + 1) * PAGE, later: page > 0, of };
}

export const QUARTER = 15 * 60e3;
/** When it was said: how many lines there are in each quarter of an hour that is kept, the last one being the one that has just begun. since: when the first of them began. */
export async function quarters(look: Look = {}) {
  const now = Math.floor(Date.now() / QUARTER), n = (KEEP * 3600e3) / QUARTER, lines = Array<number>(n).fill(0);
  for (const r of await rows<{ q: number; n: number }>(sql`select floor(extract(epoch from t.at) * 1000 / ${QUARTER}::int)::int as q, count(*)::int as n ${from(look)} group by 1`)) if (r.q > now - n && r.q <= now) lines[n - 1 - (now - r.q)] = r.n;
  return { since: (now - n + 1) * QUARTER, lines };
}
/** How much is said in each city: lines that are kept, those of the last hour, and when somebody was last heard. */
export const chatter = () => rows<{ city: string; lines: number; hour: number; last: number }>(sql`select t.city, count(*)::int as lines, (count(*) filter (where t.at > now() - interval '1 hour'))::int as hour, (extract(epoch from max(t.at + make_interval(secs => t.secs))) * 1000)::float8 as last from talks t where ${fresh} group by t.city`);

/** One of the drivers with strikes. at: of those that count, the first one first. since: what they have said after the first one that was no strike, as far as it is still kept. */
export type Struck = { player: string; licence: number; at: number[]; kinds: Kind[]; since: number };
/** For /admin/wireless. strikes: all of the last week, also those that do not count, without the words once those are gone; nth: which one of theirs it is, 0 if it does not count, and for how long that one took them off the air. And in off who may not speak now, and whether it was for a strike (ai), because they said that they are a child (young) or by an admin. */
export async function wireless() {
  const [bad, after, { quiet, radio, moderate, tape: taping, thanks, guard }] = await Promise.all([
    rows<Talk & { player: string; licence: number; carried: string[] }>(sql`select ${talk}, t.carried, case when ${fresh} then t.text else '' end as text, case when ${fresh} then t.why else '' end as why, null as trouble from talks t where t.strike is not null and t.at > now() - make_interval(days => ${SPAN}) order by t.at desc limit 200`),
    rows<{ player: string; n: number }>(sql`
      select t.player_id as player, count(*)::int as n from talks t join (select player_id, min(at) as first from talks where strike is not null and counts and at > now() - make_interval(days => ${SPAN}) group by player_id) f
      on f.player_id = t.player_id and t.at > f.first where t.strike is null and ${fresh} group by t.player_id`),
    settled(),
  ]), now = Date.now(), drivers = new Map<string, Struck>(), nth = new Map<string, number>();
  const count = bad.filter((t) => t.counts).reverse(), has = await having([...new Set(count.flatMap((t) => t.carried))]), theirs = (who: string) => (t: (typeof bad)[number]) => t.player === who || t.carried.some((p) => has.get(p) === who);
  for (const [i, t] of count.entries()) {
    const d = drivers.get(t.player) || { player: t.player, licence: t.licence, at: [], kinds: [], since: after.find((a) => a.player === t.player)?.n || 0 };
    d.at.push(t.at), d.kinds.push(t.strike as Kind), (d.licence = t.licence), drivers.set(t.player, d);
    nth.set(t.id, 1 + count.slice(0, i).filter((s) => theirs(t.player)(s) || s.carried.some((p) => t.carried.includes(p))).length); // those that came with a pass made it longer
  }
  const off = Object.entries(quiet).filter(([, until]) => until > now).map(([who, until]) => {
    const own = count.filter(theirs(who)), last = own.at(-1);
    return { player: who, until, young: bad.some((t) => t.player === who && t.strike === 'young' && Math.abs(until - t.at - YOUNG) < 2 * LATE), licence: bad.find((t) => t.player === who)?.licence ?? null, strikes: own.length, ai: !!last && until <= back(nth.get(last.id)!, last.at) };
  });
  return { on: !!radio && moderate, radio: !!radio, moderate, tape: taping, thanks, guard, strikes: bad.map(({ carried, ...t }) => { const n = nth.get(t.id) || 0; return { ...t, nth: n, off: n ? cut(n).is : '' }; }), drivers: [...drivers.values()], off };
}
