// What passengers say in Heraklion and nowhere else, and who gets in. Words only: the page and the web both read it.
// A draft for now: the people, the places and the openers of the game in Greek, without recordings yet; no city-specific
// recordings or conversation prompts are shipped for Heraklion (draft: true keeps the voice pack out of it).

/** Who gets in. At least one for each voice, with a few things to tell about themselves (each fact at most 120 letters). */
const people = [
  { is: 'anna', name: 'Μαρία', about: 'a young architect from Heraklion, dry, likes precise directions and complains about the traffic on the ring road',
    facts: ['is drawing a house in Knossos that the client wants in Venetian style', 'her office is above a bakery and she can smell the fresh bread all morning', 'has a bicycle she only rides down the hill, never up', 'her grandmother still calls her by her childhood nickname', 'met a tourist at the port who asked if the palace was within walking distance', 'keeps a notebook of every street she has walked in the old town'] },
  { is: 'chrysa', name: 'Ελένη', about: 'a retired schoolteacher, warm, strict about grammar, knows every corner of the old town',
    facts: ['taught Greek for thirty years in Nea Alikarnassos', 'buys her vegetables at the Thursday market on Omalos square', 'has a lemon tree in a pot that gives fruit all year', 'is taking a pot of stuffed vine leaves to her sister in Therissos', 'corrects the spelling on shop signs as she walks past', 'keeps old photographs of the Venetian harbour in a biscuit tin'] },
  { is: 'stavros', name: 'Γιώργος', about: 'a young man who works at the port, tired after a night shift, easy-going and a bit sarcastic',
    facts: ['loads and unloads ferries that go to Santorini and Piraeus', 'his shift ends at six in the morning and he catches this cab to sleep', 'has a cousin in Athens who says Heraklion is a big village', 'keeps his work gloves on the dashboard when he drives his own car', 'plays football on Sundays in the stadium on the west side', 'knows which kiosk stays open all night near the harbour'] },
  { is: 'miltiadis', name: 'Νίκος', about: 'a retired seaman, a man of few words who has seen many ports and is not easily impressed',
    facts: ['sailed for thirty years on ships from Heraklion to Piraeus and the islands', 'has a house near the sea in Karteros and fixes its roof every summer', 'does not trust GPS and says a good sailor knows the stars', 'keeps a small wooden boat he takes out when the weather allows', 'buys his coffee at the same kiosk by the Venetian harbour every morning', 'has a brother in Rethymno whom he visits once a month by bus'] },
  { is: 'sloane', name: 'Sophie', about: 'on holiday from Bristol, curious, has read about Knossos and the Minotaur and wants to see everything',
    facts: ['has taken three hundred photographs of the same harbour wall', 'bought a bag of honey and olives at the market and cannot close her backpack', 'her hotel is in the old town with stairs and no lift', 'was told the palace is fifteen minutes away and is beginning to doubt it', 'has tried raki for the first time and liked it more than she expected', 'wrote a postcard to her mother with a picture of the fortress and forgot to post it'] },
];

/** Who has a GPS to sell (src/game/dealer.js): one for each voice. */
const dealers = [
  { is: 'stavros', name: 'Γιώργος', about: 'sells phones and small gadgets out of a sports bag near the harbour, friendly, always about to leave, never says where anything comes from',
    facts: ['says all of it fell off a ferry, then that he is joking', 'gives a guarantee until the end of the street', 'has three phones and answers none of them', 'knows every shortcut in the old town and sells GPS', 'once sold a tourist his own map'] },
  { is: 'miltiadis', name: 'Νίκος', about: 'an elderly dealer in everything second hand near the market, slow and dignified, describes a cheap GPS as if it were an antique',
    facts: ['calls everything he sells a rare piece from the old port', 'had a shop until the rent went up, now the shop is his bag', 'does not haggle, he says it tires him', 'has never used a GPS and asks at kiosks', 'keeps his money in a book about ancient Crete'] },
  { is: 'anna', name: 'Μαρία', about: 'sells gadgets that arrive in big boxes from a cousin in Athens, quick, businesslike, talks in special offers',
    facts: ['her cousin has never explained what he does', 'sold twelve air fryers in her own block of flats', 'calls it a start-up whenever her mother asks', 'still gets lost in the old town without a GPS', 'takes cards too, she says, though the machine is usually charging'] },
  { is: 'chrysa', name: 'Ελένη', about: 'an elderly lady who sells what her nephew leaves in her flat, polite, unhurried, impossible to refuse',
    facts: ['the nephew is in imports, more she does not ask', 'offers a spoon of honey with every purchase', 'has a price list written behind an icon', 'thinks the woman in the GPS is a real person and pities her', 'was a cashier for thirty years and counts faster than anybody'] },
];

