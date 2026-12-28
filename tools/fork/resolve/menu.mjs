// Resolver for conflicts in src/ui/menu.js.
//
// The fork (ours) turned the menu into the Heraklion edition: branded title and
// lead, no road signs to other cities, no social/advertiser links, no Instagram
// tow, solo/talkless handling, fork links in the foot, key labels in the how-to,
// and the "how" page made talk-aware. Upstream (theirs) adds the news module,
// keeps the friend code around when the server says they are new (`stay`), the
// `anew` old-shift text (it still counts the other cities via `onwards`), the
// news and move pages, the `move`/`comes` flow with `handed()`, and tweaks the
// how-to text.
//
// Start from theirs (so upstream new features, imports, and text survive) and
// apply the fork-only changes semantically. If an anchor is missing, return
// null instead of guessing or emitting conflict markers.
export default function resolve({ path, base, ours, theirs } = {}) {
  if (typeof theirs !== 'string' || typeof ours !== 'string' || typeof base !== 'string') return null;
  if (!theirs) return null;

  const crlf = theirs.includes('\r\n');
  let out = crlf ? theirs.replace(/\r\n/g, '\n') : theirs;

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const importLine = (spec) =>
    new RegExp(`^import\\s+\\{[^}]*\\}\\s+from\\s+(['"])${escapeRe(spec)}\\1;?[ \\t]*$`, 'm');

  const must = (re, replacement, label) => {
    if (!re.test(out)) throw new Error(`missing anchor: ${label}`);
    const next = typeof replacement === 'function' ? out.replace(re, replacement) : out.replace(re, replacement);
    if (next === out) throw new Error(`no change: ${label}`);
    out = next;
  };

  /** Change the named specifiers of an existing import. */
  const editImport = (spec, { remove = [], add = [] } = {}) => {
    const re = importLine(spec);
    const m = out.match(re);
    if (!m) throw new Error(`missing import: ${spec}`);
    let names = m[0]
      .match(/\{([^}]*)\}/)[1]
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
    names = names.filter((n) => !remove.includes(n));
    for (const n of add) if (!names.includes(n)) names.push(n);
    out = out.replace(re, () => `import { ${names.join(', ')} } from '${spec}';`);
  };

  /** Remove an entire import line. */
  const dropImport = (spec) => {
    const re = importLine(spec);
    const m = out.match(re);
    if (!m) throw new Error(`missing import: ${spec}`);
    const lineRe = new RegExp(re.source + '\\r?\\n?', 'm');
    out = out.replace(lineRe, '');
  };

  try {
    // ---- imports: drop what only fed the removed signposts / Instagram tow,
    // add the fork's branding links + talk-aware helpers.
    dropImport('#look');
    dropImport('../game/follow.js');
    dropImport('../street/onward.js');
    dropImport('./touch.js');
    // `depart` only served the removed city links; `onwards` still counts the
    // cities for upstream's `anew` old-shift text.
    editImport('../cities/signs.js', { remove: ['depart'] });
    editImport('./bits.js', { add: ['passName', 'talkless'] });

    // links.js does not exist upstream; the fork owns it.
    {
      const re = importLine('../cities/signs.js');
      const m = out.match(re);
      if (!m) throw new Error('missing signs import for links insertion');
      out = out.replace(re, () => `${m[0]}\nimport { AUTHOR, AUTHOR_URL, REPO_URL, UPSTREAM, UPSTREAM_URL } from '../links.js';`);
    }
    // Fork keybinds: how-to key hints follow the player's bindings.
    {
      const bits = /^import \{[^}]*\} from '\.\/bits\.js';[ \t]*$/m.exec(out);
      if (!bits) throw new Error('missing bits import');
      const end = bits.index + bits[0].length;
      if (!out.includes("import { keyLabel } from './keybinds.js';")) out = out.slice(0, end) + `\nimport { keyLabel } from './keybinds.js';` + out.slice(end);
    }

    // ---- module constants
    // No public mail/Twitter footer, no Instagram tow.
    must(
      /^(?:\/\*\* Whose game it is, at the foot of it\. \*\/\n)?const MAIL = [^\n]*\n/m,
      '',
      'mail/twitter constants'
    );
    must(
      /^(?:\/\*\* What the cab has in tow[^\n]*\*\/\n)?const TOW = [^\n]*\n/m,
      '',
      'Instagram tow constant'
    );

    must(
      /^const WORN = [^\n]*\n/m,
      (line) =>
        `${line}` +
        `const SOLO = process.env.NEXT_PUBLIC_SOLO === '1';\n` +
        `const NO_TALK = 'Με πάσο του μιλάτε στο μικρόφωνο και σας απαντάει. Ο ασύρματος είναι για τους άλλους ταρίφες, δωρεάν.';\n` +
        `const NO_TALK_OFF = 'Χωρίς κουβέντα: ο πελάτης σας λέει πού πάει και τον πάτε εσείς.'; // solo edition, or a server without keys: no pass and no wireless to speak of\n`,
      'solo/talkless constants'
    );

    // HOW becomes talk-aware while keeping upstream's wording changes.
    must(/const HOW = `/ , 'const HOW = (noTalk) => `', 'HOW header');
    must(
      /(<li class="no-talk">)[\s\S]*?(<\/li>)/,
      (_m, open, close) => `${open}\${noTalk}${close}`,
      'HOW no-talk item'
    );

    // The fork does not offer road signs to other cities.
    {
      const start = out.indexOf('/** Where else one can drive:');
      const end = out.indexOf('const READ = 1000;', start);
      if (start < 0 || end < 0) throw new Error('missing signs() block');
      out = out.slice(0, start) + out.slice(end);
    }

    // ---- constructor: state, branding, sign removal, footer
    must(
      /Object\.assign\(this, \{ hud, start, again: !!was, fit: false, going: false, may: false, can: null \}\);/,
      'Object.assign(this, { hud, start, again: !!was, fit: false, going: false, may: false, can: null, talkless: SOLO });',
      'constructor state'
    );

    must(
      /<h1 aria-label="[^"]*"><span>ΤΑΡΙ<\/span><span>ΦΑΣ<\/span><\/h1>/,
      '<h1 aria-label="Ταρίφας Ηράκλειο"><span>ΤΑΡΙ</span><span>ΦΑΣ</span><em>ΗΡΑΚΛΕΙΟ</em></h1>',
      'branded title'
    );
    must(
      /^[ \t]*<p class="lead">[^\n]*$/m,
      (line) => {
        const indent = line.match(/^[ \t]*/)[0];
        return `${indent}<p class="lead"><span>Οδηγείτε ταξί \${SIGNS[CITY.id].in ?? 'στην αληθινή ' + SIGNS[CITY.id].is}, χωρίς GPS.</span> <span>\${SOLO ? 'Σε αυτή τη δωρεάν έκδοση οδηγείτε μόνος, με την κίνηση της πόλης.' : 'Τα άλλα ταξί τα οδηγούν παίκτες.'}</span></p>`;
      },
      'branded lead'
    );

    must(/hud\.follows \? TOW : ''/, "''", 'tow in road');
    must(/\$\{signs\(\)\}/, '', 'signs in begin');
    must(
      /<button data-page="code">/,
      "<button data-page=\"code\"\${SOLO ? ' hidden' : ''}>",
      'code button solo hiding'
    );
    must(
      /^[ \t]*<p class="foot">[^\n]*$/m,
      (line) => {
        const indent = line.match(/^[ \t]*/)[0];
        return `${indent}<p class="foot"><a class="friends" href="/filoi" target="_blank" hidden>Φέρτε φίλους</a> <a href="\${UPSTREAM_URL}" target="_blank" rel="noopener">Fork του \${UPSTREAM}</a> <a href="\${REPO_URL}" target="_blank" rel="noopener">Πηγαίος κώδικας</a> <a href="/aporrito" target="_blank">Τι κρατάμε</a> <span class="by" style="white-space:nowrap">Φτιαγμένο από τον <a href="\${AUTHOR_URL}" target="_blank" rel="noopener">\${AUTHOR}</a></span></p></div>`;
      },
      'fork footer'
    );

    // No road sign links, no observer that hangs them, no Instagram/tow hooks.
    must(
      /\n[ \t]*this\.links = \[\.\.\.m\.querySelectorAll\('\.signs a'\)\];[\s\S]*?\n[ \t]*hud\.root\.append\(m\);/,
      '\n    hud.root.append(m);',
      'sign links setup'
    );
    must(/^[ \t]*if \(this\.links\.length\) this\.sketch\(\)[^\n]*\n/m, '', 'sign sketch observer');
    must(/^[ \t]*this\.at\('\.insta'\)\.onclick = [^\n]*\n/m, '', 'Instagram foot hook');
    must(
      /^[ \t]*if \(this\.at\('a\.tow'\)\) this\.at\('a\.tow'\)\.onclick = [^\n]*\n/m,
      '',
      'Instagram tow hook'
    );

    // No signs room / sketch / hang methods.
    {
      const start = out.indexOf('  /** How many pixels on the left');
      const end = out.indexOf('  progress(p) {', start);
      if (start < 0 || end < 0) throw new Error('missing room/sketch/hang block');
      out = out.slice(0, start) + out.slice(end);
    }

    // No tow progress, no tow cleanup on ready.
    must(
      /^[ \t]*const tow = this\.at\('\.tow:not\(\.on\)'\);\n[ \t]*if \(tow && p >= ROOM\)[^\n]*\n/m,
      '',
      'progress tow'
    );
    must(/\.tow, \.via/, '.via', 'ready tow removal');

    // ---- talks(): fork talkless/solo gating, keeping upstream's stay() line.
    must(
      /const \{ think, own, paid, told, air, plain, brings, friends \} = \(this\.can = can\), m = this\.e;\n/,
      `const { think, own, paid, told, air, plain, brings, friends } = (this.can = can), m = this.e, off = talkless(can);\n` +
        `    this.talkless = off;\n`,
      'talks destructure'
    );
    must(
      /this\.at\('\.friends'\)\.hidden = !brings && !friends\?\.pass;/,
      "this.at('.friends').hidden = (!brings && !friends?.pass) || off;",
      'friends link gating'
    );
    must(
      /this\.at\('\[data-page=code\]'\)\.hidden = !!paid \|\| DEAF;/,
      "this.at('[data-page=code]').hidden = !!paid || DEAF || off;",
      'code button gating'
    );
    must(
      /^([ \t]*)if \(DEAF\) this\.at\('\.chrome'\)\.href = chrome\(\);\n/m,
      (line, indent) =>
        `${indent}if (this.sheets.kind === 'how' && this.sheets.e) this.sheets.e.querySelector('li.no-talk').textContent = this.noTalk();\n${line}`,
      'refresh talkless how-to text'
    );

    // noTalk(): what the how-to page says to somebody who does not talk.
    must(
      /(\n[ \t]*\/\*\* Somebody has opened the link in the letter)/,
      (_m, at) =>
        `\n  /** What the how-to page says to somebody who does not talk to the passengers. */\n` +
        `  noTalk() {\n` +
        `    return SOLO || this.talkless ? NO_TALK_OFF : NO_TALK;\n` +
        `  }` +
        at,
      'noTalk method'
    );

    // ---- letter / pass / offer: keep passName + talkless guard
    // Upstream now handles both the pass code from the letter and a move code
    // from another device (`handed()`). Without talk a pass code cannot be used,
    // but moving progress between devices does not depend on talk, so only the
    // code path is gated by `talkless`.
    must(
      /if \(!\(code \|\| move\) \|\| DEAF\) return; \/\/ there the way to Chrome takes it along/,
      'if (!(code || move) || DEAF || this.talkless) return; // there the way to Chrome takes it along, and without talk/server no code or device move can be used',
      'letter guard'
    );
    must(/name \? CREST \+ esc\(name\)/, 'name ? CREST + esc(passName(name))', 'pass name');
    // Fork pass name hover title. Upstream used to draw the copy-code button inline
    // (`const b = e.querySelector('button');`); newer versions delegate it to
    // `secret(code, ...)`, so anchor on whichever copy-code line is present.
    {
      const oldCopy = /\n([ \t]*)const b = e\.querySelector\('button'\);/;
      const newCopy = /\n([ \t]*)if \(code\) e\.append\(secret\(code, 'Πάσο για άλλη συσκευή'\)\);/;
      const title = (indent) =>
        `\n${indent}if (name) e.querySelector('b').title = name; // the whole name of the pass on hover; «Excellence» fits where it stands`;
      if (oldCopy.test(out)) {
        out = out.replace(oldCopy, (_m, indent) => title(indent) + `\n${indent}const b = e.querySelector('button');`);
      } else if (newCopy.test(out)) {
        out = out.replace(newCopy, (_m, indent) => title(indent) + `\n${indent}if (code) e.append(secret(code, 'Πάσο για άλλη συσκευή'));`);
      } else {
        throw new Error('missing anchor: pass hover title');
      }
    }
    must(
      /name: fine\.name\.replace\(\/\^Ταρίφας \/, ''\)/,
      'name: passName(fine.name)',
      'offer passName'
    );

    // ---- how page: talk-aware HOW, keeping upstream's news route untouched.
    must(
      /if \(kind === 'how'\) return void this\.sheets\.show\('how', from, HOW\)\.querySelector\('ol'\)\.after\(keyList\(\)\);/,
      `if (kind === 'how') {\n` +
        `      const e = this.sheets.show('how', from, HOW(this.noTalk()));\n` +
        `      e.querySelector('ol').after(keyList());\n` +
        `      return;\n` +
        `    }`,
      'how page'
    );

    // Fork keybinds: how-to key hints follow the player's bindings.
    if (!out.includes("keyLabel('talk')")) {
      if (!out.includes('<kbd>Space</kbd>')) throw new Error('missing talk key in HOW');
      out = out.replace(/<kbd>Space<\/kbd>/g, "<kbd>${keyLabel('talk')}</kbd>");
    }
    if (!out.includes("keyLabel('arrow')")) {
      if (!out.includes('<kbd>T</kbd>')) throw new Error('missing arrow key in HOW');
      out = out.replace(/<kbd>T<\/kbd>/g, "<kbd>${keyLabel('arrow')}</kbd>");
    }
    if (!out.includes("import { keyLabel } from './keybinds.js';") || !out.includes("keyLabel('talk')") || !out.includes("keyLabel('arrow')")) return null;

    // `friend` only served the removed signs; drop the unused specifier if
    // upstream has not started using it elsewhere in the menu.
    {
      const re = importLine('./where.js');
      const m = out.match(re);
      if (m && !/\bfriend\s*\(/.test(out.replace(m[0], ''))) {
        editImport('./where.js', { remove: ['friend'] });
      }
    }

    if (/^(<{7}|={7}|>{7})/m.test(out)) return null;
    return crlf ? out.replace(/\n/g, '\r\n') : out;
  } catch {
    return null;
  }
}
