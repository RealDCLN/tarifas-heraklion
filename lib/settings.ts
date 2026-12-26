// What an admin can change while the city runs. Written by /admin, read by the city server, which hears of every change at once.
import { inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { settings } from '../db/schema';
import { FIRST } from '../src/cities/signs.js';
import { EVERY } from '../src/game/onair.js';
import { type Db, db, rows } from './db';
import { handy } from './handy';
import { GUARDS } from './shield';

export const FREE = 20; // who can play for nothing at the same time, until an admin says otherwise
export const MOST = 80; // and the most that an admin can say
export const LAST = 100; // the highest number there is in a city, so that is also how many it holds: the owner's word of 25 Dec 2026. The roofs have signs up to 119 (src/actors/vehicles.js)
export const STANDS = ['on', 'ending', 'off'] as const; // of three friends for a pass
export const DAILY = 200; // the most passes in a day that friends can bring
export const MODES = ['open', 'paid', 'closed'] as const;
export type Mode = (typeof MODES)[number];
export const Settings = z.object({
  licences: z.number().int().min(1).max(MOST).catch(FREE),
  full: z.number().int().min(1).max(LAST).catch(LAST), // how many the machine carries in this city with its streets full: with more than that at the wheel there are fewer licences for nothing, one for each who drives with a pass (server/city.ts)
  least: z.number().int().min(1).max(MOST).catch(FREE), // but never fewer than these, or somebody new would not get in any more
  fine: z.boolean().catch(true), // whether the finer pass is for sale (src/game/fine.js). Whoever has one keeps it
  radio: z.number().catch(0), // when it was switched on, or 0: everybody is asked again after each time
  speak: z.enum(MODES).catch('open'), // who may speak on it in this city: everybody who drives, only who drives with a pass that was paid for, or nobody but an admin. Everybody hears it all the same (server/city.ts)
  moderate: z.boolean().catch(false), // whether what is said on it is written down and checked (lib/moderate.ts)
  tape: z.boolean().catch(false), // whether the sound of it is kept for 48 hours as well (lib/tapes.ts), which needs the check
  thanks: z.enum(['off', 'on']).catch('on'), // whether drivers who talk like cabbies on it are thanked (lib/thanks.ts), which needs the check
  guard: z.enum(GUARDS).catch('watch'), // whether it also looks after children and after one whom several go for (lib/shield.ts), which needs the check
  friends: z.enum(STANDS).catch('on'), // three friends, a pass (lib/friends.ts). ending: nobody new gets a link, and those that are out there still count. off: nobody hears of it any more; passes that were earned stay good in all three
  rewards: z.number().int().min(0).max(DAILY).catch(10), // and how many of these passes there are in a day, for all together. Whoever comes later gets theirs the next day
  open: z.array(z.string()).catch([]), // the cities that everybody may see, besides the first (lib/cities.ts)
  members: z.boolean().catch(false), // only whoever has a pass drives in this one, for the first hours of a new city: there are no free licences (server/city.ts). The others see it, and are offered a pass at its door
  breaks: z.number().int().min(EVERY[0]).max(EVERY[1]).catch(15), // minutes of music between two breaks on the cars' radios (server/adverts.ts)
  quiet: z.record(z.string(), z.number()).catch({}), // players that an admin, or a strike, has taken off the air, and until when. In the database there are passes among them, by their ids: see through()
  banned: z.record(z.string(), z.number()).catch({}), // and those that an admin keeps out of the city
});
export type Settings = z.infer<typeof Settings>;
/** What each city has for itself. All the rest is the same everywhere: whoever is kept out of one is kept out of all of them. */
const OWN: readonly string[] = ['licences', 'full', 'least', 'members', 'speak'];
/** Under which name it is written down. That of the first city is as it was before there were others. */
const named = (key: string, city: string) => (city === FIRST || !OWN.includes(key) ? key : `${key}@${city}`);
export const DEFAULTS: Settings = Settings.parse({});

export async function settled(city: string = FIRST): Promise<Settings> {
  const l = await rows<{ key: string; value: unknown }>(sql`select key, value from settings`), all = Object.fromEntries(l.map((r) => [r.key, r.value]));
  const s = Settings.parse({ ...all, ...Object.fromEntries(OWN.map((key) => [key, all[named(key, city)]])) });
  return { ...s, quiet: await through(s.quiet) };
}
const PLAYER = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;
/** Which passes are good, and whose they are. */
export const GOOD = sql`refunded_at is null and until > now()`;
/** A pass that somebody took to another browser while they were off the air is in the list too (follow() in lib/strikes.ts), and means whoever has it now, and nobody who had it before. */
async function through(list: Settings['quiet']) {
  const [people, those] = [true, false].map((is) => Object.entries(list).filter(([k]) => PLAYER.test(k) === is)), out = Object.fromEntries(people);
  if (those.length) for (const p of await rows<{ id: string; player: string }>(sql`select id, player_id as player from passes where ${inArray(sql`id`, those.map(([k]) => k))} and player_id is not null and ${GOOD}`)) out[p.player] = Math.max(out[p.player] || 0, list[p.id]);
  return out;
}
/** The same for the pages that everybody opens. */
export const current = handy('settings', settled, DEFAULTS);
export async function settle(change: Partial<Settings>, city: string = FIRST) {
  const d = await db();
  for (const [what, value] of Object.entries(change)) {
    const key = named(what, city);
    await d.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: sql`now()` } });
  }
  await rows(sql`select pg_notify('city', '')`);
}
/** Puts a player on one of the two lists until then, or with 0 takes them off it. Whose time is over goes with them, and so do the passes that this player has: what is said now replaces what came with those. on: in a transaction. */
export async function hold(list: 'quiet' | 'banned', who: string, until: number, on?: Pick<Db, 'execute'>) {
  const now = Date.now(), one = JSON.stringify(until > now ? { [who]: until } : {});
  // in one step: two at the same moment, an admin and the AI for example, would each write down a list without the other's
  await rows(sql`
    insert into settings as s (key, value) values (${list}, ${one}::jsonb)
    on conflict (key) do update set value = coalesce((select jsonb_object_agg(k, t) from jsonb_each(s.value) as l (k, t) where k <> ${who} and t > to_jsonb(${now}::float8) and not exists (select from passes where id = k and player_id::text = ${who})), '{}'::jsonb) || excluded.value, updated_at = now()
    returning key`, on);
  await rows(sql`select pg_notify('city', '')`, on);
}
