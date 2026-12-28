// The fork removed the Instagram follow prompt; keep only upstream's pure lull()
// helper, which src/game/top.js and src/game/wireless.js still import.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  const m = /(\/\*\* Whether there is a moment[^\n]*\n(?:[^\n]*\n)*?export const lull = [^\n]+)/.exec(theirs);
  if (!m) return null;
  return `// The fork has no Instagram follow prompt; only the quiet-moment helper stays for top.js and wireless.js.\n${m[1]}`;
}
