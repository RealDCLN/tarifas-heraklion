// Merge resolver for src/street/closed.test.js.
//
// Starts from upstream's new test file and ports the fork's Heraklion adaptations:
//   - markets/marches loops skip a missing march instead of reading marches[0];
//   - the two march-only tests are skipped when the city has no marches;
//   - the walking test only includes march cases when a march exists, keeping upstream's
//     market timing and comment.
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

  // 1. Iterate over whichever of market/march exists.
  {
    const before = lines.filter((l) => l.includes('[markets[0], marches[0]]')).length;
    if (before !== 2) return null;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('for (const o of [markets[0], marches[0]]) {')) {
        lines[i] = lines[i].replace(
          'for (const o of [markets[0], marches[0]]) {',
          'for (const o of [markets[0], marches[0]].filter(Boolean)) {',
        );
      }
    }
    const after = lines.filter((l) =>
      l.includes('for (const o of [markets[0], marches[0]].filter(Boolean)) {'),
    ).length;
    if (after !== 2) return null;
  }

  // 2. Skip the two march-only tests when there are no marches.
  for (const title of [
    'a march walks round a cab that stands in its way, and nobody ends up inside it',
    'people get out of the way of a cab that drives slowly through the crowd',
  ]) {
    const i = lines.findIndex((l) => l.includes(`test('${title}'`));
    if (i === -1) return null;
    if (!lines[i].includes('skip: !marches.length')) {
      if (!/^(test\('[^']+', )\(\) => \{$/.test(lines[i])) return null;
      lines[i] = lines[i].replace(/^(test\('[^']+', )\(\) => \{$/, '$1{ skip: !marches.length }, () => {');
    }
    if (!lines[i].includes('skip: !marches.length')) return null;
  }

  // 3. Walking test: include march cases only when there is a march, keep upstream's market time/comment.
  {
    const i = lines.findIndex((l) =>
      l.includes('for (const [o, from] of [[marches[0], marches[0].set + 500]'),
    );
    if (i === -1) {
      if (!lines.some((l) => l.includes('const walks = [...(marches[0] ?'))) return null;
    } else {
      const m =
        /^([ \t]*)for \(const \[o, from\] of \[\[marches\[0\], marches\[0\]\.set \+ 500\], \[marches\[0\], marches\[0\]\.go \+ 40_000\], \[markets\[0\], markets\[0\]\.full \+ ([\d_]+)\]\]\) \{(.*)$/.exec(
          lines[i],
        );
      if (!m) return null;
      const [, indent, offset, tail] = m;
      lines.splice(
        i,
        1,
        `${indent}const walks = [...(marches[0] ? [[marches[0], marches[0].set + 500], [marches[0], marches[0].go + 40_000]] : []), [markets[0], markets[0].full + ${offset}]];`,
        `${indent}for (const [o, from] of walks) {${tail}`,
      );
    }
  }

  const out = lines.join('\n');
  const required = [
    'for (const o of [markets[0], marches[0]].filter(Boolean)) {',
    '{ skip: !marches.length }',
    'const walks = [...(marches[0] ?',
    'markets[0].full + ',
  ];
  for (const needle of required) if (!out.includes(needle)) return null;
  if ((out.match(/\{ skip: !marches\.length \}/g) ?? []).length !== 2) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return eol === '\n' ? out : out.replace(/\n/g, eol);
}
