/**
 * Resolver for src/ui/shut.js.
 *
 * Starts from upstream (`theirs`) so its new `short()` address helper stays in the copy
 * fallback, then ports the fork's Heraklion branding on the heading. For an older
 * upstream that still hardcodes the domain in the fallback, the fork's host-based
 * fallback from `ours` is used instead.
 */
export default function resolve({ path, base, ours, theirs }) {
  if (typeof theirs !== 'string' || typeof ours !== 'string') return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  const h1Re = /<h1\b[^>]*>[\s\S]*?<\/h1>/;
  const forkH1 = h1Re.exec(ours)?.[0];
  if (!forkH1 || !h1Re.test(theirs)) return null;

  let out = theirs.replace(h1Re, () => forkH1);

  // Current upstream uses short() (host without www + friend code), which already keeps
  // the fork's domain-independent behaviour. Only older upstream text needs the fork line.
  const copyOf = (text) =>
    text
      .split(/\r?\n/)
      .find((l) => l.includes('target.textContent =') && l.includes('navigator.clipboard'));
  const theirCopy = copyOf(out), ourCopy = copyOf(ours);
  if (theirCopy && ourCopy && theirCopy.includes('tarifas.cab') && !theirCopy.includes('short()')) {
    out = out.replace(theirCopy, () => ourCopy);
  } else if (theirCopy && !theirCopy.includes('short()')) {
    return null;
  }

  // Keep upstream's new short import when it uses it.
  if (out.includes('short()') && !/import \{[^}]*\bshort\b[^}]*\} from '\.\/where\.js';/.test(out)) return null;
  if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
  return out;
}