/** What opens a conversation, on top of OPENERS and OPENERS_EN in src/game/tales.js. Empty for now: the shared ones stand. */
const openers = [], openersEn = [];
/** What passengers talk about, on top of TALKS and TOURIST in src/game/chat.js. Empty for now: the shared ones stand. */
const talks = [], tourist = [];
/** The same lines when a woman says them. */
const hers = {};

/** What the last rank knows. */
const ranks = { any: 'Πρωτάρης' };
/** What passengers say to the smell of a souvlaki, as REMARKS in src/game/souvlaki.js. */
const snack = { say: {}, remarks: [] };
/** The car's radio: stations of Heraklion, with their FM frequency and an HTTPS MP3 stream (all checked live on 26 Dec 2026: HTTP 200, audio/mpeg, plain HTMLAudioElement with no CORS need). ΚΑΣΕΤΑ is the cassette every city has (STATE in src/game/audio.js). */
const radio = [
  { name: 'FLASH ΚΡΗΤΗΣ', fm: '95.8', url: 'https://play.streams.gr/ic/flashkritis/stream' }, // flash958.gr
  { name: 'DERTI', fm: '107.7', url: 'https://i5.streams.ovh:2200/sc/web101/stream' }, // derti1077.gr
  { name: 'SFERA', fm: '98.7', url: 'https://i5.streams.ovh:2200/ssl/web100?mp=/stream' },
  { name: 'ΚΡΗΤΗ FM', fm: '101', url: 'https://i9.streams.ovh:2200/sc/kritifm1003/stream' }, // kritifm.gr, «ΚΡΗΤΗ FM 101 & 98,9»
  { name: 'ΜΟΥΣΙΚΟ ΚΑΝΑΛΙ', fm: '105.1', url: 'https://stream1.mousikokanali.gr/mc' }, // mousikokanali.gr
  { name: 'LOVE RADIO', fm: '102.8', url: 'https://netradio.live24.gr/loveradio-her2' }, // love1028.gr
  { name: 'ΡΑΔΙΟ ΑΝΑΜΝΗΣΗ', fm: '91', url: 'https://netradio.live24.gr/radioanamnisi910' }, // radioanamnisi.com
  { name: 'ATHLETIC RADIO', fm: '104.2', url: 'https://i5.streams.ovh:2200/ssl/web300?mp=/stream' }, // ΣΠΟΡ FM Ηρακλείου
  { name: 'KISS FM ΚΡΗΤΗΣ', fm: '96.1', url: 'https://antares.dribbcast.com/proxy/kiss961?mp=/stream' },
  { name: 'CRETAONE', fm: '102.3', url: 'https://netradio.live24.gr/radio1023crete?1600.mp3' }, // cretaone.gr
  { name: 'ALPHA NEWS', fm: '106.2', url: 'https://antares.dribbcast.com/proxy/alpha1062?mp=/stream' }, // alpha1062.gr
  { name: 'ΕΡΤ ΗΡΑΚΛΕΙΟ', fm: '97.5', url: 'https://radiostreaming.ert.gr/ert-heraklio' }, // official ERT stream, also 105.6
  'ΚΑΣΕΤΑ',
];

/** For those who write what passengers say while they talk (lib/talk/ask.ts). */
const prompt = { name: 'Heraklion', a: 'a Heraklion' };

export default { draft: true, prompt, people, dealers, openers, openersEn, talks, tourist, hers, ranks, snack, radio };
