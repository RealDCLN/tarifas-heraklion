// The rare passengers: three made-up people whom everybody in Greece has read about. One ride in five may be one of them, each comes once to a player, and never on the first ride (rare.js).
// What they look like is in src/cab/guests.js. Each has a voice of their own, which goes by the same name as they do (lib/talk/voices.ts), and everything they say is recorded, so that it is heard without a pass too.
// It is satire of what people do in public. They are nobody in particular: no real name, no real voice, nothing about anybody's guilt, family or health, and no parties. lib/talk/roles.ts tells the live voice the same.
// No tourist is among them, so all of it is in Greek.

/**
 * person: as PEOPLE in tales.js. goes: where they go in each city, as its places.json has it. to: how they ask for one, if not like everybody. before, after: what else they say as they get in.
 * road: what they say on the way, in this order. Those with a `when` wait for their moment: a function of Fares.scene(), where turned is true just after a corner. in: only in this city.
 * ask, among those: a question with two answers, the one on key 1 first: [what the button says, what they reply]. How a driver may say it (without accents, as plain() in out.js): first, second, or yes, where the first is a yes: what else is one.
 * pays: the same, once the cab has arrived. way: once, before directions and after them, or with the arrow; whispers: how those are said. crash, here (they have arrived), bye. mum: whenever there is nothing else for it.
 * stars: always so many. tip: euros at the least. What they write at the foot of the receipt is in remarks.js.
 */
