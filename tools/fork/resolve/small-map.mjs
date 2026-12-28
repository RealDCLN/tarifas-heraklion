// Resolver for tools/small-map.mjs. Upstream owns the coastline constants for
// Athens/Thessaloniki; add the fork's Heraklion entry alongside them.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  if (theirs.includes('heraklion: { west: 0, south: [-200, 400] }')) return theirs;
  const needle = 'thessaloniki: { west: 0.35, south: [0, 700] } }[CITY.id];';
  if (!theirs.includes(needle)) return null;
  return theirs.replace(needle, 'thessaloniki: { west: 0.35, south: [0, 700] }, heraklion: { west: 0, south: [-200, 400] } }[CITY.id];');
}
