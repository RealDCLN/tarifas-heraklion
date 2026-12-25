// Heraklion, for the tools that make its map: what no map data says, and what this city has that others do not. See athens.mjs and thessaloniki.mjs.
// The first cut of Heraklion's map: nothing is modelled by hand yet, the land is as the Copernicus surface has it, and the hills are not drawn.
import * as G from '../geo.mjs';

const at = (x, z) => [G.toLat(z), G.toLon(x)];

/** How many floors a block of flats has, in quarters of a floor (0 to z), a letter for each square of 250 m. From the houses whose floors OpenStreetMap knows and
    the heights of the Copernicus surface model, by tools/planet/heights.py (`data/raw/heraklion/floors.txt`). One letter per square, 48 by 48. */
const FLOORS = `
eeddddddccbbdhikjhggghkkjjigeeeeeeddddccccdddddd
eeddddddccbbcgijkihgghjkkjifddddddcddccccddddddd
eeddddddccbbbghjkihggggjiedcddddddcceeeeeedddddd
eedddddddcbbbfhjkheffegjjfdccdddddcceedeeefggddd
eddddddddcbbbddgjiffgfgkkhdcdddeedcceecdeeggggdd
edcdddcedbabbddekkhggfgkkkecfgeffdccddcdeegggfdd
edcdddcedbabbdddkljhgfggjmedfhiffecbacceddgfdddd
eecddddedbaabcddikhigfiijifgigfgedcbbcdedccddddc
gfcdddeeecabccddhhdgieeihfiiihefeeddcccecccdddcc
iedcddeffdbbccdefhefhggfeeiiijhedeedcddcccccddcc
idcdddefedbbccdeffggghhfdeehihiedeeedddccddeeccc
bbddddddedefhedcefgfhhhihfehigjedddeeddccdeeeddd
bbbddddddhhgigdefffggfhgigffhgedddegedfdcdffeddd
bbbdddddhheghhdefeefhgghjfefggecbcefeeffdefeddde
dcccddehgfddffdddddehjhhiffefedebdgffffgeefedddf
ddddddegeeddhiebcdddfikhgeeeeddeeefeefffeeffdddf
dddddddeeefefecabdddeeehgeeeddeeffgefheeeegffccc
dddcbbbeeffddccbbbbeeffggfeddddeefhfgfedeegffccc
dddbbbcbcedddddbbbbffffefeededdeeegggeeedfgffccc
dddcbbcbadeeeecbbccffffeeeddeddedeffgfffdfeffccc
eddccccbdddeeebbbccfffeeddddedeedeefgggefecccccg
fecceecbddddecbcccbcffeecdddddeedeeeehhggecccegg
ffdbhhgcccbbbbccdcaacdedcdeedeedddeeeeghhhgddeee
ffdciihcccbbbbcddbbbbddeeeeeeeddeeeeeeehhhhgeeee
ffdcidccccbbbbbbcccbbdddeeeeeedeeeegfeehhhhfeeee
ddddcccccccbcbbbbbbbbcddddeeeeeefffhhhffffffffef
edddccccccccccbbbbbbbdddddeeeeeefffhhhffffffffff
eddcccccbbcccccccccccdddddeeeeefffhhhhffffffffff
eedccccccccccccccccccddddeeeeeefffhhhfffffffffff
eddccccccccccccccccccddddeeeeefffffffffffffeefff
eddcccccccccaaabcccccddddeeeeffffffffffffffeeeff
ddffecccccccaaaaccccddddeeeefffffffffffffffeeeff
dfffffdddddcaaaaccccddddeeeefffffffffghffffeeegf
dffffffdddeebaaaccccddddeeeeffffffffkkkkfffeeggg
ccdefffdcddeebaacccdddddeeeefffffffhkkkkkfffgggg
bbbcccdcccdddedddddddddeeeefffijiffjkkkkkgfggggg
bbbbccdcccccddccdddddeeeeeeffjjjjjfhkkkkjiiggggg
cbbbbcjldccccccccddddeeeeefffjjjjjhfkkkjiiiigggf
dccccckklldccccccdddeeeeeeeefjjjjjheefhiiiiigffe
cccccckkkklccccccddeeeeeeeeeejjjjjfffegiiiiiffff
ccccfgkkkkkecccccdeeeeeeeeeeefjjihgfffjjjjiiffff
ccdiihgkkkkccccceeeeeeeeeeeeeefjihgfffjjjjjiffff
ccdhihgjjjdcccccdeeeeeeeeeeeghhjihgffffjjjjhffff
cccfhihddddcccccdeeeeeeeeeefhhhhihihfffjjjjfffff
dcceghddddlicccceeeeeeeeeeehhhhhjjjheghijiffffff
fccceddddlmlihhfeeeeeeeeeeeghhhiiiiefhhggfffffff
jccddddddmmmjhhheeeeeeeeeeeehhhiiieeefffefffffff
hhfddddddmmmkihfeeeeeeeeeeeehhhhieedccdeefffffff
`.trim().split('\n');
const story = (i, j) => parseInt(FLOORS[Math.min(Math.max(j, 0), FLOORS.length - 1)][Math.min(Math.max(i, 0), FLOORS[0].length - 1)], 36) / 4;
/** The four squares round a place, mixed. */
function levels(x, z) {
  const u = (x - G.X0) / G.CHUNK - 0.5, v = (z - G.Z0) / G.CHUNK - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  return (story(i, j) * (1 - a) + story(i + 1, j) * a) * (1 - b) + (story(i, j + 1) * (1 - a) + story(i + 1, j + 1) * a) * b;
}

