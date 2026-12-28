// Resolver for src/world/chunk.worker.js. The fork paints known shop trades with
// their own KIND_PAINT palettes while keeping upstream's s.paint override.
export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  let out = theirs;
  const kindLine = ours.split(/\r?\n/).find((l) => l.startsWith('const KIND_PAINT = '));
  if (!kindLine) return null;
  if (!out.includes('const KIND_PAINT = ')) {
    const lines = out.split(/\r?\n/);
    const at = lines.findIndex((l) => l.startsWith('const PAINTS = '));
    if (at < 0) return null;
    lines.splice(at + 1, 0, '/** The boards of known trades among the shops of the map (kinds as in rooms.js): what one paints the board with. */', kindLine);
    out = lines.join(nl);
  }
  if (!out.includes('KIND_PAINT[kind] ? pick(')) {
    const re = /if \(named\) \(col = kind === 1 \? 'green' : kind === 4 \? 'blue' : pick\(PAINTS, s\.dice\(5\)\)\)/;
    if (!re.test(out)) return null;
    out = out.replace(re, (m) => {
      const fork = "if (named) (col = kind === 1 ? 'green' : kind === 4 ? 'blue' : KIND_PAINT[kind] ? pick(KIND_PAINT[kind], s.dice(5)) : pick(PAINTS, s.dice(5)))";
      return fork;
    });
  }
  if (!out.includes('const KIND_PAINT = ') || !out.includes('KIND_PAINT[kind] ? pick(') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
