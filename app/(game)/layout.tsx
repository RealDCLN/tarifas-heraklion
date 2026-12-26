import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { ABOUT, NAME, SOLO, shared } from '@/lib/site';
import { cities } from '@/lib/cities';
import { built } from '@/lib/city';
import { latest } from '@/lib/updates';
import '../../src/ui/style.css';

export const metadata: Metadata = {
  ...shared('Ταρίφας Ηράκλειο: οδηγείτε ταξί στο αληθινό Ηράκλειο', ABOUT, '/'),
  // what a search engine shows: nobody there knows yet that this is a game
  title: 'Ταρίφας Ηράκλειο: το παιχνίδι που σας κάνει ταξιτζή στο Ηράκλειο',
  description: `Ο πελάτης θέλει Κνωσό. GPS δεν έχει, κομπολόι έχει. ${SOLO ? 'Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.' : 'Τα άλλα ταξί τα οδηγούν παίκτες.'} Ανοίγει στον browser, χωρίς κατέβασμα, και οδηγείτε δωρεάν.`,
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: NAME },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover', themeColor: '#0d1016' };

/** For the menu, and in the page so that it does not wait for an answer. data-news: the last thing that is new in the game. data-cities: where one can drive, if more than one city has its map here. */
export default async function GameLayout({ children }: { children: React.ReactNode }) {
  await connection(); // at every visit, and not once when the page is built
  const [news, allowed, have] = await Promise.all([latest(), cities(), Promise.resolve(built())]);
  const open = allowed.filter((id) => have.includes(id));
  return (
    <html lang="el" data-news={news ? JSON.stringify(news) : undefined} data-cities={open.length > 1 ? open.join(' ') : undefined}>
      <body>{children}</body>
    </html>
  );
}
