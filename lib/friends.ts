// Three friends, a pass: whoever brings three new players who drive for more than ten minutes and finish a ride gets one for three days (the owner's word of 26 Dec 2026). The page is /filoi, a link is /f/<code>.
// Each player gets it once. A friend is in front of the queue on their first visit. What the sender sees of them is how long they have driven, without a name and without a day.
// A private window is a new player to us, so who counts goes by the network as well: nobody from that of the sender, and from any other two friends. Who else has played there does not matter, because phones share their address with strangers: on 26 Dec 2026, after one day of keeping them, one address in eight already had more than one player. Where a crowd is (CROWD in lib/bans.ts) the sender is told by the kind of browser too, and each sender has two of their own. /filoi and /oroi say so.
import { randomBytes, randomUUID } from 'node:crypto';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { invited, invites, passes } from '../db/schema';
import { CROWD, banned, came, played, seen } from './bans';
import { link, make, read, shown } from './codes';
import { db, rows } from './db';
import { count, sign, today } from './guard';
import { alone } from './hours';
import { current, settled } from './settings';
import { SITE } from './site';

export const NEED = 3; // friends
export const LONG = 600; // seconds that each has to drive for longer than
export const HOURS = 72; // that the pass is good for
export const ROOM = 2; // friends who count from one network
const SIGNS = 5; // of a code. Those of a pass have eight, so one field takes both
export const friendly = (text: string) => read(text, SIGNS);
export const linkOf = (code: string) => `${SITE}/f/${code}`;

/** What kind of browser this is, as a word that nobody can read back. */
export const device = (h: Headers) => (h.get('user-agent') ? sign('device' + h.get('user-agent')).slice(0, 10) : null);
const from = (h: Headers) => h.get('x-forwarded-for') || undefined;

type Mine = typeof invites.$inferSelect;
/** The link of this player, made now if they have none. Null: there are no new ones for now. h: when they ask for it themselves, and not when we make one for a receipt that they have sent. */
export async function invite(player: string, h?: Headers): Promise<Mine | null> {
  const d = await db(), had = async () => (await d.select().from(invites).where(eq(invites.playerId, player)))[0], mark = h ? device(h) : null;
  let mine = await had();
  if (!mine) {
    if ((await current()).friends !== 'on') return null;
    for (let i = 0; i < 5 && !mine; i++) mine = (await d.insert(invites).values({ code: make(SIGNS), playerId: player, key: randomBytes(15).toString('base64url'), device: mark }).onConflictDoNothing().returning())[0] ?? (await had()); // somebody may have that code, or they asked twice in the same moment
    if (!mine) throw new Error('no code');
    await count({ 'friends:link': 1 });
  } else if (mark && !mine.device) await d.update(invites).set({ device: mark }).where(eq(invites.code, mine.code));
  if (h) await seen(player, from(h)); // also of whoever has never driven: a friend who plays from there does not count
  return mine;
}

/** The code of whoever has sent this receipt (lib/share.ts): a friend who comes by it counts as well. Null: none for now. */
export async function behind(receipt: string): Promise<string | null> {
  if ((await current()).friends === 'off') return null;
  const [r] = await rows<{ player: string }>(sql`select r.player_id as player from shares s join rides r on r.id = s.ride_id where s.code = ${receipt}`);
  return r ? (await invite(r.player))?.code || null : null;
}

/** Somebody has come to the game by it. */
export async function opened(code: string) {
  const [is] = await rows(sql`update invites set opened = opened + 1 where code = ${code} returning code`);
  if (is) await count({ 'friends:open': 1 });
}

export type Bound = 'ok' | 'own' | 'old' | 'unknown';
/** From now on this player is a friend of whoever has that code. The first one stays. own: it is theirs. old: they have finished a ride already, and are not new. */
export async function bind(player: string, code: string, how: 'link' | 'typed', h: Headers): Promise<Bound> {
  const d = await db();
  if ((await current()).friends === 'off') return 'unknown';
  const [who] = await d.select({ player: invites.playerId }).from(invites).where(eq(invites.code, code));
  if (!who) return 'unknown';
  if (who.player === player) return 'own';
  const [had] = await d.select({ code: invited.code }).from(invited).where(eq(invited.playerId, player));
  if (had) return 'ok';
  if (await played(player)) return 'old';
  await d.insert(invited).values({ playerId: player, code, how, device: device(h) }).onConflictDoNothing();
  return 'ok';
}

