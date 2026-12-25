// How Heraklion looks, apart from its map. See ../athens/look.js.
import life from './life.js';
import march from './march.js';
import metro from './metro.js';

export default {
  /** Psiloritis to the south and the hills round the city: tools/fetch-hills.py and tools/hills.mjs. */
  hills: {
    shape: new URL('./hills/shape.bin', import.meta.url),
    colour: new URL('./hills/colour.avif', import.meta.url), relief: new URL('./hills/relief.avif', import.meta.url),
    colour512: new URL('./hills/colour-512.avif', import.meta.url), relief512: new URL('./hills/relief-512.avif', import.meta.url),
  },
  slogans: ['Η ΘΑΛΑΣΣΑ ΕΙΝΑΙ ΔΩΡΕΑΝ', 'ΕΔΩ ΗΤΑΝ ΧΩΡΑΦΙ', 'ΖΗΤΩ Ο ΥΠΝΟΣ', 'ΔΕΝ ΒΙΑΖΟΜΑΣΤΕ', 'ΤΟ ΝΟΙΚΙ ΜΑΣ ΤΡΩΕΙ', 'ΚΑΤΩ Η ΔΕΥΤΕΡΑ'],
  bells: [],
  climber: 'bougainvillea',
  /** The sign on the dashboard, and what the heavy vehicles say. */
  town: 'ΔΗΜΟΣ ΗΡΑΚΛΕΙΟΥ',
  heavy: {
    buses: ['1 ΚΝΩΣΣΟΣ - ΛΙΜΑΝΙ', '2 ΑΜΝΙΣΣΟΣ - ΛΙΜΑΝΙ', '3 ΤΕΙ - ΛΙΜΑΝΙ', '6 ΚΟΜΜΕΝΟ ΜΕΤΟΧΙ - ΛΙΜΑΝΙ', '8 ΚΑΛΟΚΑΙΡΙΝΟΣ - ΛΙΜΑΝΙ', '11 ΠΑΓΚΡΗΤΙΟ ΣΤΑΔΙΟ - ΛΙΜΑΝΙ', '12 ΑΤΣΑΛΕΝΙΟ - ΛΙΜΑΝΙ', '14 ΣΤΑΘΜΟΣ ΥΠΕΡΑΣΤΙΚΩΝ - ΛΙΜΑΝΙ', '20 ΝΕΑ ΑΛΙΚΑΡΝΑΣΣΟΣ - ΛΙΜΑΝΙ'],
    trolleys: [],
    coaches: ['ΤΟΥΡΙΣΤΙΚΟ', 'ΕΚΔΡΟΜΗ', 'ΜΑΛΙΑ - ΗΡΑΚΛΕΙΟ', 'ΑΓΙΟΣ ΝΙΚΟΛΑΟΣ'],
    boards: ['ΜΕΤΑΚΟΜΙΣΕΙΣ Ο ΗΡΑΚΛΗΣ', 'ΠΑΓΟΣ - ΑΝΑΨΥΚΤΙΚΑ', 'ΟΠΩΡΟΚΗΠΕΥΤΙΚΑ ΓΕΩΡΓΟΥΛΗΣ', 'ΓΑΛΑΚΤΟΚΟΜΙΚΑ ΤΗΣ ΚΡΗΤΗΣ', 'ΧΑΡΤΙΚΑ ΧΟΝΔΡΙΚΗ', 'ΕΠΙΠΛΑ ΣΤΗΝ ΠΟΡΤΑ ΣΑΣ', 'ΑΡΤΟΠΟΙΙΑ Η ΣΤΑΧΤΗ', 'ΚΑΘΑΡΙΟΤΗΤΑ'],
  },
  life, metro, march,
  windows: false,
  says: {},
  degrees: [12, 12.5, 14, 17, 21, 25, 27, 27, 25, 21, 17, 14],
};
