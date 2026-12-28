import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { IDS, type Id } from '@/lib/city';
import { maybeDb } from '@/lib/db';
import { PLAYER, signed } from '@/lib/guard';
import { AUTHOR, AUTHOR_URL } from '@/lib/site';
import { shared } from '@/app/shared';
import { drove, html, isFor, liked, shown, when } from '@/lib/updates';
import { SIGNS } from '@/src/cities/signs.js';
import { Like } from './like';
import './nea.css';

export const metadata: Metadata = shared('Ταρίφας Ηράκλειο: τα νέα του παιχνιδιού', 'Τι άλλαξε στο Ταρίφας Ηράκλειο, το παιχνίδι με ταξί στο Ηράκλειο: νέες περιοχές, διορθώσεις και ό,τι άλλο βγήκε στον δρόμο.', '/nea');

/** With what is for one city only, if it is for whoever looks at the page. asked: the city that the game says (pageOf in src/game/updates.js), for somebody may still be waiting to drive there. */
async function theirs(asked: unknown) {
  const player = signed((await cookies()).get(PLAYER)?.value, 'player'), [all, been, likes] = await Promise.all([shown(undefined, IDS), player ? drove([player], IDS) : null, liked(player)]);
  return all.filter((u) => isFor({ ...u, at: +u.at! }, been?.get(player!), asked)).map((u) => ({ likes: 0, mine: false, ...likes.get(u.id), ...u }));
}
const day = (at: Date) => at.toLocaleDateString('el', { timeZone: 'Europe/Athens', day: 'numeric', month: 'long', year: 'numeric' });

export default async function Page({ searchParams }: { searchParams: Promise<{ city?: string | string[] }> }) {
  await connection(); // at every visit
  const { city } = await searchParams, db = await maybeDb();
  const all = db ? await theirs(city) : (await shown()).map((u) => ({ ...u, likes: 0, mine: false })); // from the database where there is one, otherwise the fork's built-in updates
  const latest = all[0]?.at;
  return (
    <main className="news-page">
      <header className="news-hero" aria-labelledby="news-title">
        <p className="news-eyebrow">Ταξί · Ηράκλειο · Ημερολόγιο</p>
        <h1 id="news-title">Τα <span>νέα</span> του παιχνιδιού</h1>
        <p className="news-intro">Τι άλλαξε στην πιάτσα, στον δρόμο και στο Ηράκλειο — το πιο πρόσφατο πρώτο.</p>
        <div className="news-meta">
          {all.length > 0 && <p className="news-count"><strong>{all.length}</strong> {all.length === 1 ? 'αλλαγή' : 'αλλαγές'}</p>}
          {latest && <p className="news-latest">Τελευταία: <time dateTime={latest.toISOString()}>{day(latest)}</time></p>}
          <p className="news-credit">Φτιαγμένο από τον <a href={AUTHOR_URL} target="_blank" rel="noopener">{AUTHOR}</a></p>
        </div>
        <p className="news-actions"><a className="go" href="/?via=nea">Παίξτε</a> <a className="news-link" href="/odigos">Πώς παίζεται</a></p>
      </header>
      {all.length > 0 ? (
        <ol className="news-timeline" aria-label="Όλες οι αλλαγές, από τη νεότερη">
          {all.map((u) => (
            <li key={u.id}>
              <article id={u.id} className={`news-card${u.pinned ? ' pinned' : ''}`} aria-labelledby={`${u.id}-title`}>
                <div className="news-card-top">
                  <time dateTime={u.at!.toISOString()}>{when(u)}</time>
                  {u.pinned && <b className="news-badge pinned-badge">Καρφιτσωμένο</b>}
                  {u.city && <b className="news-badge city-badge">{SIGNS[u.city as Id].is}</b>}
                </div>
                <h2 id={`${u.id}-title`}>{u.title}</h2>
                <div className="news-body" dangerouslySetInnerHTML={{ __html: html(u.text) }} />
                {db && <Like id={u.id} likes={u.likes} mine={u.mine} />}
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <p className="news-empty">Τίποτα ακόμα. Ελάτε ξανά σε λίγο.</p>
      )}
    </main>
  );
}
