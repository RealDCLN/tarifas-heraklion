// Resolver for src/ui/career.test.js. The fork's career page points to its own
// GitHub issues instead of the upstream contact e-mail.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  if (!theirs.includes('hello@tarifas.cab') && theirs.includes('Γράψτε μας στο GitHub')) return theirs;
  if (!theirs.includes('hello@tarifas.cab')) return null;
  return theirs.replaceAll('hello@tarifas.cab', 'GitHub');
}
