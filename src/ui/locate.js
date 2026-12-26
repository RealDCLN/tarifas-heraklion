// Where the cab is, in words, for the map: the street it is on and the part of the city around it.
// Only names that the game's map already has: streets from the graph, and the neighbourhoods and landmarks of places.json and doors.js.
import { CITY } from '#here';

/** Neighbourhoods from the map's own places: the Greek prompt as places.json has it -> [name to show, how far around it reaches in metres]. */
export const AREAS = {
  'στο Λιμάνι': ['Λιμάνι', 430],
  'στο Ενετικό Λιμάνι': ['Λιμάνι', 430],
  'στα Καμίνια': ['Καμίνια', 550],
  'στην Ανάληψη': ['Ανάληψη', 360],
  'στα Τρία Πεύκα': ['Τρία Πεύκα', 500],
  'στον Κατσαμπά': ['Κατσαμπάς', 500],
  'στους Πατέλες': ['Πατέλες', 650],
  'στον Πόρο': ['Πόρος', 600],
  'στα Δειλινά': ['Δειλινά', 650],
  'στο Γιόφυρο': ['Γιόφυρος', 900],
  'στη Θέρισσο': ['Θέρισσο', 800],
  'στον Μασταμπά': ['Μασταμπάς', 900],
  'στο Ατσαλένιο': ['Ατσαλένιο', 900],
  'στο Λίντο': ['Λίντο', 600],
  'στον Εσταυρωμένο': ['Εσταυρωμένος', 1200],
  'στην Αγία Μαρίνα': ['Αγία Μαρίνα', 850],
  'στο Γάζι': ['Γάζι', 900],
  'στην Αμμουδάρα': ['Αμμουδάρα', 1300],
  'στην παραλία Αμμουδάρας': ['Αμμουδάρα', 650],
  'στο Τεχνόπολις': ['Τεχνόπολις', 500],
  'στη Νέα Αλικαρνασσό': ['Νέα Αλικαρνασσός', 1800],
  'στον Καρτερό': ['Καρτερός', 750],
  'στη Φιλοθέη': ['Φιλοθέη', 700],
  'στον Άγιο Ιωάννη': ['Άγιος Ιωάννης', 800],
  'στις Μεσαμπελιές': ['Μεσαμπελιές', 700],
  'στα Νέα Αλάτσατα': ['Νέα Αλάτσατα', 420],
  'στη Νέα Φορτέτσα': ['Νέα Φορτέτσα', 360],
  'στη Φορτέτσα': ['Φορτέτσα', 380],
  'στην Παλαιά Φορτέτσα': ['Παλαιά Φορτέτσα', 380],
  'στην Κνωσό': ['Κνωσός', 1800],
  'στον Άγιο Σύλλα': ['Άγιος Σύλλας', 1600],
  'στην Καλλιθέα': ['Καλλιθέα', 1500],
};

const CITY_NAMES = { heraklion: 'Ηράκλειο', athens: 'Αθήνα', thessaloniki: 'Θεσσαλονίκη' };
const NEAR = 190; // metres: how close a known landmark has to be to be worth saying

/** The city's name in Greek, as the map shows it. */
const cityName = () => CITY_NAMES[CITY.id] || 'Η πόλη';

