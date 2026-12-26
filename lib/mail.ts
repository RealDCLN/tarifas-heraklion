// What goes out by email. Resend carries it, and without RESEND_API_KEY nothing here does anything.
// The code of a pass, to whoever has just paid for it: a browser forgets, and the page inside another app is not opened twice. The address is the one they have given to Stripe. It goes from there to Resend, and is neither kept nor logged here.
// And the links into /admin, for those who have an account there: what they say is in lib/accounts.ts.
// Fork: code letters go out from MAIL_FROM (or noreply@ this site's domain) under the masthead ΤΑΡΙΦΑΣ ΗΡΑΚΛΕΙΟ; lib/letters.ts stays upstream's.
import * as FINE from '../src/game/fine.js';
import { lasts } from '../src/game/lasts.js';
import { shown } from './codes';
import { count } from './guard';
import { AGAIN, FAINT, type Letter, button, mails, mute, para, sheet as paper } from './letters';
import { NAME, SITE } from './site';
import { why } from './why';
import { key } from './keys';

/** Where the code letters are sent from: MAIL_FROM, or noreply@ the site's own domain. */
const FROM = process.env.MAIL_FROM || `noreply@${SITE.replace(/^https?:\/\/(www\.)?/, '').replace(/[:/].*$/, '')}`; // resend.com/domains has to know the domain; MAIL_FROM overrides it
/** The fork masthead; upstream's lib/letters.ts carries its own paper. */
const MASTHEAD = 'ΤΑΡΙΦΑΣ', BRAND = 'ΤΑΡΙΦΑΣ ΗΡΑΚΛΕΙΟ';
const sheet = (head: string, body: string) => paper(head, body).replace(`>${MASTHEAD}</td>`, `>${BRAND}</td>`);

/** Hands a letter to Resend from this fork's address, as lib/letters.ts carry() does with upstream's: same retries and idempotency key, with the fork's From. */
async function carry(to: string, name: string, what: Letter, waits = AGAIN): Promise<'sent' | 'failed'> {
  let wrong = '';
  const ask = { method: 'POST', headers: { authorization: `Bearer ${key('RESEND_API_KEY')}`, 'content-type': 'application/json', 'idempotency-key': name }, body: JSON.stringify({ from: `${NAME} <${FROM}>`, to, ...what }) };
  for (const wait of waits) {
    if (wait) await new Promise((ok) => setTimeout(ok, wait).unref());
    const r = await fetch('https://api.resend.com/emails', { ...ask, signal: AbortSignal.timeout(10_000) }).catch((e: unknown) => why(e));
    if (typeof r !== 'string' && r.ok) return 'sent';
    const said = typeof r === 'string' ? null : await r.json().catch(() => null);
    wrong = typeof r === 'string' ? r : `Resend ${r.status} ${said?.name || ''}: ${String(said?.message || '').slice(0, 200)}`;
    // it was busy, or is still at it. Everything else stays wrong however often we ask, also when the letters of the day are used up
    if (typeof r !== 'string' && r.status < 500 && !/^(rate_limit_exceeded|concurrent_idempotent_requests)$/.test(said?.name)) break;
  }
  mute(wrong);
  return 'failed';
}

/** Older fork callers still ask lib/mail.ts whether letters can go out; upstream moved mails to lib/letters.ts. */
export { mails };

/** Opens «Έχω κωδικό» with the code in it. Unlike the link in codes.ts it does not take the pass by itself: programs open the links of a letter before people do, and the pass would leave the cab of whoever has just paid. And what stands behind a # is sent to nobody. */
export const link = (code: string) => `${SITE}/#code=${shown(code)}`;

export type Bought = { id: string; code: string; fine: boolean; hours: number; until: Date };
const greek = (o: Intl.DateTimeFormatOptions, t: Date) => t.toLocaleString('el', { timeZone: 'Europe/Athens', ...o });

/** The letter itself. Nothing in it comes from the buyer. */
export function letter({ code, fine, hours, until }: Bought): Letter {
  const it = shown(code), to = link(code), end = `${greek({ day: 'numeric', month: 'long' }, until)}, ${greek({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, until)}`;
  const what = `${fine ? `${FINE.NAME}: ` : ''}${lasts(hours)} με κουβέντα και χωρίς ουρά${fine ? `, ${FINE.BRIEF}` : ''}.`, ends = `Ισχύει ως: ${end} (ώρα Ελλάδας).`;
  const here = 'Εκεί που πληρώσατε παίζετε ήδη και δεν χρειάζεται να κάνετε τίποτα. Ο κωδικός είναι για άλλη συσκευή, ή αν τον ξεχάσει ο browser σας.';
  const one = 'Δουλεύει σε ένα ταξί τη φορά. Αν τον δώσετε στον κουνιάδο σας, οδηγεί εκείνος.', slip = 'Η απόδειξη έρχεται χωριστά, από τη Stripe. Για ό,τι άλλο, απαντήστε σε αυτό το email.';
  return {
    subject: `Ο κωδικός σας: ${it}`,
    text: [NAME, it, `${what}\n${ends}`, here, `Ανοίξτε το παιχνίδι με τον κωδικό:\n${to}`, one, slip].join('\n\n') + '\n',
    html: sheet(`<span style="font-size:14px;font-weight:600">Ο κωδικός σας</span><br><strong style="font-size:38px;line-height:1.2;font-weight:900;white-space:nowrap">${it}</strong>`, `${para(`<strong>${what}</strong><br>${ends}`)}${para(here)}
${button(to, 'Παίξτε σε άλλη συσκευή')}
${para(one)}${para(slip, FAINT)}`),
  };
}

/** Sends the code. Whoever has paid never waits for this. Should the server stop between two tries, the letter is lost. */
export async function post(to: string | null | undefined, p: Bought, waits = AGAIN) {
  if (!mails()) return;
  try {
    const is = to ? await carry(to, `code/${p.id}`, letter(p), waits) : 'none';
    if (!to) mute('Stripe has no address');
    await count({ [`mail:${is}`]: 1 });
  } catch (e) {
    mute(why(e));
  }
}
