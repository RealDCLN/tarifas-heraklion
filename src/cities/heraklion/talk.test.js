// Heraklion's own words: a draft with no Athens left in what a passenger says here, real places on the way, and complete receipts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { TALKS, TOURIST } from '../../game/chat.js';
import { REMARKS, words } from '../../game/remarks.js';
import { OPENERS, OPENERS_EN } from '../../game/tales.js';
import athens from '../athens/talk.js';
import thessaloniki from '../thessaloniki/talk.js';
import { EXTRA, PLACES } from './doors.js';
import talk from './talk.js';

const root = new URL('../../../', import.meta.url);
const GREEK = /\p{Script=Greek}/u;
const ATH_EL = /Αθήνα|Αθηναί|Περιστέρι|Πάρνηθα|Σύνταγμα|Ομόνοια|Πλάκα|Ακρόπολη|Υμηττ/;
const ATH_EN = /\b(?:Athens|Athenian|Peristeri|Parnitha|Syntagma|Omonia|Plaka|Acropolis|Hymettus|Hymettos)\b/;
const places = JSON.parse(readFileSync(new URL('../../../public/heraklion/map/places.json', import.meta.url), 'utf8'));
// what Fares.known hears of in Heraklion after doors.js is amended into the map's places (src/game/fares.js)
const known = new Set([...places.famous.map((f) => f[1]), ...PLACES.map((p) => p[1]), ...EXTRA.map((e) => e[1])]);

/** One line of the game: [Greek, English], both there, and no place of Athens in either. */
function pair(line, where) {
  assert.ok(Array.isArray(line) && line.length === 2, `${where}: not a pair`);
  const [el, en] = line;
  assert.equal(typeof el, 'string', `${where}: Greek`), assert.equal(typeof en, 'string', `${where}: English`);
  assert.match(el, GREEK, `${where}: Greek is not Greek: ${el}`);
  assert.doesNotMatch(el, ATH_EL, `${where}: ${el}`);
  assert.ok(!GREEK.test(en), `${where}: Greek in English: ${en}`);
  assert.doesNotMatch(en, ATH_EN, `${where}: ${en}`);
}

test('it is still a draft, so no voice pack is recorded for it', () => {
  assert.equal(talk.draft, true);
});

test('each thing said here has an id of its own with hr- and does not clash with another city', () => {
  const all = ['talks', 'tourist', 'openers', 'openersEn'].flatMap((part) => talk[part].map((t) => t.id));
  for (const [part, shared] of [['talks', [...TALKS, ...athens.talks, ...thessaloniki.talks]], ['tourist', [...TOURIST, ...athens.tourist, ...thessaloniki.tourist]], ['openers', [...OPENERS, ...athens.openers, ...thessaloniki.openers]], ['openersEn', [...OPENERS_EN, ...athens.openersEn, ...thessaloniki.openersEn]]]) {
    const own = talk[part].map((t) => t.id);
    assert.equal(new Set(own).size, own.length, `${part}: the same id twice`);
    assert.ok(own.every((id) => /^hr-[a-z0-9-]+$/.test(id)), `${part}: ${own.filter((id) => !id.startsWith('hr-')).join(', ')}`);
    assert.deepEqual(own.filter((id) => shared.some((o) => o.id === id)), [], `${part}: clashes with another city`);
  }
  assert.equal(new Set(all).size, all.length, 'one id, one line');
});

test('there is a real pack: talks of the city, landmarks on the way, visitors and souvlaki', () => {
  const near = talk.talks.filter((t) => t.near), town = talk.talks.filter((t) => !t.near);
  assert.ok(town.length >= 12 && town.length <= 20, `${town.length} talks of the city`);
  assert.ok(near.length >= 8 && near.length <= 14, `${near.length} landmark talks`);
  assert.ok(talk.tourist.length >= 3 && talk.tourist.length <= 5, `${talk.tourist.length} tourist talks`);
  assert.ok(talk.snack.remarks.length >= 2 && talk.snack.remarks.length <= 6, `${talk.snack.remarks.length} snack remarks`);
  for (const who of ['anna', 'chrysa', 'stavros', 'miltiadis', 'sloane']) assert.ok(talk.people.filter((p) => p.is === who).length >= 3, `${who} has too few passengers`);
  assert.equal(new Set(talk.people.map((p) => p.name)).size, talk.people.length, 'two passengers share a name');
  for (const p of talk.people) assert.ok(p.about && p.facts.length >= 5 && p.facts.every((f) => f.length <= 120), p.name);
});

