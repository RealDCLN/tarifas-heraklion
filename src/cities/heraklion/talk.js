// What passengers say in Heraklion and nowhere else, and who gets in. Words only: the page and the web both read it.
// A draft for now: the passengers, the places, the talks and the lines of the game in Greek and English, without
// recordings yet; no city-specific recordings are shipped for Heraklion (draft: true keeps the voice pack out of it).

/** Lines that all cities share, as they are said here (src/game/local.js). Of those the English stands here too. */
const swap = {
  'Εδώ, στην Αθήνα;': 'Εδώ, στο Ηράκλειο;',
  'Here, in Athens?': 'Here, in Heraklion?',
  'Όλοι έτσι λένε, μέχρι να πάνε στο Περιστέρι.': 'Όλοι έτσι λένε, μέχρι να πάνε στη Θέρισσο.',
  'They all say so, until they go to Peristeri.': 'They all say so, until they go to Therissos.',
};

/** Who gets in. `is`: which voice they have. The description goes to whoever writes their answers, with two of the facts, so that the same person is not the same on every ride. */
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
  // more people for each voice, so a shift does not always bring the same five
  { is: 'anna', name: 'Κατερίνα', about: 'a junior archaeologist at the Archaeological Museum, careful with facts, tired of answering the same three questions about the Minotaur',
    facts: ['has explained the Phaistos Disc to forty visitors and still cannot read it', 'walks to work through the old town and counts the cats on the way', 'her trowel is older than she is and she trusts it more', 'keeps a notebook of Minoan words that nobody agrees how to pronounce', 'her mother asks when she will find a real job', 'has a favourite fresco in the museum and greets it every morning'] },
  { is: 'anna', name: 'Άννα', about: 'a marine biology student at the university, cheerful, spends her summers counting fish and turtles along the Cretan coast',
    facts: ['is writing her thesis on the sea life of the Cretan coast', 'keeps a pair of swimming goggles in her bag all year', 'drinks her coffee cold, even in December', 'her bike has a basket and a bell that rings by itself on cobbles', 'has a map of the island on her wall with pins for every beach she has swum at', 'her grandmother sends her olive oil in old water bottles'] },
  { is: 'anna', name: 'Ειρήνη', about: 'a graphic designer who works from a small studio in the old town, independent, likes strong coffee and quiet mornings',
    facts: ['finishes every poster at the last moment and then loves it', 'her studio is up a narrow staircase and nobody finds it the first time', 'has more plants than clients some months', 'prints her own cards and leaves them on café counters', 'walks to the Lions every morning before the city wakes', 'has a cat that sleeps on the keyboard and knows not to step on it'] },
  { is: 'chrysa', name: 'κυρία Ευαγγελία', about: 'a retired seamstress from the old town, warm, keeps an eye on the whole street and remembers every wedding dress she made',
    facts: ['has sewn wedding dresses for three generations of the same family', 'keeps her buttons in biscuit tins sorted by colour', 'sends her neighbours a plate of food every time she cooks', 'has a balcony full of basil and one very old lemon tree', 'knows which street cat belongs to which house', 'was once on television for two seconds during a parade'] },
  { is: 'chrysa', name: 'κυρία Μαργαρίτα', about: 'a retired nurse who worked for years at the hospitals of Heraklion, kind but direct, gives advice nobody asked for',
    facts: ['can tell if you have not slept just by looking at you', 'keeps a thermometer and a packet of biscuits in her bag', 'her daughter is a doctor and still gets scolded by her', 'has walked along the walls every morning since she retired', 'puts a sprig of oregano in her pocket', 'has a small icon of Agios Minas by the door'] },
  { is: 'chrysa', name: 'κυρία Πόπη', about: 'keeps a small grocery shop in a neighbourhood outside the walls, talks to everybody, remembers what each family buys',
    facts: ['knows before anyone else when somebody in the street is engaged', 'keeps the best tomatoes under the counter for her regulars', 'her shop smells of herbs, soap and fresh bread', 'has a stool by the door for whoever wants to sit and chat', 'has sold the same brand of olive oil for thirty years', 'writes orders on the back of old calendars'] },
  { is: 'stavros', name: 'Μανώλης', about: 'a young fisherman from the harbour, cheerful, smells of the sea and knows the weather by the wind',
    facts: ['mends nets on the quay before the sun is up', 'has a boat older than his father and trusts it anyway', 'says the best fish is the one you catch yourself', 'drinks his coffee in three minutes and his raki in ten', 'has a small scar on his thumb from a fish hook and a story for it', 'plays the lyra badly but with great enthusiasm'] },
  { is: 'stavros', name: 'Δημήτρης', about: 'a student at the Hellenic Mediterranean University, friendly, always carrying a laptop and a charger with no cable',
    facts: ['has a laptop with three stickers and one broken corner', 'is building a small robot for his final project', 'eats at the same grill after every exam', 'shares a flat with two friends and they all avoid the dishes', 'rides a scooter and swears he drives carefully', 'calls his grandmother every Sunday and lies about sleeping enough'] },
  { is: 'stavros', name: 'Πέτρος', about: 'works as a waiter at a café on Eleftherias Square, funny, knows half the city by their coffee order',
    facts: ['remembers every regular by their order, not their name', 'counts the cruise ships from the café terrace', 'has a trick with a lighter that nobody asked to see', 'wants to open his own small café one day', 'is always the one who takes the group photo at tavernas', 'keeps a spare shirt at work because of the coffee machine'] },
  { is: 'miltiadis', name: 'κύριος Σήφης', about: 'a retired olive grower from a village near Heraklion, quiet, proud of his trees and his raki',
    facts: ['has forty olive trees and knows each one by its shape', 'makes his own raki in the autumn and gives it to anyone who visits', 'comes to town once a week for the market and the doctor', 'thinks the best oil needs nothing but good olives and patience', 'wears the same faded cap for years and says it is lucky', 'passed his driving licence at sixty and has never had a scratch'] },
  { is: 'miltiadis', name: 'κύριος Αντώνης', about: 'a retired mechanic who had a garage near the port, practical, complains about new cars and misses old engines',
    facts: ['can tell what is wrong with a car by the sound it makes', 'kept a drawer of old bolts for forty years and still uses them', 'has a small boat he paints every spring but rarely sails', 'drinks his coffee with a spoon and half a packet of sugar', 'says they do not build engines like they used to', 'has a grandson who wants to teach him to use a tablet'] },
  { is: 'miltiadis', name: 'κύριος Γιάννης', about: 'a retired beekeeper from the hills near Heraklion, patient, speaks slowly and loves the smell of thyme',
    facts: ['has hives in the hills and says thyme makes the best honey', 'has been stung so many times that he hardly notices any more', 'carries a jar of honey to every house he visits', 'talks to his bees as if they were his neighbours', 'drinks warm milk with honey before bed every night', 'comes to Heraklion only for the market, the doctor and his grandchildren'] },
  { is: 'sloane', name: 'Megan', about: 'a graphic designer from Manchester on a week in Heraklion, cheerful and curious, came for the history and stayed for the food',
    facts: ['has taken two hundred photos of the same Venetian wall', 'tried raki on an empty stomach and has strong opinions about it', 'keeps a list of every beach she wants to see', 'her hotel has a rooftop and she has not been up yet', 'has learned three Greek words and uses them all on every waiter', 'bought a jar of honey at the market and wrapped it in three jumpers'] },
  { is: 'sloane', name: 'Hannah', about: 'an archaeology student from Cambridge on a dig near Knossos, polite, excited about everything and sunburned on her shoulders',
    facts: ['spent all morning brushing one square metre of soil with a small brush', 'has found three stones she is sure are ancient and one that is clearly a tile', 'writes postcards to her parents from a café near the Lions', 'has a water bottle, a straw hat and a notebook in her bag', 'has eaten more souvlaki in a week than in her whole life before', 'keeps a list of Minoan pottery shapes and draws them at breakfast'] },
  { is: 'sloane', name: 'Lucy', about: 'a nurse from Dublin visiting her sister who works on a cruise ship, chatty, always late and always cheerful',
    facts: ['is visiting her sister who works on a cruise ship docked at the port', 'bought a bottle of olive oil as a present and now it is all over her suitcase', 'asks every driver where the best souvlaki is and writes it down', 'has already bought a Cretan blanket and a bag of herbs', 'keeps a pair of sandals in her bag for when her feet give up', 'sends a voice message to her mother every time she eats something new'] },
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

