// Merge resolver for lib/mail.ts.
//
// Upstream (theirs) moved the shared letter paper, sender and Resend retry loop
// into the new lib/letters.ts, and lib/mail.ts now only writes the code letter
// and calls carry()/sheet() from there.  This fork's mail.ts differs from the
// old base in two ways: the sender is MAIL_FROM or noreply@ the site's own
// domain instead of hello@tarifas.cab, and the masthead on the letter says
// ΤΑΡΙΦΑΣ ΗΡΑΚΛΕΙΟ instead of upstream's ΤΑΡΙΦΑΣ.  Since lib/letters.ts is a new
// upstream file (not editable from here), this resolver starts from upstream's
// mail.ts and keeps the fork's sender/masthead locally: it wraps upstream's
// paper with the fork masthead and sends with the fork's From address, using the
// same idempotency key, retries and mute() as upstream's carry().  Everything
// else (Letter type, sheet/paper, post(), logging, re-exported mails) is
// upstream's, and the fork's `mails` export from lib/mail.ts is kept for older
// fork callers (e.g. aporrito and the tests) although upstream moved it to
// lib/letters.ts.

function normalize(text) {
  return text.replace(/\r\n/g, '\n');
}

function eolOf(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/** A single-quoted TS string literal. */
function quote(value) {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
}

/** The masthead text of the fork/upstream HTML letter, e.g. "ΤΑΡΙΦΑΣ ΗΡΑΚΛΕΙΟ". */
function mastheadOf(source) {
  const m = /font-size:22px;font-weight:900">([^<]+)<\/td>/.exec(source);
  return m ? m[1] : null;
}

function parseSpecs(clause) {
  return clause.split(',').map((raw) => raw.trim()).filter(Boolean).map((spec) => {
    const isType = /^type\s+/.test(spec);
    const body = spec.replace(/^type\s+/, '').trim();
    const m = /^([\w$]+)(?:\s+as\s+([\w$]+))?$/.exec(body);
    return { spec, imported: m ? m[1] : null, local: m ? (m[2] || m[1]) : null, isType };
  });
}

/** Local binding names introduced by import declarations. */
function importedNames(text) {
  const names = new Set();
  const re = /^[ \t]*import\s+([\s\S]*?)\s+from\s+['"][^'"]+['"]\s*;/gm;
  for (const m of text.matchAll(re)) {
    const clause = m[1];
    const brace = /\{([^}]*)\}/.exec(clause);
    if (brace) for (const s of parseSpecs(brace[1])) if (s.local) names.add(s.local);
    const def = clause.replace(/\{[^}]*\}/, '').replace(/^type\s+/, '').replace(/,/g, ' ').trim();
    if (def && /^[\w$]+$/.test(def)) names.add(def);
  }
  return names;
}

function hasExportedMails(text) {
  return /\bexport\s+(?:const|let|var|async\s+function|function)\s+mails\b/.test(text)
    || /\bexport\s*\{[^}]*\bmails\b[^}]*\}/.test(text);
}