/** Whether [x, z] is inside one flat ring of the sea, as src/cities/<id>/coast.js writes them. */
function inRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Rings inside another one are land (the even-odd rule the map is drawn with). */
export function inSea(sea, x, z) {
  if (!sea?.length || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  let wet = false;
  for (const ring of sea) if (ring?.length >= 6 && inRing(ring, x, z)) wet = !wet;
  return wet;
}

/** Whether [x, z] is inside the city's boundary, which nav.boundary holds in metres. */
export function inCity(nav, x, z) {
  const ring = nav?.boundary;
  if (!ring?.length) return true;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The neighbourhoods the map knows the place of, built from nav.places.famous so nothing is made up. */
export function areaAnchors(nav) {
  const out = [];
  for (const f of nav?.places?.famous || []) {
    const area = AREAS[f[0]];
    const x = (f[5] ?? f[2]) / 10, z = (f[6] ?? f[3]) / 10;
    if (area && Number.isFinite(x) && Number.isFinite(z)) out.push({ name: area[0], radius: area[1], x, z });
  }
  return out;
}

/** Which part of Heraklion a place is in: a known neighbourhood, Κέντρο inside the heart, sea, or beyond the city. */
export function areaAt(nav, x, z, sea) {
  if (inSea(sea, x, z)) return { name: 'Θάλασσα', sea: true };
  let best = null;
  for (const a of areaAnchors(nav)) {
    const distance = Math.hypot(x - a.x, z - a.z);
    if (distance <= a.radius && (!best || distance < best.distance)) best = { name: a.name, distance };
  }
  if (best) return best;
  const heart = CITY.heart;
  if (heart) {
    const distance = Math.hypot(x - heart.x, z - heart.z);
    if (distance <= (heart.round ?? 0)) return { name: 'Κέντρο', distance, centre: true };
  }
  if (!inCity(nav, x, z)) return { name: 'Έξω από την πόλη', outside: true };
  return { name: cityName(), city: true };
}

/** The name of the drivable street that [x, z] is on, as nav names it, or ''. */
export function streetAt(nav, x, z) {
  if (!nav?.nearest || !Number.isFinite(x) || !Number.isFinite(z)) return '';
  const nameOf = (e) => (e && e.name != null && nav.names?.[e.name]?.[0]) || '';
  const good = (e) => {
    const s = nameOf(e);
    return !!s && e.cls < 6 && s.replace(/[^\p{L}]/gu, '').length >= 2; // no stray one-letter OSM lanes
  };
  const hit = nav.nearest(x, z, 40, good) || nav.nearest(x, z, 110, (e) => good(e) && e.main);
  return hit ? nameOf(hit.e) : '';
}

/** A street name as a heading: «Οδός Μίνωος», keeping names that already say what they are. */
export function streetTitle(name) {
  const s = String(name || '').trim();
  if (!s) return '';
  if (/^(Οδός|Λεωφόρος|Πάροδος|Πλατεία|Εθνική|Επαρχιακή|Ε\.Ο\.)/.test(s)) return s;
  return `Οδός ${s}`;
}

/** The nearest landmark of the map's own places list, not counting neighbourhoods or long compound names. */
export function nearPlace(nav, x, z, most = NEAR) {
  let best = null;
  for (const f of nav?.places?.famous || []) {
    const to = String(f[0] || '');
    if (!to || AREAS[to] || to.includes(',') || to.length > 26) continue;
    const px = (f[5] ?? f[2]) / 10, pz = (f[6] ?? f[3]) / 10;
    const distance = Math.hypot(px - x, pz - z);
    if (distance <= most && (!best || distance < best.distance)) best = { to, en: f[1] || '', distance };
  }
  return best;
}

/**
 * What to write on the map for [x, z]: { title, detail, area, street, near, sea }.
 * The title is the street (with «Οδός») or, off a named street, the neighbourhood; the detail adds the neighbourhood and a landmark close by.
 * No ids, coordinates or English slugs leave this function.
 */
export function locate(nav, x, z, sea) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { title: '', detail: '', area: '', street: '', near: null, sea: false };
  if (inSea(sea, x, z)) return { title: 'Θάλασσα', detail: 'Δεν υπάρχει δρόμος εδώ', area: 'Θάλασσα', street: '', near: null, sea: true };
  const street = streetAt(nav, x, z);
  const area = areaAt(nav, x, z, sea);
  const near = nearPlace(nav, x, z);
  const title = street ? streetTitle(street) : area.name;
  const detail = [street ? area.name : '', near ? `Κοντά ${near.to}` : ''].filter(Boolean).join(' · ');
  const roadless = !street && !near && (area.outside || area.city);
  return { title, detail: detail || (roadless || area.sea ? 'Δεν υπάρχει δρόμος εδώ' : ''), area: area.name, street, near, sea: !!area.sea };
}
