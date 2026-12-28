// Resolver for lib/mail.test.ts. Keep upstream's new test setup/cases, but the
// fork's letters come from noreply@ the site's domain under the Heraklion brand.
export default function resolve({ ours, theirs } = {}) {
  if (typeof ours !== 'string' || typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  const senderRe = /^[ \t]*assert\.deepEqual\(\[body\.to, body\.from, read\(body\.subject\.split\(': '\)\[1\]\)\].*$/m;
  const ourSender = senderRe.exec(ours)?.[0];
  if (!ourSender) return null;
  if (senderRe.test(out)) out = out.replace(senderRe, () => ourSender);
  else if (!out.includes("noreply@tarifas.cab")) return null;

  const brandM = /fine\.text\.includes\('([^']*)Excellence:/.exec(ours);
  if (!brandM) return null;
  const brand = brandM[1];
  if (out.includes("'Ταρίφας Excellence:")) {
    out = out.replaceAll("'Ταρίφας Excellence:", `'${brand}Excellence:`);
  } else if (!out.includes(`'${brand}Excellence:`)) {
    const fineRe = /(fine\.text\.includes\(')([^']*)(Excellence:)/;
    if (!fineRe.test(out)) return null;
    out = out.replace(fineRe, (_, a, _b, c) => `${a}${brand}${c}`);
  }
  if (!out.includes(`'${brand}Excellence:`) || !out.includes('noreply@tarifas.cab') || /^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
