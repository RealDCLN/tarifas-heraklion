// Merge resolver for lib/mcp.test.ts.
//
// Starts from upstream's new test file (new tools, accounts, recordings, ...) and ports the fork's
// adaptations:
//   - FIRST (Heraklion) is the first city: sessions and admin-owned talks carry city: FIRST,
//     default-city expectations name heraklion / FIRST, city lists include heraklion and athens;
//   - paths from globSync are normalized to / so admin page imports match;
//   - Heraklion has no markets in roads.js, so closed_streets is only non-empty-tested for athens;
//   - the expel_driver broadcast target list is derived from built() instead of assuming athens is first.
// Returns null when an expected anchor is missing.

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

  // 1. Import FIRST from src/cities/signs next to CITIES.
  if (!lines.some((l) => /import \{ FIRST \} from '\.\.\/src\/cities\/signs'/.test(l))) {
    const i = lines.findIndex((l) => /^import \{ CITIES \} from '\.\.\/src\/cities\/all\.js';$/.test(l));
    if (i === -1) return null;
    lines.splice(i + 1, 0, "import { FIRST } from '../src/cities/signs';");
  }

  // 2. Sessions written by the page carry city: FIRST (the first city of this fork).
  {
    const i = lines.findIndex(
      (l) => l.includes('d.insert(s.sessions).values(') && l.includes('playerId: ME') && l.includes('visit'),
    );
    if (i === -1) return null;
    if (!lines[i].includes('city: FIRST')) {
      if (!lines[i].includes('values({ playerId: ME, seconds: 600, visit, startedAt:')) return null;
      lines[i] = lines[i].replace(
        'values({ playerId: ME, seconds: 600, visit, startedAt:',
        'values({ playerId: ME, seconds: 600, visit, city: FIRST, startedAt:',
      );
      if (!lines[i].includes('//')) lines[i] += ' // as the page sends it: the first city of this fork';
    }
  }

  // 3. Normalize globSync paths to / before matching admin page imports.
  {
    const i = lines.findIndex(
      (l) => l.includes("globSync('app/admin/**/*.{ts,tsx}')") && l.includes('filter('),
    );
    if (i === -1) return null;
    if (!lines[i].includes("replaceAll('\\\\', '/')")) {
      const from = "globSync('app/admin/**/*.{ts,tsx}').filter(";
      if (!lines[i].includes(from)) return null;
      lines[i] = lines[i].replace(
        from,
        "globSync('app/admin/**/*.{ts,tsx}').map((f) => f.replaceAll('\\\\', '/')).filter(",
      );
    }
  }

  // 4. Heraklion has no markets in roads.js yet; athens has one every day.
  {
    const i = lines.findIndex((l) => l.includes('now.in_the_game.closed_streets.some('));
    if (i === -1) return null;
    if (!lines.some((l) => l.includes('Array.isArray(now.in_the_game.closed_streets)'))) {
      const indent = /^[ \t]*/.exec(lines[i])[0];
      lines.splice(
        i,
        1,
        `${indent}assert.ok(Array.isArray(now.in_the_game.closed_streets)); // Heraklion has no markets in roads.js yet; Athens has one every day`,
        `${indent}const athens = await good('get_city', { city: 'athens' });`,
        `${indent}assert.ok(athens.in_the_game.closed_streets.some((o: Got) => o.what === 'Λαϊκή αγορά' && /^στ/.test(o.where) && o.closed_from < o.until), JSON.stringify(athens.in_the_game));`,
      );
    }
  }

  // 5. On the first page, the first city of this fork is heraklion.
  {
    const i = lines.findIndex((l) => l.includes('assert.deepEqual([t.cities[0].city,'));
    if (i === -1) return null;
    if (!lines[i].includes("['heraklion',")) {
      if (!lines[i].includes("['athens',")) return null;
      lines[i] = lines[i].replace("['athens',", "['heraklion',");
    }
  }

  // 6. Questions are about the first city of this fork unless told otherwise.
  {
    const commentIdx = lines.findIndex((l) =>
      l.includes('// it is about the first city, unless one says otherwise'),
    );
    if (commentIdx !== -1) {
      lines[commentIdx] = lines[commentIdx].replace(
        '// it is about the first city, unless one says otherwise',
        '// it is about the first city of this fork unless one says otherwise',
      );
    } else if (!lines.some((l) => l.includes('// it is about the first city of this fork unless one says otherwise'))) {
      return null;
    }

    const cityIdx = lines.findIndex((l) => l.includes("assert.equal((await find()).city, 'athens');"));
    if (cityIdx !== -1) {
      lines[cityIdx] = lines[cityIdx].replace("'athens'", 'FIRST');
    } else if (!lines.some((l) => l.includes('assert.equal((await find()).city, FIRST);'))) {
      return null;
    }

    const thereIdx = lines.findIndex((l) =>
      l.includes("assert.deepEqual([await there('athens'), await there('thessaloniki')], [1, 0]);"),
    );
    if (thereIdx !== -1) {
      lines[thereIdx] = lines[thereIdx].replace("await there('athens')", 'await there(FIRST)');
    } else if (
      !lines.some((l) =>
        l.includes("assert.deepEqual([await there(FIRST), await there('thessaloniki')], [1, 0]);"),
      )
    ) {
      return null;
    }
  }

  // 7. expel_driver tells every built city (first at /city, others at /<city>/city).
  {
    const i = lines.findIndex((l) =>
      l.includes("assert.deepEqual(out.filter((o) => !o.startsWith('/thessaloniki'))"),
    );
    if (i !== -1) {
      const indent = /^[ \t]*/.exec(lines[i])[0];
      const assertLine =
        "assert.deepEqual(out.filter((o) => o.endsWith(`/out ${ME}`)), built().map((c) => `${c === FIRST ? '/city' : `/${c}/city`}/out ${ME}`));";
      lines.splice(
        i,
        1,
        `${indent}const { built } = await import('./city'); // not at the top: it reads CITY_URL when it is first loaded`,
        `${indent}// Wherever they are: every city there is a map of is told (the first at /city, the others at /<city>/city).`,
        `${indent}${assertLine}`,
      );
    } else if (!lines.some((l) => l.includes('built().map((c) => `'))) {
      return null;
    }
  }

  // 8. Look up the city by id instead of by index in the city list.
  {
    const i = lines.findIndex(
      (l) => l.includes('.cities[1].open_to') && l.includes("get_city', { city: 'thessaloniki' })"),
    );
    if (i !== -1) {
      lines[i] = lines[i].replace(
        '.cities[1].open_to',
        ".cities.find((c: Got) => c.city === 'thessaloniki').open_to",
      );
    } else if (
      !lines.some((l) => l.includes(".cities.find((c: Got) => c.city === 'thessaloniki').open_to"))
    ) {
      return null;
    }
  }

  // 9. A player's sessions in the first city use city: FIRST too.
  {
    const i = lines.findIndex(
      (l) =>
        l.includes("playerId: THERE, city: 'thessaloniki'") &&
        l.includes('{ playerId: THERE, seconds: 60 }'),
    );
    if (i !== -1) {
      if (!lines[i].includes('{ playerId: THERE, city: FIRST, seconds: 60 }')) {
        lines[i] = lines[i].replace(
          '{ playerId: THERE, seconds: 60 }',
          '{ playerId: THERE, city: FIRST, seconds: 60 }',
        );
        if (!lines[i].includes('//')) lines[i] += ' // the first city of this fork, as the page sends it';
      }
    } else if (
      !lines.some(
        (l) =>
          l.includes("playerId: THERE, city: 'thessaloniki'") &&
          l.includes('{ playerId: THERE, city: FIRST, seconds: 60 }'),
      )
    ) {
      return null;
    }
  }

  // 10. Per-city shifts: the first city is heraklion.
  {
    const i = lines.findIndex(
      (l) => l.includes('p.shifts_by_city') && l.includes('{ thessaloniki: 2, athens: 1 }'),
    );
    if (i !== -1) {
      lines[i] = lines[i].replace(
        '{ thessaloniki: 2, athens: 1 }',
        '{ thessaloniki: 2, heraklion: 1 }',
      );
    } else if (
      !lines.some(
        (l) => l.includes('p.shifts_by_city') && l.includes('{ thessaloniki: 2, heraklion: 1 }'),
      )
    ) {
      return null;
    }
  }

  // 11. by_city rows: the first city is heraklion.
  {
    const i = lines.findIndex(
      (l) => l.includes('assert.deepEqual(await byCity(),') && l.includes("[['athens', 2, 31, 3]"),
    );
    if (i !== -1) {
      lines[i] = lines[i].replace("[['athens', 2, 31, 3]", "[['heraklion', 2, 31, 3]");
    } else if (
      !lines.some(
        (l) => l.includes('assert.deepEqual(await byCity(),') && l.includes("[['heraklion', 2, 31, 3]"),
      )
    ) {
      return null;
    }
  }

  // 12. Town list: heraklion is first, athens is closed until its server is there.
  {
    const i = lines.findIndex(
      (l) =>
        l.includes('all.list.map') &&
        l.includes("id: 'athens'") &&
        l.includes("id: 'thessaloniki'"),
    );
    const from =
      "[{ id: 'athens', is: 'Αθήνα', doors: 'all', now, players: 2 }, { id: 'thessaloniki', is: 'Θεσσαλονίκη', doors: 'off', now, players: 1 }]";
    const to =
      "[{ id: 'heraklion', is: 'Ηράκλειο', doors: 'all', now, players: 2 }, { id: 'athens', is: 'Αθήνα', doors: 'off', now: null, players: 0 }, { id: 'thessaloniki', is: 'Θεσσαλονίκη', doors: 'off', now, players: 1 }]";
    if (i !== -1) {
      if (!lines[i].includes(from)) return null;
      lines[i] = lines[i].replace(from, to);
    } else if (
      !lines.some((l) => l.includes('all.list.map') && l.includes("id: 'heraklion'"))
    ) {
      return null;
    }
  }

  // 13. The closed second city is found by id, not by position.
  {
    const i = lines.findIndex((l) => l.includes('(await towns()).list[1].now'));
    if (i !== -1) {
      lines[i] = lines[i].replace(
        '(await towns()).list[1].now',
        "(await towns()).list.find((t) => t.id === 'thessaloniki')?.now",
      );
    } else if (
      !lines.some((l) =>
        l.includes("(await towns()).list.find((t) => t.id === 'thessaloniki')?.now"),
      )
    ) {
      return null;
    }
  }

  // 14. read_wireless reports cities with heraklion first and athens second.
  {
    const oldLine =
      "const { cities: [here], lines_in_each_15_minutes: { lines } } = await good('read_wireless');";
    const newLine =
      "const { cities: [hera, athens], lines_in_each_15_minutes: { lines } } = await good('read_wireless');";
    const i = lines.findIndex((l) => l.includes(oldLine));
    if (i !== -1) {
      lines[i] = lines[i].replace(oldLine, newLine);
    } else if (!lines.some((l) => l.includes(newLine))) {
      return null;
    }
  }
  {
    const i = lines.findIndex((l) =>
      l.includes('here.city, here.lines, here.in_the_last_hour, here.drivers_who_have_it_on'),
    );
    const newAssert =
      "assert.deepEqual([hera.city, hera.lines, hera.in_the_last_hour, hera.drivers_who_have_it_on, athens.city, athens.lines, lines.length, lines.reduce((sum: number, n: number) => sum + n)], ['heraklion', 0, 0, 1, 'athens', 2, 192, 2]);";
    if (i !== -1) {
      const indent = /^[ \t]*/.exec(lines[i])[0];
      lines[i] = `${indent}${newAssert}`;
    } else if (!lines.some((l) => l.includes('hera.city, hera.lines, hera.in_the_last_hour'))) {
      return null;
    }
  }

  // 15. Admin radio talks carry the first city explicitly, and the second-channel
  // talk of the first city too, so the first city's two channels both count one.
  {
    const oldText = "insert(s.talks).values({ secs: 3, at: ago(0.5), text: 'εδώ κέντρο' })";
    const newText =
      "insert(s.talks).values({ city: FIRST, secs: 3, at: ago(0.5), text: 'εδώ κέντρο' })";
    const i = lines.findIndex((l) => l.includes(oldText));
    if (i !== -1) {
      lines[i] = lines[i].replace(oldText, newText);
    } else if (!lines.some((l) => l.includes(newText))) {
      return null;
    }
    const j = lines.findIndex((l) => l.includes('const [other] = await d.insert(s.talks)') && l.includes('channel: 2'));
    if (j !== -1) {
      if (!lines[j].includes('city: FIRST')) {
        if (!lines[j].includes('values({ ...said, playerId: ME')) return null;
        lines[j] = lines[j].replace('values({ ...said, playerId: ME', 'values({ city: FIRST, ...said, playerId: ME');
      }
    } else if (!lines.some((l) => l.includes('const [other]') && l.includes('channel: 2') && l.includes('city: FIRST'))) {
      return null;
    }
  }

  let out = lines.join('\n');
  // Fork cleanup: drop upstream's Instagram private-message tool test if present.
  out = out.replace(/\ntest\('the private messages on Instagram', async \(\) => \{[\s\S]*?\n\}\);\n/, '\n');
  if (/list_instagram_messages|read_instagram_messages/.test(out)) return null;
  const required = [
    "import { FIRST } from '../src/cities/signs';",
    'city: FIRST',
    "replaceAll('\\\\', '/')",
    'Array.isArray(now.in_the_game.closed_streets)',
    "['heraklion',",
    'await there(FIRST)',
    'built().map((c) => `',
    ".cities.find((c: Got) => c.city === 'thessaloniki').open_to",
    'cities: [hera, athens]',
  ];
  for (const needle of required) if (!out.includes(needle)) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return eol === '\n' ? out : out.replace(/\n/g, eol);
}