/** What passengers talk about, on top of TALKS and TOURIST in src/game/chat.js. near: an English name from the map's places or doors.js, and within how many metres. when: rain, night, morning or a test of the scene. */
const talks = [
  // ---- talk of the city, whatever the route
  { id: 'hr-voak', say: [['Στον ΒΟΑΚ πάλι μποτιλιάρισμα. Τα καλοκαίρια ο δρόμος γίνεται πάρκινγκ.', 'The VOAK is jammed again. In summer the road turns into a car park.'], ['Αν έχεις να προλάβεις πλοίο, φύγε νωρίτερα.', 'If you have a ferry to catch, leave earlier.']] },
  { id: 'hr-port', say: [['Το λιμάνι εδώ είναι δίπλα στην πόλη. Βγαίνεις από το πλοίο και είσαι στο κέντρο.', 'The port here is right next to the city. You step off the ship and you are in the centre.'], ['Τα βράδια φεύγουν τα μεγάλα πλοία για Πειραιά. Το καλοκαίρι έχει και για τις Κυκλάδες.', 'In the evening the big ships leave for Piraeus. In summer there are ferries to the Cyclades too.']] },
  { id: 'hr-airport', say: [['Το αεροδρόμιο είναι σχεδόν μέσα στην πόλη. Τα αεροπλάνα τα βλέπεις να κατεβαίνουν πάνω από τις στέγες.', 'The airport is almost inside the city. You see the planes coming down over the roofs.'], ['Λένε πως το καινούργιο θα γίνει στο Καστέλι.', 'They say the new one will be built at Kastelli.']] },
  { id: 'hr-cruise', say: [['Όταν πιάνει κρουαζιερόπλοιο, το λιμάνι και τα Λιοντάρια γεμίζουν κόσμο.', 'When a cruise ship docks, the port and the Lions fill up with people.'], ['Οι περισσότεροι θέλουν Κνωσό και μουσείο, και μετά ένα σουβλάκι.', 'Most of them want Knossos and the museum, and then a souvlaki.']] },
  { id: 'hr-knossos', say: [['Η Κνωσός είναι λίγα χιλιόμετρα νότια. Ο Μινώταυρος, ο λαβύρινθος, όλα εκεί.', 'Knossos is a few kilometres south. The Minotaur, the labyrinth, all of it is there.'], ['Κάθε φορά που περνάω, σκέφτομαι πώς έχτισαν τέτοια πράγματα τόσα χρόνια πριν.', 'Every time I pass, I wonder how they built such things so many years ago.']] },
  { id: 'hr-raki', say: [['Άλλοι λένε ρακή, άλλοι τσικουδιά. Το ίδιο ποτό είναι, από στέμφυλα.', 'Some say raki, some say tsikoudia. It is the same drink, made from grape pomace.'], ['Ένα ποτηράκι μετά το φαΐ, και όλα φαίνονται καλύτερα.', 'One little glass after the meal, and everything looks better.']] },
  { id: 'hr-diet', say: [['Εδώ το λάδι δεν είναι καρύκευμα, είναι τρόπος ζωής.', 'Here olive oil is not a condiment, it is a way of life.'], ['Χόρτα, όσπρια, ψωμί, τυρί και λίγο κρασί. Αυτή είναι η κρητική διατροφή.', 'Greens, legumes, bread, cheese and a little wine. That is the Cretan diet.']] },
  { id: 'hr-bougatsa', when: 'morning', say: [['Πρωί στο Ηράκλειο σημαίνει μπουγάτσα. Κρέμα ή τυρί;', 'Morning in Heraklion means bougatsa. Cream or cheese?']], ask: [
    [['Κρέμα.', 'Cream.'], [['Κι εγώ κρέμα. Μη το πείτε σε κανέναν.', 'Cream for me too. Do not tell anyone.']], 1],
    [['Τυρί.', 'Cheese.'], [['Με μυζήθρα; Καλή επιλογή.', 'With myzithra? Good choice.']], 1]] },
  { id: 'hr-ofi', say: [['Ο ΟΦΗ είναι η ομάδα της πόλης. Παίζει στο γήπεδο «Γεντί Κουλέ», μέσα στη γειτονιά.', 'OFI is the city’s team. They play at Genti Koule stadium, right in the neighbourhood.'], ['Τις Κυριακές που παίζει, το κέντρο γεμίζει φανέλες.', 'On Sundays when they play, the centre fills with shirts.']] },
  { id: 'hr-university', say: [['Το Πανεπιστήμιο Κρήτης και το FORTH είναι στις Βούτες, δίπλα στο ΠΑΓΝΗ.', 'The University of Crete and FORTH are at Voutes, next to PAGNI hospital.'], ['Φοιτητές από όλη την Ελλάδα, και πολλοί μένουν εδώ και μετά το πτυχίο.', 'Students from all over Greece, and many stay here even after graduating.']] },
  { id: 'hr-meltemi', say: [['Το καλοκαίρι το μελτέμι φυσάει από βόρεια και η θάλασσα αγριεύει.', 'In summer the meltemi blows from the north and the sea gets rough.'], ['Με νοτιά πάλι φέρνει ζέστη και σκόνη από την Αφρική.', 'With a southerly wind it brings heat and dust from Africa again.']] },
  { id: 'hr-parking', say: [['Μέσα στα τείχη οι δρόμοι είναι στενοί. Ή παρκάρεις όπου βρεις ή το αφήνεις λίγο πιο έξω και περπατάς.', 'Inside the walls the streets are narrow. Either you park wherever you find a spot, or you leave the car a bit further out and walk.'], ['Έτσι κι αλλιώς, στο κέντρο με τα πόδια φτάνεις πιο γρήγορα.', 'In any case, you get around the centre faster on foot.']] },
  { id: 'hr-souvlaki', say: [['Στο Ηράκλειο το σουβλάκι το τρως και μετά τα μεσάνυχτα. Τότε έχει την καλύτερη γεύση.', 'In Heraklion you eat souvlaki after midnight too. That is when it tastes best.']] },
  { id: 'hr-old-town', say: [['Το κέντρο του Ηρακλείου περπατιέται. Από τα Λιοντάρια ως τις Κούλες κάνεις δέκα λεπτά με τα πόδια.', 'Heraklion’s centre is made for walking. From the Lions to Koules it takes ten minutes on foot.'], ['Όσο για το αυτοκίνητο, καλύτερα να το αφήσετε κάπου έξω από τα τείχη.', 'As for the car, better to leave it somewhere outside the walls.']] },
  { id: 'hr-hospitality', say: [['Ο Κρητικός θα σου βάλει να φας ακόμα κι αν δεν πεινάς. Μη λες όχι, θα στενοχωρηθεί.', 'A Cretan will feed you even if you are not hungry. Do not say no, it will upset him.'], ['Και στο τέλος θα σου φέρει και ένα ποτηράκι ρακή.', 'And at the end he will bring you a little glass of raki too.']] },
  // ---- by time and weather
  { id: 'hr-rain', when: 'rain', say: [['Στην Κρήτη τη βροχή την έχουμε ανάγκη. Όταν όμως πέφτει όλη μαζί, οι δρόμοι γεμίζουν νερά.', 'In Crete we need the rain. But when it falls all at once, the streets fill with water.'], ['Σήμερα δρόμοι με προσοχή και λίγη υπομονή.', 'Today, careful driving and a little patience.']] },
  { id: 'hr-night', when: 'night', say: [['Τέτοια ώρα το ενετικό λιμάνι είναι όμορφο. Οι Κούλες φωτισμένες, η θάλασσα ήσυχη.', 'At this hour the Venetian Harbour is beautiful. Koules lit up, the sea calm.']] },
  { id: 'hr-heat', when: (c) => c.hot && c.rain < 0.05, say: [['Κρητικό καλοκαίρι: λιακάδα, αεράκι και ζέστη που σε κάνει να ψάχνεις σκιά.', 'Cretan summer: sunshine, a little breeze and heat that makes you look for shade.'], ['Καλά που έχει δροσιά εδώ μέσα.', 'Good thing it is cool in here.']] },
  // ---- when passing a place everybody knows
  { id: 'hr-n-knossos', near: ['Knossos', 550], say: [['Αυτός είναι ο δρόμος για την Κνωσό. Κάθε τουρίστας θέλει να δει τον λαβύρινθο του Μινώταυρου.', 'This is the road to Knossos. Every visitor wants to see the Minotaur’s labyrinth.'], ['Οι Μινωίτες είχαν αποχετεύσεις αιώνες πριν από εμάς. Εμείς ακόμα διορθώνουμε τα φρεάτια.', 'The Minoans had drains centuries before us. We are still fixing our manholes.']] },
  { id: 'hr-n-lions', near: ['the Morosini Fountain', 240], say: [['Στα Λιοντάρια δίνει ραντεβού όλη η πόλη. Το σιντριβάνι είναι από τα χρόνια των Ενετών.', 'The whole city meets at the Lions. The fountain is from Venetian times.'], ['Άμα δεν βρεις τον άλλο εκεί, φταίει η τύχη.', 'If you cannot find the other person there, blame luck.']] },
  { id: 'hr-n-museum', near: ['the Archaeological Museum', 240], say: [['Στο Αρχαιολογικό Μουσείο φυλάνε τον μινωικό πολιτισμό. Ο Δίσκος της Φαιστού είναι μέσα.', 'The Archaeological Museum keeps the Minoan civilisation. The Phaistos Disc is inside.'], ['Βγαίνεις από εκεί και σε πιάνει δέος, και λίγη τύψη που δεν θυμάσαι ιστορία.', 'You come out in awe, and a little guilty that you do not remember any history.']] },
  { id: 'hr-n-market', near: ['the Central Market', 220], say: [['Η Κεντρική Αγορά είναι στην οδό 1866. Ψάρια, τυριά, μέλι, ρακή, απ’ όλα έχει ο μπαξές.', 'The Central Market is on 1866 Street. Fish, cheese, honey, raki, it has the lot.'], ['Πάρε ένα κομμάτι τυρί και λίγο μέλι, δεν θα το μετανιώσεις.', 'Buy a piece of cheese and a little honey, you will not regret it.']] },
  { id: 'hr-n-walls', near: ['the Venetian Walls', 300], say: [['Τα Ενετικά Τείχη ζώνουν όλη την παλιά πόλη. Τα έχτισαν οι Ενετοί και στέκουν ακόμα.', 'The Venetian Walls ring the whole old town. The Venetians built them and they still stand.'], ['Το βράδυ γίνονται το πιο ωραίο σημείο για βόλτα.', 'In the evening they become the nicest place for a walk.']] },
  { id: 'hr-n-loggia', near: ['the Venetian Loggia', 180], say: [['Η Λότζια είναι από τα πιο όμορφα ενετικά κτίρια της πόλης. Στα χρόνια των Ενετών ήταν το αρχονταρίκι τους.', 'The Loggia is one of the most beautiful Venetian buildings in the city. In Venetian times it was their meeting hall.'], ['Σήμερα τη βλέπεις περνώντας για την αγορά.', 'Today you see it as you walk through to the market.']] },
  { id: 'hr-n-harbour', near: ['the Venetian Harbour', 200], say: [['Το ενετικό λιμάνι είναι η καρδιά της πόλης. Τα βράδια γεμίζει τραπέζια και φώτα.', 'The Venetian Harbour is the heart of the city. In the evenings it fills with tables and lights.'], ['Στην είσοδο δεσπόζουν οι Κούλες, και δίπλα είναι τα Ενετικά Νεώρια.', 'At the entrance stands Koules Fortress, and next to it are the Venetian Shipyards.']] },
  { id: 'hr-n-koules', near: ['Koules Fortress', 200], say: [['Οι Κούλες φυλάνε το λιμάνι από τα χρόνια των Ενετών. Πέτρα πάνω στην πέτρα, και η θάλασσα γύρω.', 'Koules has guarded the harbour since Venetian times. Stone on stone, with the sea all around.'], ['Το βράδυ, με τα φώτα, είναι η πιο ωραία φωτογραφία της πόλης.', 'At night, lit up, it is the best photograph in the city.']] },
  { id: 'hr-n-minas', near: ['Agios Minas Cathedral', 200], say: [['Ο Άγιος Μηνάς είναι ο πολιούχος του Ηρακλείου. Η μεγάλη εκκλησία δεσπόζει στο κέντρο.', 'Agios Minas is the patron saint of Heraklion. The great cathedral stands over the centre.'], ['Στις 11 Νοεμβρίου γιορτάζει όλη η πόλη.', 'On 11 November the whole city celebrates.']] },
  { id: 'hr-n-eleftherias', near: ['Eleftherias Square', 200], say: [['Η Πλατεία Ελευθερίας είναι το πέρασμα από το λιμάνι στην πόλη.', 'Eleftherias Square is the gateway from the port into the city.'], ['Εδώ βγαίνει ο κόσμος για καφέ και βόλτα, ειδικά τα βράδια.', 'This is where people come for coffee and a walk, especially in the evening.']] },
  { id: 'hr-n-neoria', near: ['the Venetian Shipyards', 220], say: [['Τα Ενετικά Νεώρια ήταν τα καρνάγια της πόλης στα χρόνια των Ενετών. Εδώ επισκεύαζαν τα καράβια τους.', 'The Venetian Shipyards were the city’s boatyards in Venetian times. Here they repaired their ships.'], ['Στέκουν ακόμα δίπλα στο νερό, και θυμίζουν άλλες εποχές.', 'They still stand by the water, recalling other times.']] },
  { id: 'hr-n-kazantzakis', near: ['the grave of Nikos Kazantzakis', 260], say: [['Ο Νίκος Καζαντζάκης είναι θαμμένος στον Μαρτινέγκο, πάνω στα τείχη.', 'Nikos Kazantzakis is buried at Martinengo, on the walls.'], ['Στην πλάκα γράφει: «Δεν ελπίζω τίποτα, δεν φοβούμαι τίποτα, είμαι λεύτερος».', 'On the stone it says: “I hope for nothing, I fear nothing, I am free.”']] },
];
const tourist = [
  { id: 'hr-t1', say: [['Πάμε αύριο στην Κνωσό. Εκεί ήταν στ’ αλήθεια ο Μινώταυρος;', 'We are going to Knossos tomorrow. Was the Minotaur really there?']], ask: [
    [['Λένε πως ναι. Στον λαβύρινθο.', 'They say so. In the labyrinth.'], [['Ελπίζω να βρούμε την έξοδο.', 'I hope we find the way out.']], 1],
    [['Όχι, εκεί ήταν το γραφείο του.', 'No, that was his office.'], [['Χα! Τότε μάλλον τον ξέρετε.', 'Ha! Then you must have known him.']], 1]] },
  { id: 'hr-t2', say: [['Είδα τον Δίσκο της Φαιστού στο μουσείο. Κανείς δεν τον έχει διαβάσει ακόμα;', 'I saw the Phaistos Disc in the museum. Nobody has read it yet?']], ask: [
    [['Όχι ακόμα. Είναι ακόμα μυστήριο.', 'Not yet. It is still a mystery.'], [['Κι όμως, είναι τόσο διάσημος.', 'And yet it is so famous.']], 1],
    [['Εγώ τον διαβάζω κάθε βράδυ.', 'I read it every night.'], [['Χα! Να σας φέρω κι άλλους να μεταφράσετε.', 'Ha! I will bring you more to translate.']], 1]] },
  { id: 'hr-t3', say: [['Χθες το βράδυ φάγαμε στο ενετικό λιμάνι. Όλα ήταν υπέροχα.', 'Last night we ate at the Venetian Harbour. Everything was wonderful.'], ['Και στο τέλος μας κέρασαν ένα ποτηράκι ρακή.', 'And at the end they treated us to a little glass of raki.']] },
  { id: 'hr-t4', say: [['Αύριο λέμε για παραλία. Αμμουδάρα ή Καρτερός;', 'Tomorrow we are thinking of the beach. Ammoudara or Karteros?']], ask: [
    [['Αμμουδάρα. Μεγάλη αμμουδιά, και δίπλα στην πόλη.', 'Ammoudara. Long sandy beach, and close to the city.'], [['Τέλεια. Και μετά πάμε για ψάρι;', 'Perfect. And afterwards we go for fish?']], 1],
    [['Καρτερός. Και μετά μπορείτε να συνεχίσετε προς Μάλια.', 'Karteros. And afterwards you can go on towards Malia.'], [['Ωραία. Φαίνεται να ξέρετε τα κατατόπια.', 'Nice. You seem to know the place.']], 0]] },
  { id: 'hr-t5', say: [['Φτάσαμε με το κρουαζιερόπλοιο και έχουμε λίγες ώρες. Τι προλαβαίνουμε;', 'We arrived on a cruise ship and only have a few hours. What can we fit in?']], ask: [
    [['Μουσείο και βόλτα στο ενετικό λιμάνι. Προλαβαίνετε άνετα.', 'The museum and a walk around the Venetian Harbour. You can easily fit those in.'], [['Τέλεια, ξεκινάμε από το μουσείο.', 'Great, we start with the museum.']], 1],
    [['Κνωσό και μετά σουβλάκι. Τα υπόλοιπα στην επόμενη επίσκεψη.', 'Knossos and then a souvlaki. The rest on your next visit.'], [['Χαχα, καλή ιδέα. Πάμε Κνωσό.', 'Haha, good idea. Let us go to Knossos.']], 1]] },
];
/** The same lines when a woman says them. */
const hers = {};

