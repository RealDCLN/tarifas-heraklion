// What a real cab costs in Heraklion, in euros with VAT. The meter rates are the same all over Greece: ΦΕΚ Β΄ 5674/18.09.2026.
// When they change, or have been looked up again, CHECKED gets the new day.
export const CHECKED = '2026-12-24', SINCE = '2026-09-18';
export const GAZETTE = 'https://media.aia.gr/assets/aiaportal/media/root/traveller/transportation-airport/taxi-fares-09_2026.pdf';
export const MINISTRY = 'https://www.poeiata.gr/athina-15-dekemvriou-2026-plirofories-peri-komistrou-epivatigon-dimosias-chrisis-taxi-e-d-ch-taxi-aftokiniton/';
export const FLAG = 1.8, DAY = 0.9, NIGHT = 1.25, LEAST = 4, WAIT = 20, STATION = 1.07, AIRPORT = 4;

/** What the meter says at the end, without waiting. */
export const ride = (km: number, perKm: number) => Math.max(LEAST, FLAG + km * perKm);

/** From the Lions, in kilometres, along the streets of the game's own map of Heraklion. About, without waiting. */
export const WAYS: [string, number][] = [
  ['Λιμάνι', 1.1], ['Φορτέτσα', 1.4], ['Παγκρήτιο Στάδιο', 3.4], ['Αεροδρόμιο', 4.6], ['Νέα Αλικαρνασσός', 5.0], ['Αμμουδάρα', 5.2], ['Κνωσός', 5.2], ['Γάζι', 7.0],
];