/** Whether this address is one that strangers share. */
const shared = (ip: ReturnType<typeof sql>, but: string) => sql`(select count(*) from addresses c where c.ip = ${ip} and c.player_id <> ${but}::uuid and exists (select 1 from rides r where r.player_id = c.player_id and r.outcome = 'paid')) >= ${CROWD}::int`;
/** Whether they go in front of those who wait: a friend of whoever has that code, who has never driven. Not from the network of the sender, and only two from any other, or else a private window would do it every time. In a crowd it is so for each kind of browser. */
async function ahead(player: string | null, code: string, h: Headers): Promise<boolean> {
  const ip = came(from(h)), who = player || randomUUID(), mark = device(h);
  if ((await current()).friends === 'off') return false;
  const [r] = await rows<{ ok: boolean }>(sql`
    with here as (select a.player_id, ${shared(sql`${ip}::text`, who)} as shared from addresses a where a.ip = ${ip} and a.player_id <> ${who}::uuid)
    select not exists (select 1 from sessions where player_id = ${who}::uuid)
      and not exists (select 1 from here join invites v using (player_id) where v.code = ${code} and (not shared or v.device = ${mark}))
      and (select count(*) from here join invited o using (player_id) where not shared or o.device = ${mark}) < ${ROOM}::int as ok`);
  return r.ok;
}
const sentBy = async (player: string) => (await rows<{ code: string }>(sql`select code from invited where player_id = ${player}::uuid`))[0]?.code;
/** The same for somebody who is about to join, once they are bound to a sender. */
export async function first(player: string, h: Headers) {
  const code = await sentBy(player);
  return !!code && ahead(player, code, h);
}

/** What the first page says to whoever has come by a link, or has typed a code: own, it is their own; new, somebody has sent them. first: and they do not wait. Null: nothing. */
export async function greeting(player: string | null, code: string | null, h: Headers): Promise<{ is: 'own' | 'new'; first?: true } | null> {
  if ((await current()).friends === 'off') return null;
  const [r] = await rows<{ mine: string | null; sender: string | null }>(sql`select (select code from invited where player_id = ${player}::uuid) as mine, (select player_id from invites where code = ${code}) as sender`);
  if (!r.mine && r.sender && r.sender === player) return { is: 'own' };
  if ((!r.mine && !r.sender) || (player && (await played(player)))) return null;
  return { is: 'new', ...((await ahead(player, r.mine || code!, h)) && { first: true as const }) };
}

/** A friend starts a shift. */
export async function began(player: string) {
  const [is] = await rows(sql`select 1 from invited where player_id = ${player}::uuid and (select count(*) from sessions where player_id = ${player}::uuid) = 1`);
  if (is) await count({ 'friends:began': 1 });
}

/** Something has been written down of this player's shift or ride: whether they count from now on for whoever has sent them, or never will. */
export async function check(player: string) {
  if ((await current()).friends === 'off') return;
  const [is] = await rows<{ code: string; home: boolean; network: boolean }>(sql`
    with me as (
      select i.code, i.device, v.player_id as sender, v.device as theirs from invited i join invites v on v.code = i.code
      where i.player_id = ${player}::uuid and i.counted_at is null and i.refused is null
        and (select sum(seconds) from sessions where player_id = i.player_id) > ${LONG}::int and exists (select 1 from rides where player_id = i.player_id and outcome = 'paid')
    ), places as (
      select a.ip, ${shared(sql`a.ip`, player)} as shared from addresses a, me where a.player_id = ${player}::uuid
    ), met as (
      select b.player_id, p.ip, p.shared from places p join addresses b on b.ip = p.ip and b.player_id <> ${player}::uuid
    )
    select me.code,
      exists (select 1 from met where met.player_id = me.sender and (not shared or me.theirs = me.device)) as home,
      exists (select 1 from met join invited o on o.player_id = met.player_id where o.counted_at is not null and (not shared or o.code = me.code) group by met.ip having count(*) >= ${ROOM}::int) as network
    from me`);
  if (!is || (await banned(player))) return;
  const refused = is.home ? 'home' : is.network ? 'network' : null;
  const done = await rows(sql`update invited set ${refused ? sql`refused = ${refused}` : sql`counted_at = now()`} where player_id = ${player}::uuid and counted_at is null and refused is null returning code`);
  if (!done.length) return; // two pages of theirs told us in the same moment
  await count({ [refused ? `friends:no:${refused}` : 'friends:counted']: 1 });
  if (!refused) await reward(is.code);
}

/** The pass for this link, if it has earned one and the day has one left. False: it has to wait until tomorrow. */
export async function reward(code: string): Promise<boolean> {
  const { friends, rewards, banned: out } = await settled();
  if (friends === 'off') return false;
  const is = await alone(async (t, now) => {
    const [r] = await rows<{ player: string; counted: number; day: number }>(sql`
      select v.player_id as player, (select count(*) from invited where code = v.code and counted_at is not null)::int as counted,
        (select count(*) from passes where kind = 'referral' and (created_at at time zone 'Europe/Athens')::date = ${today})::int as day
      from invites v where v.code = ${code} and v.pass_id is null`, t);
    if (!r || r.counted < NEED || (out[r.player] || 0) > now) return 'none';
    if (r.day >= rewards) return 'late';
    const id = `c_${randomBytes(12).toString('hex')}`;
    await t.insert(passes).values({ id, code: make(), kind: 'referral', name: code, hours: HOURS, cents: 0 });
    await t.update(invites).set({ passId: id }).where(eq(invites.code, code));
    return 'made';
  });
  if (is === 'made') await count({ 'friends:pass': 1 });
  return is !== 'late';
}
const EVERY = 300e3;
let looked = 0;
/** Those who came after the last pass of a day, the first of them first. */
export async function due(now = Date.now()) {
  if (now - looked < EVERY) return;
  looked = now;
  const wait = await rows<{ code: string }>(sql`select code from invited join invites using (code) where counted_at is not null and pass_id is null group by code having count(*) >= ${NEED}::int order by max(counted_at)`);
  for (const { code } of wait) if (!(await reward(code))) return;
}

