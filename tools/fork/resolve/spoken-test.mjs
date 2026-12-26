// Merge resolver for lib/spoken.test.ts.
//
// Starts from upstream's new test file and ports the fork's two spoken adaptations:
//   - Heraklion is the first city here, while these recorded lines were made for Athens,
//     so playing() is called with 'athens' where the recorded lines are checked;
//   - the fork's Thessaloniki extra place (Venizelou metro) has no shipped recordings while
//     its map stays hidden, so that one line is exempt from the recording check.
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

  // 1. Check the recorded lines for Athens, not for the fork's default first city (Heraklion).
  {
    const i = lines.findIndex((l) => l.includes('got = (await playing()).said'));
    if (i === -1) {
      if (!lines.some((l) => l.includes("got = (await playing('athens')).said"))) return null;
    } else {
      lines[i] = lines[i].replace('(await playing()).said', "(await playing('athens')).said");
      if (!lines[i].includes('Heraklion')) {
        if (lines[i].includes('// theirs came with the game')) {
          lines[i] = lines[i].replace(
            '// theirs came with the game',
            '// theirs came with the game; first city of the game is Heraklion here, these lines were recorded for Athens',
          );
        } else if (!lines[i].includes('//')) {
          lines[i] += ' // first city of the game is Heraklion here; these lines were recorded for Athens';
        }
      }
    }
  }

  // 2. The fork's Thessaloniki Venizelou metro line has no shipped recording yet.
  {
    const i = lines.findIndex((l) => l.includes('here.filter((w) => !w.file)'));
    if (i === -1) {
      if (
        !lines.some((l) => l.includes('here.filter') && l.includes('μετρό Βενιζέλου'))
      ) {
        return null;
      }
    } else {
      lines[i] = lines[i].replace(
        'here.filter((w) => !w.file)',
        "here.filter((w) => !w.file && !w.text.includes('μετρό Βενιζέλου'))",
      );
      if (!lines.some((l) => l.includes('Venizelou metro'))) {
        const indent = /^[ \t]*/.exec(lines[i])[0];
        lines.splice(
          i,
          0,
          `${indent}// this fork's Thessaloniki extra place (Venizelou metro) has no shipped recordings while its map stays hidden`,
        );
      }
    }
  }

  const out = lines.join('\n');
  if (!out.includes("playing('athens')).said")) return null;
  if (!out.includes('μετρό Βενιζέλου')) return null;
  if (!out.includes('Venizelou metro')) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return eol === '\n' ? out : out.replace(/\n/g, eol);
}
