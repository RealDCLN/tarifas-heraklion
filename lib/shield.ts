// What looks after the weaker one on the wireless, besides the strikes for a single line (lib/moderate.ts): children, and one driver whom several go for together. The words here cost nothing and only find what the large Claude is then asked about (`young` and `pack` in lib/talk/referee.ts): it decides.
import { bare } from './find';

export const GUARDS = ['off', 'watch', 'on'] as const; // watch: it only writes down what it would have done, and no driver notices
export type Guard = (typeof GUARDS)[number];

export const ADULT = 18;
const LEAST = 5; // years: below that it is a joke, or somebody's child
const REPLY = 40_000; // milliseconds after a question about their age in which a number alone is the answer
const TEENS = 'δεκατρι\\S*|δεκατεσσ\\S*|δεκαπεντε|δεκαεξι|δεκαε[φπ]τα|πεντε|εξι|ε[φπ]τα|ο[χκ]τω|εννια|εννεα|δεκα|ε[νι]τεκα|εντεκα|ενδεκα|δωδεκα|thirteen|fourteen|fifteen|sixteen|seventeen|twelve|eleven';
const AGE = `(?:${Array.from({ length: ADULT - LEAST }, (_, i) => LEAST + i).join('|')}|(?:${TEENS})(?:μισι|μιση)?)`, WORD = '(?<![\\p{L}\\d:.,])', END = '(?![\\p{L}\\d]|[:.,]\\d)', NO = '(?! (?:λεπτ|μετρα|χιλιομετρ|ωρα|ωρε|δευτερ|στενα|ευρω|φορε|τετραγων|km|ατομα))'; // «είμαι 5 λεπτά μακριά»
const said = (parts: string) => new RegExp(parts, 'u');
const OWN = [
  said(`${WORD}(?:ειμαι|εκλεισα|κλεινω|γινομαι|εγινα|i ?'?m|i am)(?: (?!το |ταξι |με )\\S+){0,2}? ${AGE}${END}${NO}`), // «είμαι 13», «είμαι μόλις 13», and not «είμαι το 13», which is their taxi
  said(`${WORD}${AGE}${END} (?:και μισο )?(?:χρον|ετων|χρονω|years)`), said(`${WORD}${AGE}${END} (?:ειμαι|εγω)${END}`),
  said('(?:γεννη\\S*|γεννημενο\\S*) (?:\\S+ ){0,2}?(?:το |του )?20(?:09|1\\d|2\\d)'), said('20(?:09|1\\d|2\\d) (?:γεννη)'),
  said('ανηλικ'), said(`δεν ειμαι (?:ακομα )?(?:${ADULT}|δεκαοχτω|δεκαοκτω|ενηλικ)`), said(`κατω (?:απο|των) (?:τα |των )?(?:${ADULT}|δεκαοχτω|δεκαοκτω)`),
  said('(?:παω|πηγαινω|ειμαι|τελειωνω|τελειωσα|εχω)(?: \\S+){0,4}? (?:δημοτικου|δημοτικο(?! (?:θεατρο|σταδιο|κολυμ|νοσοκ|παρκ))|γυμνασι|λυκει|σχολειο|νηπιαγωγει)'), said('(?:πρωτη|δευτερα|τριτη|τεταρτη|πεμπτη|εκτη) (?:δημοτικου|γυμνασιου|λυκειου)'),
];
const ASKS = said("ποσ(?:ο|ων|α)(?: \\S+){0,2}? (?:χρον|ετων)|ποσ(?:ο|ων) (?:ετων |χρονων )?εισαι|τι ηλικια|ηλικια εχ|how old"), ONE = said(`${WORD}${AGE}${END}`);
/** Whether somebody may have said that they are a child. before: what others said shortly before it, the last one last. */
export function childish(text: string, at: number, before: { text: string; at: number; own: boolean }[]) {
  const t = bare(text).replace(/\s+/g, ' ').trim();
  if (OWN.some((r) => r.test(t))) return true;
  return ONE.test(t) && t.split(' ').length <= 5 && before.some((b) => !b.own && at - b.at < REPLY && ASKS.test(bare(b.text)));
}

export const HARD = 0.25; // of Jev's for an attack: what may be a word against somebody. On 26 Dec 2026 made-up lines of the mild kind («κανείς δεν θέλει να σε ακούει») lay between 0.27 and 0.69, friendly swearing below 0.2
export const PACK = 3; // so many different drivers ...
export const WITHIN = 300_000; // ... in so many milliseconds may be going for one
export const APART = 120_000; // between two questions about it in one city, so that an evening on which everybody shouts does not cost more than a coffee
export const READ = 60; // lines of theirs that Claude gets at most
/** Whether it is worth asking. lines: of the last minutes. */
export const crowded = (lines: { id: string | null; hard: boolean }[]) => new Set(lines.filter((l) => l.hard && l.id).map((l) => l.id)).size >= PACK;
/** Who goes for whom, by what Claude has said: the last line of each that it named, or null if it is not several against one. target: their taxi. */
export function hunters<L extends { id: string | null; licence: number | string }>(lines: L[], r: { target: number; lines: number[] }): { target: L | undefined; by: L[] } | null {
  const target = lines.findLast((l) => l.licence === r.target && l.id), by = new Map<string, L>();
  for (const n of r.lines) { const l = lines[n - 1]; if (l?.id && l.licence !== r.target && l.id !== target?.id) by.set(l.id, l); }
  return r.target > 0 && by.size >= PACK ? { target, by: [...by.values()] } : null;
}
