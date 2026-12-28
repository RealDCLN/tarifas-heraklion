// Resolver for lib/ranks.ts. The fork's Heraklion has no NAMES entry yet, so
// the known-rank list must tolerate a missing city instead of throwing.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  const fixed = 'const known = JSON.stringify((NAMES[city] || []).map';
  if (theirs.includes(fixed)) return theirs;
  const re = /const known = JSON\.stringify\(NAMES\[city\]\.map/;
  if (!re.test(theirs)) return null;
  return theirs.replace(re, () => fixed);
}
