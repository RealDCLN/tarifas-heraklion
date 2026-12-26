// The hidden map tool for jumping the cab to a place: the lock that keeps it private, the real places it offers, and where to put the cab for one.
// The passphrase itself is nowhere in the code: only the SHA-256 of what is typed, trimmed and in lowercase, is compared with the hash below.
import { ROADS } from '#here';
import { areaAt } from './locate.js';

export const UNLOCK_KEY = 'tarifas-teleport-unlocked';
/** SHA-256 (hex) of the passphrase in lowercase, trimmed and NFC. The plaintext is not kept here or anywhere in the repository. */
export const TELEPORT_HASH = '29928f2ed7d52cc30d15fcbce9ecb85e3c5a67b520e5f2c07ad0469cbeae8140';

const UTF8 = new TextEncoder();
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const rotr = (v, n) => (v >>> n) | (v << (32 - n));

/** SHA-256 as a hex string, without Web Crypto: used only where crypto.subtle is missing (for example an old browser on a plain-http LAN page). */
export function sha256js(text) {
  const bytes = UTF8.encode(String(text)), len = bytes.length, size = Math.ceil((len + 9) / 64) * 64, buf = new Uint8Array(size), view = new DataView(buf.buffer);
  buf.set(bytes);
  buf[len] = 0x80;
  const bits = len * 8;
  view.setUint32(size - 8, Math.floor(bits / 0x100000000));
  view.setUint32(size - 4, bits >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64);
  for (let i = 0; i < size; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const a = w[t - 15], b = w[t - 2];
      w[t] = (w[t - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + w[t - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10))) >>> 0;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let t = 0; t < 64; t++) {
      const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      (k = g), (g = f), (f = e), (e = (d + t1) >>> 0), (d = c), (c = b), (b = a), (a = (t1 + t2) >>> 0);
    }
    (h[0] = (h[0] + a) >>> 0), (h[1] = (h[1] + b) >>> 0), (h[2] = (h[2] + c) >>> 0), (h[3] = (h[3] + d) >>> 0);
    (h[4] = (h[4] + e) >>> 0), (h[5] = (h[5] + f) >>> 0), (h[6] = (h[6] + g) >>> 0), (h[7] = (h[7] + k) >>> 0);
  }
  return [...h].map((v) => v.toString(16).padStart(8, '0')).join('');
}

/** SHA-256 hex of a UTF-8 string: crypto.subtle when the browser has it, the pure fallback above when it does not. */
export async function sha256(text) {
  const data = UTF8.encode(String(text));
  if (globalThis.crypto?.subtle?.digest) {
    try {
      const out = await globalThis.crypto.subtle.digest('SHA-256', data);
      return [...new Uint8Array(out)].map((v) => v.toString(16).padStart(2, '0')).join('');
    } catch {}
  }
  return sha256js(text);
}

/** Two hex strings are equal, without stopping at the first difference. */
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Whether the typed passphrase belongs to this hash. Input is trimmed, lowercased and put in NFC first; empty never matches. */
export async function matchesCode(code, hash = TELEPORT_HASH) {
  const text = String(code ?? '').trim().toLowerCase().normalize('NFC');
  if (!text || !/^[0-9a-f]{64}$/i.test(String(hash || ''))) return false;
  return same(await sha256(text), String(hash).toLowerCase());
}

/** Whether this browser has been unlocked before. Storage that refuses (private mode, no storage) simply says no. */
export function isUnlocked(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

/** Remembers the unlock on this browser; if storage refuses, the unlock only lasts for this page. */
export function rememberUnlock(storage = globalThis.localStorage) {
  try {
    storage?.setItem(UNLOCK_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/** Search text folding: lowercase, no accents, final sigma folded to sigma. */
export function fold(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ');
}

/**
 * Real places of the game to jump to, grouped by the part of the city they are in and sorted in Greek order.
 * Uses nav.places.famous (famous places, doors.js PLACES) and ROADS.extra; x and z are the named street stop each place already has.
 * Each entry: { to, en, x, z, edge, area }. The coordinates and edge number are for the map only and are never shown.
 */
export function catalogue(nav, extra = ROADS.extra || []) {
  const seen = new Set(), entries = [];
  const add = (to, en, x, z, edge) => {
    const name = String(to || '').trim(), key = fold(name);
    if (!name || !key || seen.has(key) || !Number.isFinite(x) || !Number.isFinite(z)) return;
    seen.add(key);
    entries.push({ to: name, en: String(en || ''), x, z, edge: Number.isInteger(edge) ? edge : null });
  };
  for (const f of nav?.places?.famous || []) add(f[0], f[1], f[2] / 10, f[3] / 10, f[4]);
  for (const e of extra || []) if (e?.length >= 4) add(e[0], e[1], e[2], e[3], null);
  const collator = new Intl.Collator('el');
  const groups = new Map();
  for (const entry of entries) {
    const area = areaAt(nav, entry.x, entry.z).name;
    entry.area = area;
    if (!groups.has(area)) groups.set(area, { area, items: [] });
    groups.get(area).items.push(entry);
  }
  const all = [...groups.values()].sort((a, b) => collator.compare(a.area, b.area));
  for (const g of all) g.items.sort((a, b) => collator.compare(a.to, b.to));
  return all;
}

/** Filters grouped places by a search phrase, matching Greek names and the English names beside them, word by word. */
export function search(groups, query) {
  const words = fold(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups
    .map((g) => {
      const area = fold(g.area);
      const items = g.items.filter((p) => {
        const hay = fold(`${p.to} ${p.en} ${area}`);
        return words.every((w) => hay.includes(w));
      });
      return { area: g.area, items };
    })
    .filter((g) => g.items.length);
}

/** Metres along an edge of the point nearest to [x, z]. */
export function alongEdge(e, x, z) {
  let best = 0, bd = Infinity;
  for (let i = 1; i < e.pts.length; i++) {
    const a = e.pts[i - 1], b = e.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
    if (d < bd) (bd = d), (best = e.cum[i - 1] + Math.sqrt(l2) * t);
  }
  return { s: best, d: bd };
}

/**
 * A drivable edge and a point along it for a place: the named street stop the map gives it (place.edge) when that edge is there and open,
 * otherwise the nearest open street around its stop. The point stays clear of the junction ends so the cab is not put into a crossing.
 * Returns { e, s } or null when there is no drivable road near enough (sea, edge of the map, a place off the road network).
 */
export function roadFor(nav, place, R = 260) {
  if (!nav || !place || !Number.isFinite(place.x) || !Number.isFinite(place.z)) return null;
  const open = (e) => !!e && e.cls < 6 && !nav.shut?.off?.(e);
  let hit = null;
  const own = place.edge != null ? nav.edges?.[place.edge] : null;
  if (open(own)) {
    const at = alongEdge(own, place.x, place.z);
    if (at.d <= Math.max(R, 80)) hit = { e: own, s: at.s };
  }
  if (!hit) {
    const near = nav.nearest(place.x, place.z, R, (e) => open(e) && e.main && e.name) || nav.nearest(place.x, place.z, R, (e) => open(e) && e.cls < 5) || nav.nearest(place.x, place.z, R, open);
    if (near) hit = { e: near.e, s: near.s };
  }
  if (!hit) return null;
  const { e } = hit, margin = Math.min(12, e.len / 2);
  return { e, s: Math.min(Math.max(hit.s, margin), e.len - margin) };
  }