/** On the receipt, instead of the shared ones of the same kind. */
const remarks = {
  tour: ['Είδα όλο το Ηράκλειο. Δεν το είχα ζητήσει.', 'Στην Κνωσό δεν πήγαμε. Παντού αλλού, ναι.'],
  bump: ['Μικροζημιές. Για την Καλοκαιρινού το λες και προσοχή.', 'Κάτι χτυπήσαμε. Δεν κατεβήκαμε να δούμε.'],
};

/** What the last rank knows. */
const ranks = { any: 'Όποια διεύθυνση θέλετε στο Ηράκλειο' };
/** What passengers say to the smell of a souvlaki, as REMARKS in src/game/souvlaki.js (merged with the shared ones by id), and what the one at the grill says of his own. */
const snack = {
  say: {
    souvlaki_sold: ['Ρίγανη και λεμόνι. Καλή όρεξη.'],
  },
  remarks: [
    { id: 'pine', if: (is) => is.tree, mood: 1, say: ['Πεύκο και σουβλάκι. Σαν εκδρομή στον Καρτερό.', 'Pine and souvlaki. Like an outing to Karteros.'] },
    { id: 'kritiko', say: ['Μυρίζει σουβλάκι. Κρητικό, με ρίγανη πάνω.', 'It smells of souvlaki. Cretan, with oregano on top.'] },
    { id: 'raki', say: ['Σουβλάκι και μετά ένα ποτηράκι τσικουδιά. Έτσι κλείνει η βραδιά.', 'Souvlaki and then a little glass of tsikoudia. That is how the evening ends.'] },
  ],
};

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

export default { draft: true, swap, prompt, people, dealers, openers, openersEn, talks, tourist, hers, remarks, ranks, snack, radio };