/** Whether they have earned it and have not heard of that in their cab: true once. */
export const news = async (player: string) => (await rows(sql`update invites set told_at = now() where player_id = ${player}::uuid and pass_id is not null and told_at is null returning code`)).length > 0;
/** Whether one that they have earned still waits for them to start it. */
export const waiting = async (player: string) => (await rows(sql`select 1 from invites v join passes p on p.id = v.pass_id where v.player_id = ${player}::uuid and p.until is null and p.refunded_at is null`)).length > 0;

/** How long somebody has driven, as others may know it: minutes in the first hour, and then half hours, so that nobody can follow when a friend plays. */
export const about = (seconds: number) => { const m = Math.floor(seconds / 60); return m < 60 ? m : Math.floor(m / 30) * 30; };
export type Why = 'home' | 'network';
/** minutes: see about(). counts: null as long as it is open. why: they do not count: they play from the network of the sender, or two have counted from theirs already. */
export type Friend = { minutes: number; counts: boolean | null; why?: Why };
export type State = { code: string; link: string; key: string; opened: number; friends: Friend[]; pass: { code: string; link: string; is: 'new' | 'good' | 'over' } | null; late: boolean };
/** What /filoi shows, to the player themselves or to whoever has the key of theirs. The friends who count first, then the others by how long they have driven. late: they have earned it, and it comes tomorrow. */
export async function state(of: { player: string } | { key: string }): Promise<State | null> {
  const d = await db(), [v] = await d.select().from(invites).where('key' in of ? eq(invites.key, of.key) : eq(invites.playerId, of.player));
  if (!v) return null;
  const all = await rows<{ seconds: number; counted: boolean; why: Why | null }>(sql`
    select coalesce(s.seconds, 0)::int as seconds, i.counted_at is not null as counted, i.refused as why
    from invited i left join lateral (select sum(seconds) as seconds, count(*) as n from sessions where player_id = i.player_id) s on true
    where i.code = ${v.code} and (s.n > 0 or i.counted_at is not null) order by i.counted_at nulls last, i.refused is not null, s.seconds desc nulls last limit 100`);
  const ripe = all.filter((f) => f.counted).length >= NEED;
  if (ripe && !v.passId && (await reward(v.code))) [v.passId] = (await d.select({ id: invites.passId }).from(invites).where(eq(invites.code, v.code))).map((r) => r.id);
  const [p] = v.passId ? await d.select().from(passes).where(eq(passes.id, v.passId)) : [];
  return {
    code: v.code, link: linkOf(v.code), key: v.key, opened: v.opened,
    friends: all.map((f) => ({ minutes: Math.max(about(f.seconds), f.counted ? LONG / 60 : 0), counts: f.counted || (f.why ? false : null), ...(f.why && { why: f.why }) })), // of whoever has had everything deleted only this is left
    pass: p?.code ? { code: shown(p.code), link: link(p.code), is: p.refundedAt || (p.until && +p.until <= Date.now()) ? 'over' : p.until ? 'good' : 'new' } : null,
    late: ripe && !v.passId,
  };
}

/** Everything about this player is to go: their link with all that hangs on it, and themselves as a friend. */
export async function forget(player: string) {
  const d = await db();
  await d.delete(invites).where(eq(invites.playerId, player));
  await d.update(invited).set({ playerId: randomUUID(), device: null }).where(and(eq(invited.playerId, player), isNotNull(invited.countedAt)));
  await d.delete(invited).where(eq(invited.playerId, player));
}

export const STEPS = ['page', 'link', 'sent', 'open', 'began', 'counted', 'no:home', 'no:network', 'pass'] as const;
export type Step = (typeof STEPS)[number];
/** Day by day: how often the page was opened, links made, sent or copied, and opened by somebody; the friends who began to drive, who count, and who do not; and the passes. fresh: all new players of that day. The first day first. */
export async function numbers(days: number): Promise<({ day: string; fresh: number } & Record<Step, number>)[]> {
  const l = await rows<{ day: string; key: string; n: number }>(sql`
    select day::text, substr(key, 9) as key, n from usage where key like 'friends:%' and day > ${today} - ${days}::int
    union all select (created_at at time zone 'Europe/Athens')::date::text, 'fresh', count(*)::int from players where created_at > now() - ${days}::int * interval '1 day' group by 1`);
  const none = Object.fromEntries([...STEPS, 'fresh'].map((k) => [k, 0])) as Record<Step | 'fresh', number>, all = new Map<string, Record<string, number>>();
  for (const { day, key, n } of l) (all.get(day) || all.set(day, { ...none }).get(day)!)[key] = n;
  return [...all].filter(([, v]) => STEPS.some((k) => v[k])).sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, v]) => ({ day, ...(v as Record<Step | 'fresh', number>) }));
}