export const GUESTS = {
  frapes: {
    person: { name: 'Φραπές', about: 'a stock farmer of about sixty from a village in Crete, black shirt, crook, a magnificent moustache, holds a glass of frappé and says that it is something else', woman: false, old: true,
      facts: ['combs his moustache with a comb made of horn', 'says that rain is on its way whenever his moustache curls', 'has never been in a lift that he liked', 'greets every tree in the city, there are so few of them'] },
    goes: { athens: ['στη Βουλή', 'στο Πεδίον του Άρεως', 'στον Εθνικό Κήπο', 'στο λιμάνι του Πειραιά', 'στο Νιάρχος'], thessaloniki: ['στη ΔΕΘ', 'στο Διοικητήριο', 'στον Κήπο του Πασά'] },
    after: 'Από πού έρχομαι; Επικαλούμαι το δικαίωμα της σιωπής.',
    road: [
      'Αυτό που κρατάω; Φρέντο είναι. Φραπέ δεν ξέρω κανέναν.',
      'Πρόβατα έχω, ναι. Πόσα; Επικαλούμαι το δικαίωμα της σιωπής.',
      { ask: 'Εσείς έχετε δει ποτέ τέσσερις χιλιάδες πρόβατα μαζί;', answers: [['Ναι, βέβαια.', 'Πού; Πείτε μου, τα ψάχνω.'], ['Όχι, ποτέ.', 'Ούτε εγώ. Και είναι δικά μου.']], yes: /^(τα |εχω )?(ειδα|εχω δει|δει)( |$)/ },
      'Τα πρόβατα είναι ντροπαλά ζώα. Μόλις δουν επιτροπή, κρύβονται.',
      { says: 'Ωραίο βοσκοτόπι. Πλατεία το λέτε εσείς;', when: (c) => c.near(/Square|Syntagma|Omonia/) < 130 },
    ],
    way: ['Για τον δρόμο επικαλούμαι το δικαίωμα της σιωπής.', 'Δεν το είπα εγώ.'], whispers: true,
    crash: 'Δεν είδα τίποτα. Ούτε εσείς.',
    here: 'Εδώ είμαστε. Σταματήστε όπου δεν μας βλέπουν.',
    bye: 'Κρατήστε τα ρέστα. Κι αν σας ρωτήσουν, ξέρετε ποιο δικαίωμα έχετε.', tip: 2,
    mum: 'Επικαλούμαι το δικαίωμα της σιωπής.',
  },
  influencer: {
    person: { name: 'Ρενάτα', about: 'an influencer of twenty-eight in a pale coat with a fur collar, who films everything she does and talks to her phone more than to whoever is there', woman: true, old: false,
      facts: ['has eaten cold food since she began to photograph it', 'owns a lamp that is brighter than her flat', 'has said good morning four times today, for the light', 'practises being surprised'] },
    goes: { athens: ['στο Θησείο', 'στο Μοναστηράκι', 'στο τελεφερίκ του Λυκαβηττού', 'στην πλατεία Κολωνακίου', 'στο Μικρολίμανο', 'στη Μαρίνα Φλοίσβου', 'στη Μαρίνα Γλυφάδας'], thessaloniki: ['στον Λευκό Πύργο', 'στις Ομπρέλες, στην παραλία', 'στα Λαδάδικα', 'στα Κάστρα', 'στην Αρετσού'] },
    before: 'Γεια σας, αγάπες μου! Όχι εσείς.', to: (to) => `Εσείς, ${to}, παρακαλώ.`,
    road: [
      'Παιδιά, είμαι σε αυθεντικό ταξί. Μυρίζει κανονικά!',
      { says: 'Μπορείτε να ξαναστρίψετε; Δεν το είχα πάρει.', when: (c) => c.turned },
      'Μη μιλάτε για λίγο. Κάνω στιγμή χαλάρωσης.',
      'Είναι συνεργασία αυτό; Το ταξί εννοώ. Γιατί πρέπει να το γράψω.',
    ],
    way: ['', 'Από εκεί με παίρνει καλύτερα το φως.'],
    crash: 'Το πήρα! Το ξανακάνουμε λίγο πιο αργά;',
    here: 'Φτάσαμε! Σταματήστε όπου έχει καλό φως.',
    pays: { ask: 'Να σας πληρώσω με μετρητά ή με στόρι;', answers: [['Με μετρητά.', 'Εντάξει. Αλλά θα σας κόψω από το βίντεο.'], ['Με στόρι.', 'Σας έβαλα. Το είδαν τρεις. Ο ένας είναι η μαμά μου.']], first: /μετρητ|λεφτα|ευρω|καρτα|χρηματα/, second: /στορι|story|ινστα|βιντεο/ },
    stars: 5,
    mum: 'Αυτό θα το κόψω στο μοντάζ.',
  },
  airbnb: {
    person: { name: 'κύριος Μάκης', about: 'a man of forty-seven in a quilted gilet, sunglasses on his head and fourteen keys in his hand, who lets fourteen flats by the night and lives with his mother', woman: false, old: false,
      facts: ['knows which key is which by the sound', 'has written «ησυχία» about a flat above a bar', 'owns forty-two identical grey cushions', 'leaves a bottle of water as a welcome present, a small one'] },
    goes: { athens: ['στην Πλάκα', 'στο Κουκάκι', 'στην πλατεία Εξαρχείων', 'στην πλατεία Κυψέλης', 'στο Πασαλιμάνι', 'στο Έδεμ'], thessaloniki: ['στα Λαδάδικα', 'στη Ναυαρίνου', 'στην Αριστοτέλους', 'στο Μπιτ Παζάρ', 'στα Κάστρα', 'στη Νέα Κρήνη'] },
    after: 'Έχω τσεκ ιν σε δέκα λεπτά και δεν έχω βάλει κρεβάτι.',
    road: [
      'Υπόγειο δεν το λέμε. Το λέμε φωτεινό ημιυπόγειο με χαρακτήρα. Ο χαρακτήρας είναι η υγρασία.',
      { says: 'Θέα Ακρόπολη. Αν βγείτε, στρίψετε δεξιά και περπατήσετε είκοσι λεπτά.', in: 'athens' },
      { says: 'Θέα θάλασσα. Αν βγείτε, στρίψετε δεξιά και περπατήσετε είκοσι λεπτά.', in: 'thessaloniki' },
      { ask: 'Αυτό το ταξί πόσα άτομα κοιμίζει;', answers: [['Κανένα.', 'Κρίμα. Εγώ βλέπω στούντιο για τέσσερις.'], ['Τέσσερα.', 'Εγώ θα έγραφα έξι. Το πορτμπαγκάζ έχει ησυχία.']], first: /(^| )(καν(εναν?|ενασ)|μηδεν|δεν κοιμ\S*)( |$)/, second: /(^| )(τεσσερ\S*|τρια|τρεισ|πεντε|δυο|ενα|ενασ|εξι|[1-9])( |$)/ },
      'Αυθεντική γειτονιά. Παλιά έμενε και κόσμος.',
      'Εγώ μένω στη μάνα μου. Το δικό μου το έχει ένας Δανός ως την Κυριακή.',
    ],
    way: ['', 'Στην αγγελία γράφω ότι είναι δύο λεπτά με τα πόδια.'],
    crash: 'Μικροφθορά. Θα το γράψω ρουστίκ.',
    here: 'Εδώ είμαστε. Σταματήστε όπου βρείτε. Πάρκινγκ γράφω ότι έχει.',
    bye: 'Πέντε αστέρια εσείς, πέντε κι εγώ. Έτσι δουλεύει.', stars: 5,
    mum: 'Στείλτε μου μήνυμα στην εφαρμογή.',
  },
};
/** @type {string[]} */
export const NAMES = Object.keys(GUESTS);
/** Those of them who do not come for now, by name: ['influencer']. The others share the rides. @type {string[]} */
export const AWAY = [];
export const TAXI = 'Ταξί!'; // as they wave

const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Where to, in their own words: this is recorded once for each place. to: as in places.json, «στη Βουλή». */
export const where = (id, to) => GUESTS[id].to?.(to) ?? `${cap(to)}, παρακαλώ.`;
/** What they say as they get in. */
export const opening = (id, to) => [GUESTS[id].before, where(id, to), GUESTS[id].after].filter(Boolean).join(' ');

const both = ({ ask, answers }) => [ask, ...answers.map((a) => a[1])];
/** All that one of them says aloud, piece by piece, as it is recorded: in one city, or in all of them. */
export function lines(id, city) {
  const G = GUESTS[id], to = city ? G.goes[city] ?? [] : Object.values(G.goes).flat(), road = G.road.filter((l) => !city || !l.in || l.in === city);
  return [...new Set([TAXI, G.before, G.after, ...to.map((el) => where(id, el)), ...road.flatMap((l) => (l.ask ? both(l) : l.says ?? l)), ...G.way, G.crash, G.here, ...(G.pays ? both(G.pays) : []), G.bye, G.mum].filter(Boolean))];
}
