// Which cities there are for whoever asks: the first one (Heraklion, in this fork), and every other one that has its map here (Athens, the city of the original, and Thessaloniki).
// In this fork every city with a map is open to everybody, with no database needed (the public solo build has none); a city without a map stays hidden.
// Upstream's admin scout cookie (letIn, scouts) is kept for /admin and callers of the upstream API, though the list of cities no longer waits on it.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE, FIRST, SIGNS } from '../src/cities/signs.js';
import { type Me, bearer, lock, pass } from './admin';
import { IDS, type Id, built, cityOf } from './city';
import { cookie } from './guard';

// The admin's own cookie is only for /admin. This one says no more than that its owner may look at a city before it opens, for as long as they are an admin.
const NAME = 'tarifas_scout', DAYS = 30, PATIENCE = 1000; // milliseconds
/** who: the admin whose request it is, as it was checked. Asked for a second time they could be gone by now, and a cookie without an account is that of the password. */
export async function letIn(who: Me) {
  (await cookies()).set(NAME, pass(who.id, { days: DAYS, what: lock('scout') }), { ...cookie, maxAge: DAYS * 86400 });
}
/** Whether that cookie is still an admin's. It never throws and waits at most PATIENCE milliseconds: when the database is silent it says false. */
export const scouts = (cookie: string | undefined, look = bearer): Promise<boolean> =>
  cookie ? Promise.race([look(cookie, lock('scout')).then((who) => who?.role === 'admin', () => false), new Promise<boolean>((ok) => setTimeout(ok, PATIENCE, false))]) : Promise.resolve(false);
export async function cities(): Promise<Id[]> {
  // Every city whose map is here is open to everybody. A city without a map stays hidden.
  const have = built();
  return IDS.filter((id) => id === FIRST || have.includes(id));
}
/** Those that everybody may see, besides the first one: search engines hear of them. In this fork every city with a map is open to everybody (no database needed). */
export async function opened(): Promise<Id[]> {
  // Every city whose map is here is open to everybody. A city without a map stays hidden.
  return built().filter((id) => id !== FIRST);
}
/** The one they last drove in, if they still may. */
export const last = async () => cityOf((await cookies()).get(COOKIE)?.value);
export type Asked = Promise<Record<string, string | string[] | undefined>>;
/** From the start page of one city to that of another, with whatever else the address says, such as a code. */
export async function leadTo(id: Id, asked: Asked): Promise<never> {
  const said = new URLSearchParams(Object.entries(await asked).flatMap(([k, v]) => [v ?? []].flat().map((one) => [k, one]))).toString();
  redirect(SIGNS[id].path + (said && `?${said}`));
}
/** Whoever last drove in another city goes on there, if they can. In this fork every built city is open to everybody, so no database is needed to decide. */
export async function goOn(asked: Asked) {
  const jar = await cookies(), at = cityOf(jar.get(COOKIE)?.value);
  if (at === FIRST || !built().includes(at)) return;
  await leadTo(at, asked);
}
