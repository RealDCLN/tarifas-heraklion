import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cities, opened } from '@/lib/cities';
import { about, shared } from '@/lib/site';
import { CITIES } from '@/src/cities/all.js';
import { SIGNS } from '@/src/cities/signs.js';
import { Game } from '../game';

const { is, path } = SIGNS.thessaloniki, BRAND = `Ταρίφας ${is}`, ABOUT = about(is), COLOURS = Object.fromEntries(Object.entries(CITIES.thessaloniki.poster).map(([k, v]) => [`--${k}`, v])); // those of its cabs

export async function generateMetadata(): Promise<Metadata> {
  if (!(await opened()).includes('thessaloniki')) return { robots: { index: false, follow: false } };
  const base = shared(`${BRAND}: οδηγείτε ταξί στην αληθινή ${is}`, ABOUT, path, null); // no share picture of its own yet: it does not borrow Heraklion's
  return {
    ...base,
    title: `${BRAND}: το παιχνίδι που σας κάνει ταξιτζή στη ${is}`,
    applicationName: BRAND,
    appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: BRAND },
    openGraph: { ...base.openGraph, siteName: BRAND },
  };
}

/** Thessaloniki. Until it opens nobody else hears that there is one. */
export default async function Page() {
  if (!(await cities()).includes('thessaloniki')) notFound();
  return (
    <>
      <canvas id="view" />
      <picture id="still" />
      <div id="ui">
        <main className="early" style={COLOURS}>
          <h1>{BRAND}</h1>
          <p>{ABOUT}</p>
          <p><a href="/odigos">Πώς παίζεται</a> <a href="/nea">Τα νέα του παιχνιδιού</a></p>
        </main>
      </div>
      <Game city="thessaloniki" />
    </>
  );
}