export default function resolve({ base, ours, theirs }) {
  if (typeof base !== 'string' || typeof ours !== 'string' || typeof theirs !== 'string') return null;
  const eol = eolOf(theirs);
  let text = normalize(theirs);
  if (!/\bexport\s+(?:async\s+)?function\s+letter\b/.test(text) || !/\bexport\s+async\s+function\s+post\b/.test(text)) return null;

  const masthead = mastheadOf(base) || 'ΤΑΡΙΦΑΣ';
  const brand = mastheadOf(ours) || 'ΤΑΡΙΦΑΣ ΗΡΑΚΛΕΙΟ';

  // 1. Rework the import from lib/letters.ts: carry becomes local (to use the
  //    fork's From), sheet is aliased as paper (so a local sheet wrapper can
  //    put the fork masthead on it), and the pieces our additions need stay.
  const lettersRe = /import\s*\{([^}]*)\}\s*from\s*(['"])\.\/letters\2\s*;/;
  const lm = lettersRe.exec(text);
  if (!lm) return null;
  const specs = parseSpecs(lm[1]);
  const kept = [], seen = new Set();
  let hasPaper = false;
  for (const spec of specs) {
    if (!spec.imported) { kept.push(spec.spec); continue; }
    if (spec.imported === 'carry') continue;
    if (spec.imported === 'sheet') {
      if (!hasPaper) { kept.push('sheet as paper'); hasPaper = true; }
      continue;
    }
    if (!seen.has(`import:${spec.imported}`)) {
      seen.add(`import:${spec.imported}`);
      kept.push(spec.spec);
    }
  }
  if (!hasPaper) kept.push('sheet as paper');
  for (const required of ['mails', 'mute', 'AGAIN']) {
    if (!seen.has(`import:${required}`)) { kept.push(required); seen.add(`import:${required}`); }
  }
  if (!seen.has('import:Letter')) kept.push('type Letter');
  const newLettersImport = `import { ${kept.join(', ')} } from './letters';`;
  text = text.slice(0, lm.index) + newLettersImport + text.slice(lm.index + lm[0].length);

  // 2. Make sure the local carry() has the helpers it needs.
  const extraImports = [];
  const names = importedNames(text);
  if (!names.has('key')) extraImports.push("import { key } from './keys';");
  if (!names.has('why')) extraImports.push("import { why } from './why';");
  if (!names.has('SITE')) extraImports.push("import { SITE } from './site';");

  // 3. Insert fork sender/masthead helpers and the re-export of mails.
  const helper = [
    '/** Where the code letters are sent from: MAIL_FROM, or noreply@ the site\'s own domain. */',
    "const FROM = process.env.MAIL_FROM || `noreply@${SITE.replace(/^https?:\\/\\/(www\\.)?/, '').replace(/[:/].*$/, '')}`; // resend.com/domains has to know the domain; MAIL_FROM overrides it",
    `/** The fork masthead; upstream's lib/letters.ts carries its own paper. */`,
    `const MASTHEAD = ${quote(masthead)}, BRAND = ${quote(brand)};`,
    'const sheet = (head: string, body: string) => paper(head, body).replace(`>${MASTHEAD}</td>`, `>${BRAND}</td>`);',
    '',
    '/** Hands a letter to Resend from this fork\'s address, as lib/letters.ts carry() does with upstream\'s: same retries and idempotency key, with the fork\'s From. */',
    "async function carry(to: string, name: string, what: Letter, waits = AGAIN): Promise<'sent' | 'failed'> {",
    "  let wrong = '';",
    "  const ask = { method: 'POST', headers: { authorization: `Bearer ${key('RESEND_API_KEY')}`, 'content-type': 'application/json', 'idempotency-key': name }, body: JSON.stringify({ from: `${NAME} <${FROM}>`, to, ...what }) };",
    '  for (const wait of waits) {',
    '    if (wait) await new Promise((ok) => setTimeout(ok, wait).unref());',
    "    const r = await fetch('https://api.resend.com/emails', { ...ask, signal: AbortSignal.timeout(10_000) }).catch((e: unknown) => why(e));",
    "    if (typeof r !== 'string' && r.ok) return 'sent';",
    "    const said = typeof r === 'string' ? null : await r.json().catch(() => null);",
    "    wrong = typeof r === 'string' ? r : `Resend ${r.status} ${said?.name || ''}: ${String(said?.message || '').slice(0, 200)}`;",
    '    // it was busy, or is still at it. Everything else stays wrong however often we ask, also when the letters of the day are used up',
    "    if (typeof r !== 'string' && r.status < 500 && !/^(rate_limit_exceeded|concurrent_idempotent_requests)$/.test(said?.name)) break;",
    '  }',
    '  mute(wrong);',
    "  return 'failed';",
    '}',
    ...(hasExportedMails(text) ? [] : [
      '',
      '/** Older fork callers still ask lib/mail.ts whether letters can go out; upstream moved mails to lib/letters.ts. */',
      'export { mails };',
    ]),
  ];

  const importLineRe = /^import\s+[^\n]*;[^\n]*(?:\n|$)/gm;
  let last = null;
  for (let m; (m = importLineRe.exec(text));) last = m;
  if (!last) return null;
  const insertAt = last.index + last[0].length;
  const inserted = [...extraImports, '', ...helper].join('\n') + '\n';
  text = text.slice(0, insertAt) + inserted + text.slice(insertAt);

  // Keep a short fork note in the header comments.
  const firstImport = /^import\s/m.exec(text);
  if (firstImport) {
    const note = "// Fork: code letters go out from MAIL_FROM (or noreply@ this site's domain) under the masthead ΤΑΡΙΦΑΣ ΗΡΑΚΛΕΙΟ; lib/letters.ts stays upstream's.\n";
    text = text.slice(0, firstImport.index) + note + text.slice(firstImport.index);
  }

  if (!text.includes('process.env.MAIL_FROM')) return null;
  if (!text.includes('from: `${NAME} <${FROM}>`')) return null;
  if (!text.includes('export { mails };') && !hasExportedMails(text)) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(text)) return null;

  return eol === '\n' ? text : text.replace(/\n/g, eol);
}
