import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { IDS, type Id } from '@/lib/city';
import { maybeDb } from '@/lib/db';
import { PLAYER, signed } from '@/lib/guard';
import { shared } from '@/app/shared';
import { drove, html, isFor, liked, shown, when } from '@/lib/updates';
import { SIGNS } from '@/src/cities/signs.js';
import { Like } from './like';

export const metadata: Metadata = shared('Ταρίφας Ηράκλειο: τα νέα του παιχνιδιού', 'Τι άλλαξε στο Ταρίφας Ηράκλειο, το παιχνίδι με ταξί στο Ηράκλειο: νέες περιοχές, διορθώσεις και ό,τι άλλο βγήκε στον δρόμο.', '/nea');

/** With what is for one city only, if it is for whoever looks at the page. asked: the city that the game says (pageOf in src/game/updates.js), for somebody may still be waiting to drive there. */
async function theirs(asked: unknown) {
  const player = signed((await cookies()).get(PLAYER)?.value, 'player'), [all, been, likes] = await Promise.all([shown(undefined, IDS), player ? drove([player], IDS) : null, liked(player)]);
  return all.filter((u) => isFor({ ...u, at: +u.at! }, been?.get(player!), asked)).map((u) => ({ likes: 0, mine: false, ...likes.get(u.id), ...u }));
}
export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string | string[] }> }) {
  await connection(); // at every visit
  const { city } = await searchParams, db = await maybeDb();
  const all = db ? await theirs(city) : (await shown()).map((u) => ({ ...u, likes: 0, mine: false })); // from the database where there is one, otherwise the fork's built-in updates
  return (
    <main>
      <h1>Τα νέα του παιχνιδιού</h1>
      <p>Τι άλλαξε στην πιάτσα, το πιο πρόσφατο πρώτο.</p>
      <p><a className="go" href="/?via=nea">Παίξτε</a></p>
      {all.map((u) => (
        <article key={u.id} id={u.id} className={u.pinned ? 'pinned' : undefined}>
          {u.pinned && <b>Καρφιτσωμένο</b>}
          {u.city && <b>{SIGNS[u.city as Id].is}</b>}
          <h2>{u.title}</h2>
          <time dateTime={u.at!.toISOString()}>{when(u)}</time>
          <div dangerouslySetInnerHTML={{ __html: html(u.text) }} />
          {db && <Like id={u.id} likes={u.likes} mine={u.mine} />}
        </article>
      ))}
      {!all.length && <p>Τίποτα ακόμα.</p>}
    </main>
  );
}
