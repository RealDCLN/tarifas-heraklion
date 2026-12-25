import type { Metadata } from 'next';
import { EDITION, ISSUES_URL, MAIL, NAME, REPO_URL, UPSTREAM, UPSTREAM_URL } from '../src/links.js';

// Re-exported so that pages and the server keep reading them from here.
export { EDITION, ISSUES_URL, MAIL, NAME, REPO_URL, UPSTREAM, UPSTREAM_URL };

/** Where the game lives. On a server SITE_URL says so; on Vercel it is the project's domain. */
export const SITE = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5180');
/** The first page and the manifest are about the Heraklion edition. */
/** A free public solo edition (e.g. on Vercel): no city server, no other players and no database. NEXT_PUBLIC_SOLO=1 at build. */
export const SOLO = process.env.NEXT_PUBLIC_SOLO === '1';
export const ABOUT = SOLO
  ? 'Οδηγείτε ταξί στο αληθινό Ηράκλειο, χωρίς GPS. Ο πελάτης λέει πού πάει, τον δρόμο τον βρίσκετε εσείς. Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.'
  : 'Οδηγείτε ταξί στο αληθινό Ηράκλειο, χωρίς GPS. Ο πελάτης λέει πού πάει, τον δρόμο τον βρίσκετε εσείς. Τα άλλα ταξί τα οδηγούν παίκτες.';
export const ABOUT_ATHENS = SOLO
  ? 'Οδηγείτε ταξί στην αληθινή Αθήνα, χωρίς GPS. Ο πελάτης λέει πού πάει, τον δρόμο τον βρίσκετε εσείς. Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.'
  : 'Οδηγείτε ταξί στην αληθινή Αθήνα, χωρίς GPS. Ο πελάτης λέει πού πάει, τον δρόμο τον βρίσκετε εσείς. Τα άλλα ταξί τα οδηγούν παίκτες.';

/** A new picture gets the next number in its address. Heraklion behind the wheel of a silver cab. */
const PICTURE = { url: '/icons/share.jpg?3', width: 1200, height: 630, alt: 'Μέσα από ένα ασημί ταξί στους δρόμους του Ηρακλείου' };

/** What a page says about itself, also when its link is shared. */
export function shared(title: string, description: string, path: string, picture: { url: string; width: number; height: number; alt: string } = PICTURE): Metadata {
  return {
    metadataBase: new URL(SITE),
    title, description,
    applicationName: NAME,
    alternates: { canonical: path },
    robots: { 'max-image-preview': 'large' }, // Google may show the picture beside a result, and not only a stamp of it
    openGraph: { type: 'website', locale: 'el_GR', siteName: `${NAME} — ${EDITION}`, title, description, url: path, images: [picture] },
    twitter: { card: 'summary_large_image', title, description, images: [picture] },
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