test('every talk follows the shape of the shared ones, in Greek and English, with no Athens in it', () => {
  for (const t of [...talk.talks, ...talk.tourist]) {
    assert.ok(Array.isArray(t.say) && t.say.length > 0, `${t.id}: say`);
    t.say.forEach((l, i) => pair(l, `${t.id} say ${i}`));
    if (t.when !== undefined) {
      if (typeof t.when === 'string') assert.ok(['rain', 'night', 'morning'].includes(t.when), `${t.id}: when ${t.when}`);
      else assert.equal(typeof t.when, 'function', `${t.id}: when`);
    }
    if (t.near !== undefined) {
      const [name, within] = t.near;
      assert.equal(typeof name, 'string', `${t.id}: near`);
      assert.ok(known.has(name), `${t.id}: ${name} is not a known place of Heraklion`);
      assert.ok(Number.isFinite(within) && within > 0 && within <= 1000, `${t.id}: ${within} m`);
    }
    if (t.old !== undefined) assert.equal(typeof t.old, 'boolean', `${t.id}: old`);
    if (t.ask !== undefined) {
      assert.ok(Array.isArray(t.ask) && t.ask.length >= 2, `${t.id}: ask`);
      for (const [i, branch] of t.ask.entries()) {
        assert.ok(Array.isArray(branch) && branch.length >= 3, `${t.id} ask ${i}`);
        pair(branch[0], `${t.id} ask ${i}`);
        assert.ok(Array.isArray(branch[1]) && branch[1].length > 0, `${t.id} ask ${i} reply`);
        branch[1].forEach((l, j) => pair(l, `${t.id} ask ${i} reply ${j}`));
        assert.equal(typeof branch[2], 'number', `${t.id} ask ${i}: mood`);
        if (branch[3] !== undefined) assert.equal(typeof branch[3], 'function', `${t.id} ask ${i}: then`);
      }
    }
  }
  const landmarks = talk.talks.filter((t) => t.near);
  assert.equal(new Set(landmarks.map((t) => t.near[0])).size, landmarks.length, 'a landmark is talked about twice');
});

test('the shared lines that name Athens are said here as Heraklion', () => {
  const code = ['game', 'street', 'cab'].flatMap((d) => readdirSync(new URL(`src/${d}/`, root)).filter((f) => /^[a-z-]+\.js$/.test(f)).map((f) => readFileSync(new URL(`src/${d}/${f}`, root), 'utf8'))).join('\n');
  for (const line of ['Εδώ, στην Αθήνα;', 'Here, in Athens?', 'Όλοι έτσι λένε, μέχρι να πάνε στο Περιστέρι.', 'They all say so, until they go to Peristeri.']) {
    assert.ok(Object.hasOwn(talk.swap, line), `not swapped: ${line}`);
    assert.ok(code.includes(line), `not a line of the game: ${line}`);
  }
  for (const [from, to] of Object.entries(talk.swap)) {
    assert.ok(typeof to === 'string' && to && to !== from, from);
    assert.ok(!Object.hasOwn(talk.swap, to), `swapped twice: ${to}`);
    if (GREEK.test(from)) { assert.match(to, GREEK, from); assert.doesNotMatch(to, ATH_EL, to); }
    else { assert.ok(!GREEK.test(to), from); assert.doesNotMatch(to, ATH_EN, to); }
  }
});

test('what is swapped reaches a passenger here as it is written, tourist or local', () => {
  const at = (line, R = { p: {} }) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `import { told } from './src/game/local.js'; process.stdout.write(JSON.stringify(told(${JSON.stringify(line)}, ${JSON.stringify(R)})))`], { cwd: fileURLToPath(root), encoding: 'utf8', env: { ...process.env, CITY_ID: 'heraklion' } }));
  const ask = ['Εδώ, στην Αθήνα;', 'Here, in Athens?'], no = ['Όλοι έτσι λένε, μέχρι να πάνε στο Περιστέρι.', 'They all say so, until they go to Peristeri.'];
  const here = ['Εδώ, στο Ηράκλειο;', 'Here, in Heraklion?'], there = ['Όλοι έτσι λένε, μέχρι να πάνε στη Θέρισσο.', 'They all say so, until they go to Therissos.'];
  for (const R of [{ p: {} }, { p: { woman: true } }, { p: {}, tourist: true }, { p: {}, person: { away: true } }]) {
    assert.deepEqual(at(ask, R), here, JSON.stringify(R));
    assert.deepEqual(at(no, R), there, JSON.stringify(R));
  }
});

test('the receipt says Heraklion, and all of the shared kinds still have a line', () => {
  assert.ok(Object.hasOwn(talk.remarks, 'tour') && Object.hasOwn(talk.remarks, 'bump'), 'tour and bump are replaced');
  for (const [kind, lines] of Object.entries(talk.remarks)) {
    assert.ok(Object.hasOwn(REMARKS, kind), kind);
    assert.ok(Array.isArray(lines) && lines.length === REMARKS[kind].length, `${kind}: ${lines.length} of ${REMARKS[kind].length}`);
    lines.forEach((line, i) => {
      assert.equal(typeof line, 'string', `${kind}${i}`);
      assert.match(line, GREEK, `${kind}${i}`);
      assert.doesNotMatch(line, ATH_EL, `${kind}${i}: ${line}`);
    });
  }
  for (const kind in REMARKS) for (let i = 0; i < REMARKS[kind].length; i++) {
    const line = words(`${kind}${i}`, talk);
    assert.ok(typeof line === 'string' && line.length > 0, `${kind}${i} has no words`);
    assert.doesNotMatch(line, ATH_EL, `${kind}${i}: ${line}`);
  }
  assert.match(words('tour0', talk), /Ηράκλειο/);
  assert.match(words('bump0', talk), /Καλοκαιρινού/);
  assert.equal(words('lost0', talk), REMARKS.lost[0], 'a kind not replaced keeps the shared line');
  assert.equal(talk.remarks.tour.length, REMARKS.tour.length, 'tour has as many as the receipt uses');
  assert.equal(talk.remarks.bump.length, REMARKS.bump.length, 'bump has as many as the receipt uses');
});

