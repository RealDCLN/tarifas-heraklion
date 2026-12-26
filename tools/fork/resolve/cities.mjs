// Merge resolver for lib/cities.ts.
//
// Upstream (theirs) moved the admin's scout cookie onto accounts: letIn(who: Me)
// and scouts() check the database, and cities()/opened()/goOn() read settings
// and doors through the database.  This fork is solo and has no database for
// the public game: every city whose map is built is open to everybody, with the
// first city (Heraklion) always listed and unbuilt cities hidden.  The resolver
// starts from upstream's file, overrides the three city-list/redirect functions
// with the fork's no-database rule, keeps upstream's new letIn()/scouts() APIs
// (and the fork's `last` helper), and drops the imports that are no longer used.

function normalize(text) {
  return text.replace(/\r\n/g, '\n');
}

function eolOf(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/** Index of the '}' that closes the '{' at `open`, skipping strings, templates and comments. */
function matchBrace(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '/' && next === '/') {
      const end = text.indexOf('\n', i + 2);
      if (end < 0) return -1;
      i = end;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      for (i++; i < text.length; i++) {
        if (text[i] === '\\') { i++; continue; }
        if (quote === '`' && text[i] === '$' && text[i + 1] === '{') {
          const end = matchBrace(text, i + 1);
          if (end < 0) return -1;
          i = end;
          continue;
        }
        if (text[i] === quote) break;
      }
      if (i >= text.length) return -1;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** End index of the top-level semicolon that ends the statement at `start`, skipping strings and comments. */
function statementEnd(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '/' && next === '/') {
      const end = text.indexOf('\n', i + 2);
      if (end < 0) return -1;
      i = end;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      for (i++; i < text.length; i++) {
        if (text[i] === '\\') { i++; continue; }
        if (quote === '`' && text[i] === '$' && text[i + 1] === '{') {
          const end = matchBrace(text, i + 1);
          if (end < 0) return -1;
          i = end;
          continue;
        }
        if (text[i] === quote) break;
      }
      if (i >= text.length) return -1;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    else if (ch === ';' && depth === 0) return i;
  }
  return -1;
}

function locateFunction(text, name) {
  const re = new RegExp(`(?:^|\\n)(?:export\\s+)?(?:async\\s+)?function\\s+${name}\\b`);
  const m = re.exec(text);
  if (!m) return null;
  const open = text.indexOf('{', m.index + m[0].length);
  if (open < 0) return null;
  const close = matchBrace(text, open);
  if (close < 0) return null;
  return { open, close };
}

/** Replaces the body of `function name(...)` (keeping the upstream signature and return type). */
function setFunctionBody(text, name, lines) {
  const loc = locateFunction(text, name);
  if (!loc) return null;
  const body = ['', ...lines.map((line) => (line ? `  ${line}` : '')), ''].join('\n');
  return text.slice(0, loc.open + 1) + body + text.slice(loc.close);
}

function replaceOpened(text) {
  const lines = [
    '// Every city whose map is here is open to everybody. A city without a map stays hidden.',
    'return built().filter((id) => id !== FIRST);',
  ];
  const doc = '/** Those that everybody may see, besides the first one: search engines hear of them. In this fork every city with a map is open to everybody (no database needed). */';
  const loc = locateFunction(text, 'opened');
  if (loc) {
    const body = ['', ...lines.map((line) => `  ${line}`), ''].join('\n');
    let out = text.slice(0, loc.open + 1) + body + text.slice(loc.close);
    return setDocAboveFunction(out, 'opened', doc);
  }
  // Upstream declares it as: export const opened = async () => ...;
  const m = /^export\s+const\s+opened\b/m.exec(text);
  if (!m) return null;
  let start = m.index;
  const end = statementEnd(text, start);
  if (end < 0) return null;
  const before = text.slice(0, start);
  const oldDoc = /\/\*\*[^\n]*\*\/\n$/.exec(before);
  if (oldDoc) start -= oldDoc[0].length;
  const decl = [
    doc,
    'export async function opened(): Promise<Id[]> {',
    ...lines.map((line) => `  ${line}`),
    '}',
  ].join('\n');
  return text.slice(0, start) + decl + text.slice(end + 1);
}

/** Replaces the single-line doc comment immediately above a function, if there is one. */
function setDocAboveFunction(text, name, doc) {
  const m = new RegExp(`(?:^|\\n)((?:export\\s+)?(?:async\\s+)?function\\s+${name}\\b)`).exec(text);
  if (!m) return text;
  const fnStart = m.index + (m[0][0] === '\n' ? 1 : 0);
  const before = text.slice(0, fnStart);
  const oldDoc = /\/\*\*[^\n]*\*\/\n$/.exec(before);
  if (!oldDoc) return text;
  return before.slice(0, oldDoc.index) + doc + '\n' + text.slice(fnStart);
}

function ensureLast(text) {
  if (/\bexport\s+(?:const|let|var|async\s+function|function)\s+last\b/.test(text)) return text;
  const line = [
    '/** The one they last drove in, if they still may. */',
    'export const last = async () => cityOf((await cookies()).get(COOKIE)?.value);',
  ].join('\n');
  const marker = /\nexport\s+type\s+Asked\b/.exec(text);
  if (marker) return text.slice(0, marker.index + 1) + line + '\n' + text.slice(marker.index + 1);
  return text.replace(/\s*$/, '\n') + line + '\n';
}

/** The cached doors helper is only used by upstream's opened()/goOn(); drop it when the fork overrides leave it unused. */
function dropUnusedWays(text) {
  const m = /^const\s+ways\b[^\n]*;[ \t]*\n/m.exec(text);
  if (!m) return text;
  const rest = text.slice(0, m.index) + text.slice(m.index + m[0].length);
  if (/\bways\b/.test(rest)) return text;
  let start = m.index;
  const before = text.slice(0, start);
  const comment = /\/\*\*[^\n]*\*\/\n$/.exec(before);
  if (comment) start -= comment[0].length;
  return text.slice(0, start) + rest.slice(m.index);
}

function updateHeader(text) {
  const header = [
    '// Which cities there are for whoever asks: the first one (Heraklion, in this fork), and every other one that has its map here (Athens, the city of the original, and Thessaloniki).',
    '// In this fork every city with a map is open to everybody, with no database needed (the public solo build has none); a city without a map stays hidden.',
    "// Upstream's admin scout cookie (letIn, scouts) is kept for /admin and callers of the upstream API, though the list of cities no longer waits on it.",
    '',
  ].join('\n');
  const old = /^\/\/ Which cities there are for whoever asks:[^\n]*\n/m;
  if (old.test(text)) return text.replace(old, header);
  return header + text;
}

function specifierLocal(spec) {
  const body = spec.trim().replace(/^type\s+/, '');
  const parts = body.split(/\s+as\s+/);
  return (parts[1] || parts[0] || '').trim();
}

/** Removes named imports that are not referenced outside the import lines (handles `type X` and `X as Y`), in place. */
function pruneNamedImports(text) {
  const importRe = /^[ \t]*import\s+(type\s+)?\{([^}]*)\}\s+from\s+(['"][^'"]+['"])\s*;[^\n]*(?:\n|$)/gm;
  const found = [];
  for (let m; (m = importRe.exec(text));) {
    const full = m[0];
    const semi = full.indexOf(';');
    const lineEnd = full.indexOf('\n', semi);
    found.push({
      start: m.index,
      end: m.index + full.length,
      typeKeyword: m[1] || '',
      clause: m[2],
      source: m[3],
      trailing: full.slice(semi + 1, lineEnd < 0 ? undefined : lineEnd),
      endedWithNewline: lineEnd >= 0,
    });
  }
  if (!found.length) return text;

  // Text outside import declarations, used to decide which bindings are still referenced.
  let code = '', last = 0;
  for (const f of found) { code += text.slice(last, f.start); last = f.end; }
  code += text.slice(last);

  let out = '';
  last = 0;
  for (const f of found) {
    out += text.slice(last, f.start);
    const kept = [];
    for (const raw of f.clause.split(',')) {
      const spec = raw.trim();
      if (!spec) continue;
      const local = specifierLocal(spec);
      if (local && new RegExp(`\\b${local.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(code)) kept.push(spec);
    }
    if (kept.length) {
      out += `${f.typeKeyword ? 'import type' : 'import'} { ${kept.join(', ')} } from ${f.source};${f.trailing}${f.endedWithNewline ? '\n' : ''}`;
    }
    last = f.end;
  }
  out += text.slice(last);
  return out;
}

export default function resolve({ base, ours, theirs }) {
  if (typeof base !== 'string' || typeof ours !== 'string' || typeof theirs !== 'string') return null;
  const eol = eolOf(theirs);
  let text = normalize(theirs);
  if (!/\bexport\s+async\s+function\s+cities\b/.test(text)) return null;

  text = updateHeader(text);

  let next = setFunctionBody(text, 'cities', [
    '// Every city whose map is here is open to everybody. A city without a map stays hidden.',
    'const have = built();',
    'return IDS.filter((id) => id === FIRST || have.includes(id));',
  ]);
  if (next == null) return null;
  text = next;

  next = replaceOpened(text);
  if (next == null) return null;
  text = next;

  next = setFunctionBody(text, 'goOn', [
    'const jar = await cookies(), at = cityOf(jar.get(COOKIE)?.value);',
    'if (at === FIRST || !built().includes(at)) return;',
    'await leadTo(at, asked);',
  ]);
  if (next == null) return null;
  text = setDocAboveFunction(next, 'goOn', '/** Whoever last drove in another city goes on there, if they can. In this fork every built city is open to everybody, so no database is needed to decide. */');
  text = text.replace(
    /\/\*\* Whether that cookie is still an admin's\.[^\n]*\*\//,
    "/** Whether that cookie is still an admin's. It never throws and waits at most PATIENCE milliseconds: when the database is silent it says false. */",
  );

  text = ensureLast(text);
  text = dropUnusedWays(text);
  text = pruneNamedImports(text);

  if (!/\bexport\s+(?:async\s+)?function\s+cities\b/.test(text)) return null;
  if (!/\bexport\s+async\s+function\s+opened\b/.test(text)) return null;
  if (!/\bexport\s+async\s+function\s+goOn\b/.test(text)) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(text)) return null;

  return eol === '\n' ? text : text.replace(/\n/g, eol);
}
