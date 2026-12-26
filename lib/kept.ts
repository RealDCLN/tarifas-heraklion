// What we have about a player: how long it stays, and all of it for themselves. What /aporrito says comes from here.
import { and, asc, eq, getTableColumns, inArray, isNotNull, sql } from 'drizzle-orm';
import { addresses, answers, hearings, invited, invites, likes, logs, openings, passes, players, rides, sessions, shares, talks } from '../db/schema';
import { db, rows } from './db';

/** Days: for the notes on how the game went for them (lib/log.ts), and for everything else after they were last here. */
export const NOTES = 90, GONE = 365;
const EVERY = 3600e3;
let last = 0;
/** Drops what is older than that. Payments stay on the books. */
export async function prune(now = Date.now()) {
  if (now - last < EVERY) return;
  last = now;
  const before = (days: number) => sql`now() - ${days}::int * interval '1 day'`;
  await rows(sql`delete from logs where created_at < ${before(NOTES)}`);
  await rows(sql`delete from events where at < ${before(NOTES)}`);
  await rows(sql`delete from players where seen_at < ${before(GONE)}`); // their shifts, rides and words go with them
  await rows(sql`delete from invites v where created_at < ${before(GONE)} and not exists (select 1 from players where id = v.player_id)`);
  await rows(sql`delete from invited i where at < ${before(GONE)} and counted_at is null and not exists (select 1 from players where id = i.player_id)`);
}

/** Everything about one player. Without the code of a pass and the key of the page with their friends, so that nobody gives them away with the file: they stand in the menu and on that page. Of the wireless it says which lines were recorded; the sound we send to whoever writes to us, as /aporrito says. */
export async function copy(player: string) {
  const d = await db(), { kind, cents, hours, createdAt, until, refundedAt } = passes, { carried, ...words } = getTableColumns(talks); // carried: with the id of a pass one could take it
  const visits = d.select({ visit: sql<string>`${sessions.visit}` }).from(sessions).where(and(eq(sessions.playerId, player), isNotNull(sessions.visit)));
  const [who, shifts, trips, said, receipts, heard, opened, wireless, liked, ips, paid, link, friend, notes] = await Promise.all([
    d.select().from(players).where(eq(players.id, player)),
    d.select().from(sessions).where(eq(sessions.playerId, player)).orderBy(asc(sessions.startedAt)),
    d.select().from(rides).where(eq(rides.playerId, player)).orderBy(asc(rides.startedAt)),
    d.select().from(answers).where(eq(answers.playerId, player)).orderBy(asc(answers.createdAt)),
    d.select(getTableColumns(shares)).from(shares).innerJoin(rides, eq(rides.id, shares.rideId)).where(eq(rides.playerId, player)),
    d.select().from(hearings).where(eq(hearings.playerId, player)),
    d.select().from(openings).where(eq(openings.playerId, player)),
    d.select({ ...words, recorded: sql<boolean>`exists (select 1 from tapes where tapes.talk_id = talks.id)` }).from(talks).where(eq(talks.playerId, player)).orderBy(asc(talks.at)),
    d.select({ news: likes.updateId, at: likes.at }).from(likes).where(eq(likes.playerId, player)).orderBy(asc(likes.at)),
    d.select().from(addresses).where(eq(addresses.playerId, player)),
    d.select({ kind, cents, hours, createdAt, until, refundedAt }).from(passes).where(eq(passes.playerId, player)),
    d.select({ code: invites.code, device: invites.device, createdAt: invites.createdAt, opened: invites.opened }).from(invites).where(eq(invites.playerId, player)),
    d.select().from(invited).where(eq(invited.playerId, player)),
    d.select({ visit: logs.visit, at: logs.createdAt, items: logs.items }).from(logs).where(inArray(logs.visit, visits)).orderBy(asc(logs.createdAt)),
  ]);
  return { player: who[0] ?? null, shifts, rides: trips, answers: said, receipts, adverts: { heard, opened }, wireless, liked, addresses: ips, passes: paid, friends: { link: link[0] ?? null, cameBy: friend[0] ?? null }, notes };
}
