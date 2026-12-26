// A draft city with no recorded voice pack yet has no rare passengers.
export default function resolve({ theirs }) {
  if (theirs.includes('if (talk?.draft) continue')) return theirs;
  const re = /^([ \t]*)for \(const \[city, \{ files, south, roads \}\] of Object\.entries\(CITIES\)\) \{$/m;
  if (!re.test(theirs)) return null;
  return theirs.replace(
    re,
    '$1for (const [city, { files, south, roads, talk }] of Object.entries(CITIES)) {\n$1  if (talk?.draft) continue; // a draft city has no recorded voice pack yet, so no rare passengers there',
  );
}
