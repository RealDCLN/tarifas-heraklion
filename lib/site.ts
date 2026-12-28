import type { Metadata } from 'next';
import { AUTHOR, AUTHOR_URL, EDITION, ISSUES_URL, LATIN, MAIL, NAME, REPO_URL, UPSTREAM, UPSTREAM_URL } from '../src/links.js';
import { SIGNS } from '../src/cities/signs.js';

// Re-exported so that pages and the server keep reading them from here.
export { AUTHOR, AUTHOR_URL, EDITION, ISSUES_URL, LATIN, MAIL, NAME, REPO_URL, UPSTREAM, UPSTREAM_URL };

/** Where the game lives. On a server SITE_URL says so; on Vercel it is the project's domain. */
export const SITE = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5180');
/** A free public solo edition (e.g. on Vercel): no city server, no other players and no database. NEXT_PUBLIC_SOLO=1 at build. */
export const SOLO = process.env.NEXT_PUBLIC_SOLO === '1';
/** What the game is, in one city: its name as one says it, «στην …» (or «στο αληθινό Ηράκλειο»). */
export const about = (city: string) => {
  const place = Object.values(SIGNS).find((s) => s.is === city)?.in ?? `στην αληθινή ${city}`;
  return `Οδηγείτε ταξί ${place}, χωρίς GPS. Ο πελάτης λέει πού πάει, τον δρόμο τον βρίσκετε εσείς. ${SOLO ? 'Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.' : 'Τα άλλα ταξί τα οδηγούν παίκτες.'}`;
};
/** The first page and the manifest are about the Heraklion edition of this fork. */
export const ABOUT = about('Ηράκλειο');
export const ABOUT_ATHENS = about('Αθήνα');

/** A new picture gets the next number in its address. Heraklion behind the wheel of a silver cab. */
type Picture = { url: string; width: number; height: number; alt: string; type?: string };
const PICTURE: Picture = { url: '/icons/share.jpg?3', width: 1200, height: 630, type: 'image/jpeg', alt: 'Ταρίφας Ηράκλειο: μέσα από ένα ασημί ταξί στους δρόμους του Ηρακλείου' };

/** What a page says about itself, also when its link is shared. picture: null for a page that has no share picture of its own yet, rather than borrowing Heraklion's. */
export function shared(title: string, description: string, path: string, picture: Picture | null = PICTURE): Metadata {
  return {
    metadataBase: new URL(SITE),
    title, description,
    applicationName: NAME,
    authors: [{ name: AUTHOR, url: AUTHOR_URL }],
    creator: AUTHOR,
    publisher: AUTHOR,
    alternates: { canonical: path },
    robots: { 'max-image-preview': 'large' }, // Google may show the picture beside a result, and not only a stamp of it
    openGraph: { type: 'website', locale: 'el_GR', siteName: NAME, title, description, url: path, ...(picture ? { images: [picture] } : {}) },
    twitter: { card: picture ? 'summary_large_image' : 'summary', title, description, ...(picture ? { images: [picture] } : {}) },
  };
}

/** Where a link of ours has been put, as in ?via=github: read_log counts them by day. Another place is one more word here. The last three are pages of our own, app/(text). */
export const VIA = ['reddit', 'insomnia', 'facebook', 'linkedin', 'press', 'lifo', 'unboxholics', 'diaspora', 'itch', 'hn', 'producthunt', 'newsletter', 'osm', 'threejs', 'radio', 'streamer', 'school', 'tv', 'github', 'odigos', 'tarifes', 'nea'];
const SITES: [string, RegExp][] = [['facebook', /(^|\.)(facebook\.com|messenger\.com|fb\.me)$|^FBA|facebook\.(katana|orca)/], ['instagram', /(^|\.)instagram\.com$|^Instagram$/], ['x', /^t\.co$|(^|\.)(twitter|x)\.com$|^Twitter$/], ['google', /(^|\.)google\.[a-z.]+$|^GSA$/], ['reddit', /(^|\.)reddit\.com$/], ['tiktok', /(^|\.)tiktok\.com$|^(TikTok|musical_ly|BytedanceWebview)$/], ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/], ['twitch', /(^|\.)twitch\.tv$|^tv\.twitch/], ['kick', /(^|\.)kick\.com$/], ['discord', /(^|\.)discord(app)?\.com$|^com\.discord$/], ['linkedin', /(^|\.)(linkedin\.com|lnkd\.in)$|^LinkedInApp$/], ['telegram', /telegram|^t\.me$/], ['viber', /viber/], ['vibez', /(^|\.)vibez\.gr$/], ['github', /(^|\.)github\.com$/]];
/** The site or the app that somebody came from, in one word: read_log counts the pages they open and the shifts they begin. from: the site as the browser says it, app: the one that shows the page, fb: the mark that Facebook and Instagram put on their links. none: typed in, or sent in a message. */
export function source({ from, app, fb }: { from?: unknown; app?: unknown; fb?: unknown }) {
  const is = (v: unknown) => typeof v === 'string' && v && SITES.find(([, r]) => r.test(v))?.[0];
  return is(app) || is(from) || (fb ? 'facebook' : from && from !== new URL(SITE).host ? 'other' : 'none');
}
