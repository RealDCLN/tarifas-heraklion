import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cities, last } from '@/lib/cities';
import { ABOUT, NAME, REPO_URL, SITE, SOLO, UPSTREAM_URL, shared } from '@/lib/site';
import { FIRST, SIGNS } from '@/src/cities/signs.js';
import { Game } from './game';
import tall from './heraklion-tall.avif';
import wide from './heraklion-wide.avif';

export const metadata: Metadata = {
  ...shared('Ταρίφας: οδηγείτε ταξί στο αληθινό Ηράκλειο', ABOUT, '/'),
  title: 'Ταρίφας: το παιχνίδι που σας κάνει ταξιτζή στο Ηράκλειο',
  description: `Ο πελάτης θέλει Κνωσό. GPS δεν έχει, κομπολόι έχει. ${SOLO ? 'Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.' : 'Τα άλλα ταξί τα οδηγούν παίκτες.'} Ανοίγει στον browser, χωρίς κατέβασμα, και οδηγείτε δωρεάν.`,
};

/** For search engines. Heraklion is the city of this fork; the original Athens game is at /athens. */
const CARD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: `${NAME} Ηράκλειο`, alternateName: ['Tarifas Heraklion', 'Tarifas'], url: `${SITE}/`, inLanguage: 'el' }, // the name that Google writes over a result
    {
      '@type': ['VideoGame', 'WebApplication'], name: `${NAME} Ηράκλειο`, alternateName: 'Tarifas Heraklion', description: `Παιχνίδι οδήγησης στον browser. ${ABOUT}`, url: `${SITE}/`, image: `${SITE}/icons/share.jpg`, inLanguage: 'el', sameAs: [REPO_URL, UPSTREAM_URL],
      genre: 'Προσομοίωση οδήγησης', gamePlatform: 'Web browser', applicationCategory: 'GameApplication', operatingSystem: 'Any', playMode: SOLO ? 'SinglePlayer' : 'MultiPlayer',
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
    },
  ],
};

/** Whoever last drove in another city goes on there, with whatever the address says. Otherwise: Heraklion, the city of this fork. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const at = await last();
  if (at !== FIRST && (await cities()).includes(at)) {
    const said = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => [v ?? []].flat().map((one) => [k, one]))).toString();
    redirect(SIGNS[at].path + (said && `?${said}`));
  }
  return (
    <>
      <canvas id="view" />
      <picture id="still">
        <source media="(orientation: portrait)" srcSet={tall.src} />
        <img src={wide.src} alt="Ταρίφας: πίσω από το τιμόνι ενός ταξί, στους δρόμους του Ηρακλείου" />
      </picture>
      <div id="ui">
        {/* until the menu takes its place: for whoever reads the page without running it, and for a line so slow that there is nothing else yet */}
        <main className="early">
          <h1>{NAME}</h1>
          <p>{ABOUT}</p>
          <p><a href="/odigos">Πώς παίζεται</a> <a href="/nea">Τα νέα του παιχνιδιού</a></p>
        </main>
      </div>
      <Game city="heraklion" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(CARD) }} />
    </>
  );
}