export default {
  /** Heraklion has no modelled landmarks yet: every house is as OpenStreetMap draws it. */
  landmarks: [],
  /** Names that OpenStreetMap has wrong: filled in as they turn up. */
  spelt: {},
  unbuilt: /(?!)/,
  old: () => false,
  grand: () => false,
  low: () => false,
  /** How many floors the houses of a square have: see FLOORS above. */
  levels,
  land() {},
  mounds: [],
  peaks: [['Λιοντάρια', 35.3387, 25.1332], ['Λιμάνι', 35.3425, 25.1360], ['Κνωσός', 35.2981, 25.1631], ['Γιούχτας', 35.2530, 25.1430]],
  /** Places anybody in town knows: name on the map, what it is there, where to, in English, and where when the name is not enough. */
  famous: [
    ['Κρήνη Μοροζίνι', '', 'στα Λιοντάρια', 'the Morosini Fountain'],
    ['Αρχαιολογικό Μουσείο', 'museum', 'στο Αρχαιολογικό Μουσείο', 'the Archaeological Museum'],
    ['Πλατεία Ελευθερίου Βενιζέλου', '', 'στην Πλατεία Ελευθερίου Βενιζέλου', 'Eleftheriou Venizelou Square'],
    ['Στάδιο Ελευθερίας', '', 'στο Στάδιο Ελευθερίας', 'Eleftherias Stadium'],
    ['Ανάκτορο της Κνωσού', '', 'στην Κνωσό', 'Knossos'],
    ['Βενιζέλειο Νοσοκομείο', 'hospital', 'στο Βενιζέλειο', 'Venizeleio Hospital'],
    ['Πανεπιστήμιο Κρήτης', 'university', 'στο Πανεπιστήμιο Κρήτης', 'the University of Crete'],
    ['Δημαρχείο', '', 'στο Δημαρχείο', 'the City Hall'],
    ['Λαϊκή Αγορά', '', 'στην Κεντρική Αγορά', 'the Central Market'],
    ['ΚΤΕΛ', '', 'στα ΚΤΕΛ', 'the KTEL bus station'],
    ['Πλατεία Κορνάρου', '', 'στην Πλατεία Κορνάρου', 'Kornarou Square'],
    ['Πλατεία Καλλεργών', '', 'στην Πλατεία Καλλεργών', 'Kallergon Square'],
    ['Πλατεία Αγίου Δημητρίου', '', 'στην Πλατεία Αγίου Δημητρίου', 'Agios Dimitrios Square'],
    ['Πλατεία Δασκαλογιάννη', '', 'στην Πλατεία Δασκαλογιάννη', 'Daskalogianni Square'],
    ['Πλατεία Κύπρου', '', 'στην Πλατεία Κύπρου', 'Cyprus Square'],
    ['Πλατεία Σινάνη', '', 'στην Πλατεία Σινάνη', 'Sinan Square'],
    ['Πλατεία Φεραίου Ρήγα', '', 'στην Πλατεία Ρήγα Φεραίου', 'Riga Feraiou Square'],
    ['Πλατεία Κουντουριώτη', '', 'στην Πλατεία Κουντουριώτη', 'Kountourioti Square'],
    ['Πλατεία Αναλήψεως', '', 'στην Πλατεία Αναλήψεως', 'Analipseos Square'],
    ['Ιερός Ναός του Αγίου Τίτου', '', 'στον Άγιο Τίτο', 'Agios Titos church'],
    ['Ενετικά Τείχη', '', 'στα Ενετικά Τείχη', 'the Venetian Walls'],
    ['Ενετικά νεώρια', '', 'στα Ενετικά Νεώρια', 'the Venetian Shipyards'],
  ],
  /** Streets known for their tall trees. */
  tall: /^(Λεωφόρος |25ης Αυγούστου|Καλοκαιρινού|Δικαιοσύνης|Εθνικής Αντιστάσεως|Μαχών|Λεωφόρος Δημοκρατίας|Λεωφόρος Κνωσού|Λεωφόρος Ικάρου|Λεωφόρος Ανδρέα Παπανδρέου|Ελευθερίας|Χανιώπορτα|Βασιλειάδων|Κολοκοτρώνη|Μάχης Κρήτης|Ιωνίας|Παπαναστασίου|Σταδίου|Πλαστήρα|Γεωργίου Παπανδρέου|Παρασκευοπούλου|Γιαμπουδάκη|Κονδυλάκη|Επιμενίδου|Μίνωος|Ιδομενέως|Θεμιστοκλέους)$/,
  trees: { avenue: [0.62, 0.99], main: [0.3, 0.85], small: [0.1, 0.7], single: [0.4, 0.9], grove: [0.34, 0.38, 0.5, 0.68, 0.76] },
  poles: (x, z) => (z > 2500 || Math.hypot(x - 100, z - 400) > 1800 ? 0.5 : 0.15),
  divided: [],
  openAir: [],
  buses: 'ΟΑΣ',
  psv: false,
  metro: { lines: {}, line: [], latin: {}, short: {}, old: new Set(), house: new Set(), posts: [], open: {}, doors: {} },
  signs: { places: {}, avenues: [] },
  courts: [],
  fast: (t) => /^(motorway|trunk)/.test(t.highway || '') && /^motorway/.test(t.highway || ''),
  wild: { suburbs: -Infinity, lawn: () => false, port: [] },
  boats: { rich: [], port: [0, 0, 0] },
  round: true,
};
