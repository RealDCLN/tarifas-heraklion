// Resolver for conflicts in app/filoi/friends.tsx.
//
// Start from upstream's current version (so new features such as the hidden/copy
// code controls added with secret.js survive) and reapply the fork's small
// changes: Heraklion share text, the running site's host in the fresh-device
// notice, and the city-signs import. Fail loudly if an anchor is missing.
export default function resolve({ path, base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string' || typeof base !== 'string') return null;
  if (!theirs) return null;

  const crlf = theirs.includes('\r\n');
  let out = crlf ? theirs.replace(/\r\n/g, '\n') : theirs;
  const must = (re, replacement, label) => {
    if (!re.test(out)) throw new Error(`missing anchor: ${label}`);
    out = out.replace(re, replacement);
  };

  try {
    if (!out.includes("import { FIRST, SIGNS } from '@/src/cities/signs.js';")) {
      must(
        /(import type \{ Friend, State \} from '@\/lib\/friends';\n)/,
        "$1import { FIRST, SIGNS } from '@/src/cities/signs.js';\n",
        'signs import'
      );
    }
    must(
      /\n([ \t]*)const friends = s\?\.friends \|\| \[\], seated =/,
      '\n$1const host = s ? new URL(s.link).host : \'\', friends = s?.friends || [], seated =',
      'host const'
    );
    must(
      /'Οδηγείς ταξί στην αληθινή Αθήνα, χωρίς GPS\. Έλα κι εσύ:'/,
      '`Οδηγείς ταξί ${SIGNS[FIRST].in}, χωρίς GPS. Έλα κι εσύ:`',
      'share text'
    );
    must(/<b>tarifas\.cab\/filoi<\/b>/, '<b>{host}/filoi</b>', 'fresh-device host');

    // If upstream moved the copy-code controls away from secret.js, this
    // resolver's assumptions are stale: decline instead of silently reverting.
    if (!out.includes("from '@/src/ui/secret.js'") || !out.includes('covered(pass.code)')) return null;
    if (/^(<{7}|={7}|>{7})/m.test(out)) return null;

    return crlf ? out.replace(/\n/g, '\r\n') : out;
  } catch {
    return null;
  }
}
