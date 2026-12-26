import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cities } from '@/lib/cities';
import { ABOUT_ATHENS as ABOUT, SITE, SOLO, shared } from '@/lib/site';
import { christmas } from '@/src/game/season.js';
import { Game } from '../game';
import tall from '../street-tall.avif';
import wide from '../street-wide.avif';
import festiveTall from '../xmas-tall.avif';
import festiveWide from '../xmas-wide.avif';

const BRAND = 'Ταρίφας Αθήνα', LATIN = 'Tarifas Athens';
/** The Athens card in the fork's own style, over a tracked screenshot of the Athens game. tools/brand.mjs draws it again. */
const PICTURE = { url: '/icons/share-athens.jpg?v=1', width: 1200, height: 630, type: 'image/jpeg', alt: 'Ταρίφας Αθήνα: μέσα από ένα κίτρινο ταξί στους δρόμους της Αθήνας' };
const BASE = shared('Ταρίφας Αθήνα: οδηγείτε ταξί στην αληθινή Αθήνα', ABOUT, '/athens', PICTURE);

export const metadata: Metadata = {
  ...BASE,
  title: 'Ταρίφας Αθήνα: το παιχνίδι που σας κάνει ταξιτζή στην Αθήνα',
  description: `Ο πελάτης θέλει Κυψέλη. GPS δεν έχει, κομπολόι έχει. ${SOLO ? 'Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.' : 'Τα άλλα ταξί τα οδηγούν παίκτες.'} Ανοίγει στον browser, χωρίς κατέβασμα, και οδηγείτε δωρεάν.`,
  applicationName: BRAND,
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: BRAND },
  openGraph: { ...BASE.openGraph, siteName: BRAND },
};

/** For search engines. The original Athens game, kept in this fork at /athens. */
const CARD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: BRAND, alternateName: LATIN, url: `${SITE}/athens`, inLanguage: 'el' },
    {
      '@type': ['VideoGame', 'WebApplication'], name: BRAND, alternateName: LATIN, description: `Παιχνίδι οδήγησης στον browser. ${ABOUT}`, url: `${SITE}/athens`,
      image: { '@type': 'ImageObject', url: `${SITE}/icons/share-athens.jpg`, width: 1200, height: 630, caption: PICTURE.alt }, inLanguage: 'el',
      genre: 'Προσομοίωση οδήγησης', gamePlatform: 'Web browser', applicationCategory: 'GameApplication', operatingSystem: 'Any', playMode: SOLO ? 'SinglePlayer' : 'MultiPlayer',
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
    },
  ],
};

/** The original city of the game (Athens), and where one goes on after driving in another city. */
export default async function Page() {
  if (!(await cities()).includes('athens')) notFound();
  const feast = christmas(Date.now());
  return (
    <>
      <canvas id="view" />
      <picture id="still">
        <source media="(orientation: portrait)" srcSet={(feast ? festiveTall : tall).src} />
        <img src={(feast ? festiveWide : wide).src} fetchPriority="high" alt="Ταρίφας Αθήνα: πίσω από το τιμόνι ενός ταξί, στο Σύνταγμα" />
      </picture>
      <div id="ui">
        <main className="early">
          <h1>{BRAND}</h1>
          <p>{ABOUT}</p>
          <p><a href="/odigos">Πώς παίζεται</a> <a href="/nea">Τα νέα του παιχνιδιού</a></p>
        </main>
      </div>
      <Game city="athens" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(CARD) }} />
    </>
  );
}
