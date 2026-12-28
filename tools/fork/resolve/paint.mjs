// Resolver for src/clip/paint.js. The fork brands the film overlays as
// "Ταρίφας Ηράκλειο" and prints the copy's own host on the plate.
export default function resolve({ base, ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const norm = (s) => s.replace(/\r?\n/g, nl);
  let out = theirs;

  // 1. Font preload: the fork's wordmark.
  const brandM = /\['400 126px Oi', '([^']+)'\]/.exec(ours);
  if (!brandM) return null;
  const brand = brandM[1];
  const lettersRe = /(\['400 126px Oi', ')[^']+(')/;
  if (!lettersRe.test(out)) return null;
  out = out.replace(lettersRe, (_, a, b) => `${a}${brand}${b}`);

  // 2. Constructor: fork prints the host on the plate instead of a fixed tarifas.cab.
  const ctorStart = '  constructor([w, h], paper) {';
  const ctorEnd = '    this.paper = this.receipt(paper);';
  const oi = ours.indexOf(ctorStart), oj = ours.indexOf(ctorEnd, oi + ctorStart.length);
  const ti = out.indexOf(ctorStart), tj = out.indexOf(ctorEnd, ti + ctorStart.length);
  if (oi < 0 || oj < 0 || ti < 0 || tj < 0) return null;
  const forkCtor = norm(ours.slice(oi, oj + ctorEnd.length));
  if (!forkCtor.includes('const where =')) return null;
  if (!out.includes('const where =')) {
    if (typeof base === 'string') {
      const bi = base.indexOf(ctorStart), bj = base.indexOf(ctorEnd, bi + ctorStart.length);
      if (bi < 0 || bj < 0) return null;
      if (norm(base.slice(bi, bj + ctorEnd.length)) !== norm(out.slice(ti, tj + ctorEnd.length))) return null; // upstream changed the constructor
    }
    out = out.slice(0, ti) + forkCtor + out.slice(tj + ctorEnd.length);
  }

  // 3. Last card: branded two-line wordmark and the host's sign.
  const forkFillRe = /g\.fillText\('Ταρίφας', 540, \d+\);\r?\n[ \t]*g\.font = `800 48px \$\{TEXT\}`;\r?\n[ \t]*g\.fillText\('ΗΡΑΚΛΕΙΟ', 540, \d+\);\r?\n[ \t]*this\.sign\(g, this\.where, 540, 945, 74, \[64, 58\], 12\);/;
  const forkFill = forkFillRe.exec(ours)?.[0];
  if (!forkFill) return null;
  if (!forkFillRe.test(out)) {
    const fillRe = /g\.fillText\('Ταρίφας', 540, \d+\);\r?\n[ \t]*this\.sign\(g, 'tarifas\.cab', 540, 945, 74, \[64, 58\], 12\);/;
    if (!fillRe.test(out)) return null;
    out = out.replace(fillRe, () => norm(forkFill));
  }

  if (!out.includes('Ταρίφας Ηράκλειο') || !out.includes('const where =') || !out.includes('this.sign(g, this.where, 540, 945') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
