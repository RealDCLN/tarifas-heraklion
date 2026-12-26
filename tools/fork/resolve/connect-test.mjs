// Merge resolver for lib/connect.test.ts.
//
// Starts from upstream's new test file and ports the fork's two adaptations:
//   - the brand name used by the add-to-Claude link comes from src/links.js (NAME);
//   - the ADD assertion builds the URL from that NAME instead of hardcoding the brand.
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

  // 1. Import the fork brand name from src/links.js alongside the other imports.
  const importIdx = lines.findIndex(
    (l) => l.includes("const { db, rows } = await import('./db'") && l.includes("await import('./admin')"),
  );
  if (importIdx === -1) return null;
  const importLine = lines[importIdx];
  if (!/\{ NAME \} = await import\(['"]\.\.\/src\/links\.js['"]\)/.test(importLine)) {
    if (!/await import\(['"]\.\/admin['"]\);?$/.test(importLine)) return null;
    const forkClause =
      /,\s*\{\s*NAME\s*\}\s*=\s*await\s+import\(\s*(['"])\.\.\/src\/links\.js\1\s*\)/.exec(ours)?.[0] ??
      ", { NAME } = await import('../src/links.js')";
    lines[importIdx] = importLine.replace(
      /(await import\(['"]\.\/admin['"]\));?$/,
      (_, call) => `${call}${forkClause};`,
    );
    if (!/\{ NAME \} = await import\(['"]\.\.\/src\/links\.js['"]\)/.test(lines[importIdx])) return null;
  }

  // 2. The fork brand name in the ADD URL, built from NAME and HOME.
  const addIdx = lines.findIndex((l) => /^[ \t]*assert\.equal\(ADD,/.test(l));
  if (addIdx === -1) return null;
  const forkAdd = /^[ \t]*assert\.equal\(ADD,[^\n]*$/.exec(ours)?.[0];
  const fallbackAdd =
    "  assert.equal(ADD, `https://claude.ai/customize/connectors?${new URLSearchParams({ modal: 'add-custom-connector', connectorName: NAME, connectorUrl: `${HOME}/mcp` })}`);";
  lines[addIdx] = forkAdd && forkAdd.includes('NAME') && forkAdd.includes('URLSearchParams') ? forkAdd : fallbackAdd;

  const out = lines.join('\n');
  if (!/\bNAME\b/.test(out)) return null;
  if (!out.includes("new URLSearchParams({ modal: 'add-custom-connector', connectorName: NAME")) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return eol === '\n' ? out : out.replace(/\n/g, eol);
}
