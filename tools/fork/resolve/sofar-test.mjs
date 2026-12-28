// Resolver for lib/sofar.test.ts. Upstream tests assume Athens is the first
// city; the fork's first city is Heraklion, so the tests that name the default
// city must use FIRST (Heraklion) or name athens explicitly.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  if (!out.includes("import { FIRST } from '../src/cities/signs.js';")) {
    const anchor = "Object.assign(process.env, { LOCAL_DB: 'memory://', DATABASE_URL: '' });\n";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => anchor + "import { FIRST } from '../src/cities/signs.js';\n");
  }
  if (out.includes("['athens', 'thessaloniki']")) {
    out = out.replace("['athens', 'thessaloniki']", "[FIRST, 'thessaloniki']");
  } else if (!out.includes("[FIRST, 'thessaloniki']")) {
    return null;
  }
  if (out.includes('const athensDay = await day(), air = await talk(2);')) {
    out = out.replace('const athensDay = await day(), air = await talk(2);', "const athensDay = await day('athens'), air = await talk(2);");
  } else if (!out.includes("const athensDay = await day('athens'), air = await talk(2);")) {
    return null;
  }
  if (!out.includes("import { FIRST } from '../src/cities/signs.js';") || !out.includes("[FIRST, 'thessaloniki']") || !out.includes("day('athens')")) return null;
  return out;
}