test('the souvlaki pack is complete: Greek and English, Cretan, and the pine no longer goes to Parnitha', () => {
  const ids = talk.snack.remarks.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, 'the same snack remark twice');
  assert.ok(ids.includes('pine'), 'the shared pine is replaced');
  const shared = new Set(['bite', 'whole', 'cheek', 'vegan', 'window', 'home', 'pine', 'gyros']);
  let lines = 0;
  for (const r of talk.snack.remarks) {
    assert.ok(typeof r.id === 'string' && r.id, 'a snack remark has no id');
    assert.ok(shared.has(r.id) || /^[a-z][a-z0-9-]*$/.test(r.id), `odd id: ${r.id}`);
    assert.ok(Array.isArray(r.say) && r.say.length === 2, `${r.id}: say`);
    pair(r.say, `${r.id}: say`), lines++;
    for (const a of r.answers || []) {
      assert.ok(Array.isArray(a) && a.length >= 3, `${r.id}: answer`);
      pair(a[0], `${r.id}: answer`);
      pair(a[1], `${r.id}: answer reply`), lines++;
      assert.equal(typeof a[2], 'number', `${r.id}: answer mood`);
      if (a[3] !== undefined) assert.equal(typeof a[3], 'number', `${r.id}: answer bites`);
    }
    if (r.id === 'pine') {
      assert.equal(r.mood, 1);
      assert.equal(typeof r.if, 'function', 'pine still needs its tree');
      assert.ok(r.if({ tree: true }) && !r.if({ tree: false }));
      assert.doesNotMatch(r.say.join(' '), /Πάρνηθα|Parnitha/);
    }
    if (r.away !== undefined) assert.equal(typeof r.away, 'boolean', r.id);
    if (r.tourist !== undefined) assert.equal(typeof r.tourist, 'boolean', r.id);
  }
  for (const [what, say] of Object.entries(talk.snack.say)) {
    assert.ok(Array.isArray(say) && say.length > 0, what);
    for (const line of say) {
      assert.equal(typeof line, 'string', what);
      assert.match(line, GREEK, what);
      assert.doesNotMatch(line, ATH_EL, `${what}: ${line}`);
      lines++;
    }
  }
  // two to four lines of Cretan snack talk on top of the pine that replaces the shared one
  assert.ok(lines >= 3 && lines <= 4, `${lines} snack lines`);
});

test('the top rank knows a Heraklion address, not the placeholder', () => {
  assert.notEqual(talk.ranks.any, 'Πρωτάρης');
  assert.equal(talk.ranks.any, 'Όποια διεύθυνση θέλετε στο Ηράκλειο');
  assert.match(talk.ranks.any, GREEK);
  assert.doesNotMatch(talk.ranks.any, ATH_EL);
  assert.doesNotMatch(talk.ranks.any, /[.!;]$/, 'the other cities leave it without a full stop');
});

test('they say «με λες» here, and nobody from Heraklion says «μου λες»', () => {
  const verb = /(^|[ «])(μου|του|της) (το |τα |τον |την |τη |τους )?(λε|λέ|είπ|έδωσ|έδειξ|έφερ|έκαν|κάν|αρέσ|φάν|φαίν|έτυχ|χρωστ|ανέβασ|πήρ|έκοψ)/i;
  const lines = [
    ...talk.talks.flatMap((t) => [...t.say.map((l) => l[0]), ...(t.ask || []).flatMap((a) => [a[0][0], ...a[1].map((l) => l[0])])]),
    ...talk.tourist.flatMap((t) => [...t.say.map((l) => l[0]), ...(t.ask || []).flatMap((a) => [a[0][0], ...a[1].map((l) => l[0])])]),
    ...Object.values(talk.remarks).flat(),
    ...talk.snack.remarks.flatMap((r) => [r.say[0], ...(r.answers || []).flatMap((a) => [a[0][0], a[1][0]])]),
    ...Object.values(talk.snack.say).flat(),
    ...Object.values(talk.swap).filter((l) => GREEK.test(l)),
    talk.ranks.any,
  ];
  for (const line of lines) assert.doesNotMatch(line, verb, line);
});
