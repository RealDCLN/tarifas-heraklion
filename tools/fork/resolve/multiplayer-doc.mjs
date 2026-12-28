// Resolver for docs/multiplayer.md. The fork keeps its short note under the
// title; the rest of this upstream technical note is taken as upstream writes it.
export default function resolve({ ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const title = '# Multiplayer: the plan';
  if (!theirs.startsWith(title)) return null;
  const note = /^> Note for this fork:.*$/m.exec(ours)?.[0];
  if (!note) return null;
  if (theirs.includes(note)) return theirs;
  const nl = theirs.indexOf('\n');
  if (nl < 0 || theirs.slice(0, nl).trim() !== title) return null;
  return theirs.slice(0, nl + 1) + '\n' + note + '\n' + theirs.slice(nl + 1);
}
