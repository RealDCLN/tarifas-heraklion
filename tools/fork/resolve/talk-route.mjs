// Resolver for app/talk/[what]/route.ts. The fork's solo/no-database site still
// needs the plain (no microphone/pass) talk status, so the early OFF response
// carries plain: true even when there is no database.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  if (theirs.includes('return json({ ...OFF, plain: true });')) return theirs;
  const re = /if \(!secret\(\) \|\| !\(await maybeDb\(\)\)\) return json\(OFF\);/;
  if (!re.test(theirs)) return null;
  return theirs.replace(re, 'if (!secret() || !(await maybeDb())) return json({ ...OFF, plain: true });');
}
