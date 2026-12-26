import type { Metadata } from 'next';
import { connection } from 'next/server';
import { shared } from '@/lib/site';
import { html, shown, when } from '@/lib/updates';

export const metadata: Metadata = shared('Ταρίφας Ηράκλειο: τα νέα του παιχνιδιού', 'Τι άλλαξε στο Ταρίφας Ηράκλειο, το παιχνίδι με ταξί στο Ηράκλειο: νέες περιοχές, διορθώσεις και ό,τι άλλο βγήκε στον δρόμο.', '/nea');

export default async function Page() {
  await connection(); // at every visit
  const all = await shown(); // from the database where there is one, otherwise the fork's built-in updates
  return (
    <main>
      <h1>Τα νέα του παιχνιδιού</h1>
      <p>Τι άλλαξε στην πιάτσα, το πιο πρόσφατο πρώτο.</p>
      <p><a className="go" href="/?via=nea">Παίξτε</a></p>
      {all.map((u) => (
        <article key={u.id} id={u.id} className={u.pinned ? 'pinned' : undefined}>
          {u.pinned && <b>Καρφιτσωμένο</b>}
          <h2>{u.title}</h2>
          <time dateTime={u.at!.toISOString()}>{when(u)}</time>
          <div dangerouslySetInnerHTML={{ __html: html(u.text) }} />
        </article>
      ))}
      {!all.length && <p>Τίποτα ακόμα.</p>}
    </main>
  );
}
