// Merge resolver for lib/moderate.test.ts.
//
// Upstream's only fork-incompatible assertion reads deploy/backup.sh to check that no copy of
// the database keeps wireless talks. This fork keeps deploy/ out of the repository, so the
// resolver starts from upstream's new tests and replaces that one check with a note. The
// node:fs import is removed only when nothing else in the file uses readFileSync.
// Returns null when the expected anchors are missing.

function normalize(text) {
  return text.replace(/\r\n/g, '\n');
}

function eolOf(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

export default function resolve({ base, ours, theirs }) {
  if (typeof base !== 'string' || typeof ours !== 'string' || typeof theirs !== 'string') return null;
  const eol = eolOf(theirs);
  const lines = normalize(theirs).split('\n');

  const importIdx = lines.findIndex((l) =>
    /^import \{[^}]*\breadFileSync\b[^}]*\} from ['"]node:fs['"];?$/.test(l),
  );
  if (importIdx === -1) return null;

  const backupIdx = lines.findIndex((l) =>
    /readFileSync\(\s*['"]deploy\/backup\.sh['"]/.test(l),
  );
  if (backupIdx === -1) return null;

  const indent = /^[ \t]*/.exec(lines[backupIdx])[0];
  lines[backupIdx] =
    `${indent}// This fork has no deploy/ scripts, so there is no backup script here to check for talks being left out.`;

  const after = lines.join('\n');
  if (!/\breadFileSync\s*\(/.test(after)) {
    const idx = lines.findIndex((l) => /^import \{[^}]*\breadFileSync\b[^}]*\} from ['"]node:fs['"];?$/.test(l));
    if (idx === -1) return null;
    lines.splice(idx, 1);
  }

  const out = lines.join('\n');
  if (out.includes('deploy/backup.sh')) return null;
  if (!out.includes('This fork has no deploy/ scripts')) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return eol === '\n' ? out : out.replace(/\n/g, eol);
}
