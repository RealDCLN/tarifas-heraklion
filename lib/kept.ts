// What we have about a player: how long it stays, and all of it for themselves. What /aporrito says comes from here.
import { and, asc, eq, getTableColumns, inArray, isNotNull, sql } from 'drizzle-orm';
import { addresses, answers, hearings, logs, openings, passes, players, rides, sessions, shares, talks } from '../db/schema';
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
}

/** Everything about one player. Without the code of a pass, so that nobody gives it away with the file: it stands in the menu. */
export async function copy(player: string) {
  const d = await db(), { kind, cents, hours, createdAt, until, refundedAt } = passes;
  const visits = d.select({ visit: sql<string>`${sessions.visit}` }).from(sessions).where(and(eq(sessions.playerId, player), isNotNull(sessions.visit)));
  const [who, shifts, trips, said, receipts, heard, opened, wireless, ips, paid, notes] = await Promise.all([
    d.select().from(players).where(eq(players.id, player)),
    d.select().from(sessions).where(eq(sessions.playerId, player)).orderBy(asc(sessions.startedAt)),
    d.select().from(rides).where(eq(rides.playerId, player)).orderBy(asc(rides.startedAt)),
    d.select().from(answers).where(eq(answers.playerId, player)).orderBy(asc(answers.createdAt)),
    d.select(getTableColumns(shares)).from(shares).innerJoin(rides, eq(rides.id, shares.rideId)).where(eq(rides.playerId, player)),
    d.select().from(hearings).where(eq(hearings.playerId, player)),
    d.select().from(openings).where(eq(openings.playerId, player)),
    d.select().from(talks).where(eq(talks.playerId, player)).orderBy(asc(talks.at)),
    d.select().from(addresses).where(eq(addresses.playerId, player)),
    d.select({ kind, cents, hours, createdAt, until, refundedAt }).from(passes).where(eq(passes.playerId, player)),
    d.select({ visit: logs.visit, at: logs.createdAt, items: logs.items }).from(logs).where(inArray(logs.visit, visits)).orderBy(asc(logs.createdAt)),
  ]);
  return { player: who[0] ?? null, shifts, rides: trips, answers: said, receipts, adverts: { heard, opened }, wireless, addresses: ips, passes: paid, notes };
}
