// Which cities there are for whoever asks: the first one (Heraklion, in this fork), and every other one that has its map here (Athens, the city of the original, and Thessaloniki).
// The original rule of the upstream game (the first one, those that an admin has opened, and for the admin those that are still being built) is kept in `letIn` for whoever wants to hide a city again. In this fork every city with a map is open to everybody, with no database needed (the public solo build has none).
import { cookies } from 'next/headers';
import { COOKIE, FIRST } from '../src/cities/signs.js';
import { lock } from './admin';
import { IDS, type Id, built, cityOf } from './city';
import { cookie, seal } from './guard';

// The admin's own cookie is only for /admin. This one says no more than that its owner may look at a city before it opens.
const NAME = 'tarifas_scout', DAYS = 30;
export async function letIn() {
  (await cookies()).set(NAME, seal(String(Date.now() + DAYS * 86400e3), lock('scout')), { ...cookie, maxAge: DAYS * 86400 });
}
export async function cities(): Promise<Id[]> {
  // Every city whose map is here is open to everybody. A city without a map stays hidden.
  const have = built();
  return IDS.filter((id) => id === FIRST || have.includes(id));
}
/** Those that everybody may see, besides the first one: search engines hear of them. In this fork every city with a map is open to everybody (no database needed). */
export async function opened(): Promise<Id[]> {
  return built().filter((id) => id !== FIRST);
}
/** The one they last drove in, if they still may. */
export const last = async () => cityOf((await cookies()).get(COOKIE)?.value);

// ---- the panel is in one city at a time
const PANEL = 'tarifas_panel';
export const show = async (id: Id) => void (await cookies()).set(PANEL, id, { ...cookie, path: '/admin', maxAge: 365 * 86400 });
export async function shown(): Promise<Id> {
  const id = cityOf((await cookies()).get(PANEL)?.value);
  return built().includes(id) ? id : FIRST;
}
