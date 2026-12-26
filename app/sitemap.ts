import type { MetadataRoute } from 'next';
import { opened } from '@/lib/cities';
import { SITE, SOLO } from '@/lib/site';
import { sells } from '@/lib/pay';
import { out } from '@/lib/updates';
import { CHECKED } from './(text)/tarifes/fares';

export const dynamic = 'force-dynamic';

/** The pages of the fork. `/` is Heraklion; `/athens` is the original city; `/thessaloniki` is the newer one, when it is built and open. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [news] = await out(1).catch(() => []); // the other pages are there also without a database
  const open = await opened();
  return [{ url: `${SITE}/` }, { url: `${SITE}/athens` }, ...(open.includes('thessaloniki') ? [{ url: `${SITE}/thessaloniki` }] : []), { url: `${SITE}/odigos` }, { url: `${SITE}/nea`, lastModified: news?.at ?? undefined }, { url: `${SITE}/tarifes`, lastModified: CHECKED }, ...(SOLO ? [] : [{ url: `${SITE}/filoi` }]), { url: `${SITE}/aporrito` }, ...(sells() ? [{ url: `${SITE}/oroi` }] : [])];
}
