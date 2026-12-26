import { permanentRedirect } from 'next/navigation';

export const metadata = { robots: { index: false, follow: false } };

/** Heraklion is the first city of this fork and stands at '/'. Old links to /heraklion come here. */
export default function Page() {
  permanentRedirect('/');
}
