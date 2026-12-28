// Heraklion has no recorded voice pack yet: its destination lines play the recorded words they have (Καλησπέρα, …) and the generated Greek
// place-name clips after them, in one turn through WebAudio. Only a place phrase that no clip covers may go to a real Greek browser voice,
// and when the device has no Greek voice nothing is said at all instead of an American voice spelling Greek letters one by one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.CITY_ID = 'heraklion'; // before audio.js reads #here and #talk: this is the draft city
globalThis.location = new URL('http://localhost/?q=light');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)) };

const { Sound } = await import('../../game/audio.js');
const { key: keyOf } = await import('../../game/cast.js');
const { TALK } = await import('#talk');
const NAMES = JSON.parse(readFileSync(new URL('../../../public/voices/heraklion/names.json', import.meta.url), 'utf8'));
const LINES = JSON.parse(readFileSync(new URL('../../../public/voices/heraklion/lines.json', import.meta.url), 'utf8'));
const GREET = { url: 'voices/anna/el95.mp3', secs: 0.05 };
const tick = (ms = 5) => new Promise((ok) => setTimeout(ok, ms));

class FakeUtterance {
  constructor(text) { this.text = text; this.lang = ''; this.voice = null; this.volume = 1; }
}
/** A speechSynthesis that makes no sound: lines are started and ended by hand. */
function engine(voices = [{ name: 'Stefanos', lang: 'el-GR', localService: true }, { name: 'Daniel', lang: 'en-GB', localService: true }]) {
  const made = [];
  const synth = {
    made, speaking: false, pending: false, paused: false, cancelled: 0,
    getVoices: () => voices,
    addEventListener() {},
    speak(u) { made.push(u); synth.pending = true; },
    cancel() { synth.cancelled++; synth.speaking = synth.pending = false; },
    resume() {},
    start(u = made.at(-1)) { synth.pending = false; synth.speaking = true; u.onstart?.(); },
    end(u = made.at(-1)) { synth.speaking = synth.pending = false; u.onend?.(); },
    fail(what, u = made.at(-1)) { synth.speaking = synth.pending = false; u.onerror?.({ error: what }); },
  };
  return synth;
}
async function withEngine(synth, fn) {
  const s = Object.getOwnPropertyDescriptor(globalThis, 'speechSynthesis'), u = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
  if (synth) Object.defineProperty(globalThis, 'speechSynthesis', { value: synth, configurable: true, writable: true });
  else delete globalThis.speechSynthesis;
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  try { return await fn(); } finally {
    if (s) Object.defineProperty(globalThis, 'speechSynthesis', s); else delete globalThis.speechSynthesis;
    if (u) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', u); else delete globalThis.SpeechSynthesisUtterance;
  }
}
const node = () => ({ connect: (to) => to, frequency: {}, gain: {} });
/** A Sound without a loudspeaker: what plays through Web Audio is written down, not heard. clips: whether the generated place-name clips are loaded. */
function set({ clips = true, greet = true } = {}) {
  const s = new Sound(), played = [], ducked = [], reported = [];
  s.voice = {};
  s.master = { gain: { setTargetAtTime() {} } };
  s.duck = (on) => ducked.push(on);
  s.mix = () => {};
  s.report = (what, more) => reported.push([what, more]);
  s.ctx = {
    state: 'running', currentTime: 0,
    createGain: node, createBiquadFilter: node,
    createBuffer: (_, n, rate) => ({ duration: n / rate, getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => {
      const b = { connect() {}, start: () => played.push(b), stop() {}, end: () => b.onended?.() };
      return b;
    },
  };
  s.clip = async (c) => ({ duration: c.secs, url: c.url }); // no network, no decoding: the clip's own seconds and address
  if (greet) s.learn('anna', 'Καλησπέρα.', GREET);
  if (clips) s.addNames(NAMES);
  return { s, played, ducked, reported };
}
const ids = (list) => list.map((b) => b.url.split('/').pop().split('?')[0]);

test('Heraklion is a draft city, and its generated place-name clips exist for every destination kind', () => {
  assert.equal(TALK.draft, true);
  assert.ok(Object.keys(NAMES.famous).includes('στην Κνωσό'));
  assert.ok(Object.keys(NAMES.landmarks).includes('La Palma'));
  assert.ok(Object.keys(NAMES.streets).includes('Ούλωφ Πάλμε'));
  assert.ok(Object.keys(NAMES.numbers).includes('47'));
  assert.equal(Object.keys(NAMES.famous).length, 133);
  assert.equal(Object.keys(NAMES.landmarks).length, 72);
  for (const c of Object.values(NAMES).filter((v) => v && typeof v === 'object')) for (const [text, [id, secs]] of Object.entries(c)) {
    assert.match(id, /^[0-9a-f]{16}$/, text);
    assert.ok(secs > 0.2, `${text}: ${secs}`);
  }
});

test('the recorded greeting plays first, then only the generated Greek place-name clip: not a whole-line TTS, not the bare greeting alone', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s, played, ducked } = set(), keep = [];
    const text = 'Καλησπέρα! Στην Κνωσό, παρακαλώ.';
    const secs = s.say(text, 'anna', undefined, keep);
    await tick();
    assert.deepEqual(ids(keep), ['el95.mp3', NAMES.famous['στην Κνωσό'][0] + '.mp3'], 'recorded Καλησπέρα, then the Greek clip for «Στην Κνωσό»');
    assert.equal(synth.made.length, 0, 'the browser voice is not used when the place clip is there');
    assert.equal(played.length, 2);
    assert.ok(secs >= GREET.secs + NAMES.famous['στην Κνωσό'][1], `${secs} s`);
    assert.equal(s.turn?.speech, undefined, 'two clips, no browser speech');
    assert.equal(ducked.at(-1), true, 'the radio and the street go down while they play');
    assert.ok(s.left > 0, 'the turn is still going');
    played.at(-1).end(); // last clip ended
    assert.deepEqual([s.turn, s.left, ducked.at(-1)], [null, 0, false]);
  });
});

test('a landmark gets the recorded greeting plus its own Greek name clip, and an address gets greeting + street + number, in order', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s } = set();
    const lm = [], ad = [], an = [];
    s.say('Καλησπέρα. La Palma, παρακαλώ. Είναι στην οδό Αγίου Ραφαήλ.', 'anna', undefined, lm);
    await tick();
    assert.deepEqual(ids(lm), ['el95.mp3', NAMES.landmarks['La Palma'][0] + '.mp3']);
    s.say('Καλησπέρα! Πάμε Ούλωφ Πάλμε 47;', 'anna', undefined, ad);
    await tick();
    assert.deepEqual(ids(ad), ['el95.mp3', NAMES.streets['Ούλωφ Πάλμε'][0] + '.mp3', NAMES.numbers['47'][0] + '.mp3'], 'no «πάμε» clip, just greeting, street and number');
    s.say('Καλησπέρα, Ανδρέα Παπανδρέου 123.', 'anna', undefined, an);
    await tick();
    assert.deepEqual(ids(an), ['el95.mp3', NAMES.streets['Ανδρέα Παπανδρέου'][0] + '.mp3', NAMES.numbers['123'][0] + '.mp3']);
    assert.equal(synth.made.length, 0, 'all of it comes from real clips');
  });
});

test('with no Greek voice on the device, nothing Greek goes to the English voice: recorded clips play, the rest stays silent', async () => {
  const synth = engine([{ name: 'Microsoft Zira Desktop', lang: 'en-US', localService: true }]);
  await withEngine(synth, async () => {
    // 1. a known place: Greek clips, no browser voice
    const known = set(), kk = [];
    known.s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna', undefined, kk);
    await tick();
    assert.deepEqual(ids(kk), ['el95.mp3', NAMES.famous['στην Κνωσό'][0] + '.mp3']);
    // 2. an unknown place with only the recorded greeting: the greeting is heard, no English voice spells «στην καινούργια πλατεία»
    const { s, played } = set({ clips: false }), keep = [];
    s.say('Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.', 'anna', undefined, keep);
    await tick(220);
    assert.deepEqual(ids(keep), ['el95.mp3'], 'the recorded greeting still plays');
    assert.equal(synth.made.length, 0, 'no American voice is ever handed Greek words');
    assert.equal(synth.cancelled, 0);
    played.at(-1).end();
    assert.equal(s.turn, null);
    // 3. an unknown place with nothing recorded and no Greek voice: nothing is spoken, and nothing throws
    const bare = set({ clips: false, greet: false });
    assert.equal(bare.s.say('Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.', 'anna'), 0);
    await tick(50);
    assert.equal(synth.made.length, 0);
  });
});

test('with a real Greek voice, only the place phrase that no clip covers is spoken, after the recorded greeting', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }]);
  await withEngine(synth, async () => {
    const { s, played, ducked } = set({ clips: false }), keep = [];
    const text = 'Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.';
    const secs = s.say(text, 'anna', undefined, keep);
    assert.ok(secs > 1, `${secs} s: includes the place phrase`);
    await tick(30);
    assert.equal(synth.made.length, 0, 'the greeting plays first; the place phrase waits for it to finish');
    await tick(220);
    assert.deepEqual(ids(keep), ['el95.mp3']);
    assert.equal(synth.made.length, 1);
    const u = synth.made[0];
    assert.deepEqual([u.text, u.lang, u.voice.name], ['στην καινούργια πλατεία', 'el-GR', 'Stefanos'], 'only the place phrase, in Greek, not the whole sentence');
    assert.ok(!/καλησπέρα|παρακαλώ/.test(u.text));
    synth.start(u);
    assert.equal(ducked.at(-1), true);
    assert.ok(s.left > 0);
    synth.end(u);
    assert.deepEqual([s.turn, s.left, ducked.at(-1)], [null, 0, false]);
  });
});

test('a line with no recorded words at all speaks only its place phrase, and a tourist\'s English only the English place name', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }, { name: 'Microsoft Zira Desktop', lang: 'en-US', localService: true }]);
  await withEngine(synth, async () => {
    const bare = set({ clips: false, greet: false });
    bare.s.say('Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.', 'anna');
    await tick();
    assert.equal(synth.made.length, 1);
    assert.equal(synth.made[0].text, 'στην καινούργια πλατεία');
    synth.end(synth.made[0]);
    const tourist = set({ clips: false, greet: false });
    tourist.s.say('To Knossos, please.', 'sloane');
    await tick();
    assert.equal(synth.made.length, 2);
    const en = synth.made[1];
    assert.deepEqual([en.text, en.lang, en.voice.name], ['knossos', 'en-GB', 'Microsoft Zira Desktop']);
    synth.end(en);
  });
});

test('the generated place-name clips still play when the shared recordings are not loaded', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s } = set({ clips: true, greet: false }), keep = [];
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna', undefined, keep);
    await tick();
    assert.deepEqual(ids(keep), [NAMES.famous['στην Κνωσό'][0] + '.mp3'], 'the place name is heard even without Καλησπέρα');
    const ad = set({ clips: true, greet: false }), keep2 = [];
    ad.s.say('Καλησπέρα! Πάμε Ούλωφ Πάλμε 47;', 'anna', undefined, keep2);
    await tick();
    assert.deepEqual(ids(keep2), [NAMES.streets['Ούλωφ Πάλμε'][0] + '.mp3', NAMES.numbers['47'][0] + '.mp3'], 'and so are street and number');
    assert.equal(synth.made.length, 0);
  });
});

test('the next line, a hush, mute or pause cuts off a place phrase that is still waiting for the clips or speaking', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }]);
  await withEngine(synth, async () => {
    // pending tail timer: cut before the greeting ends
    const one = set({ clips: false });
    one.s.say('Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.', 'anna');
    await tick(40);
    one.s.hushNow();
    await tick(200);
    assert.equal(synth.made.length, 0, 'the waiting place phrase is never started after a hush');
    assert.equal(one.s.turn, null);
    // a new line replaces the old tail
    const two = set({ clips: false });
    two.s.say('Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.', 'anna');
    await tick(20);
    two.s.say('Καλησπέρα! Σε Άλλο Μέρος, παρακαλώ.', 'anna');
    await tick(230);
    assert.equal(synth.made.length, 1, 'only the second line speaks');
    assert.equal(synth.made[0].text, 'σε άλλο μέρος');
    synth.start(synth.made[0]);
    two.s.quiet(true); // mute while the place phrase speaks
    assert.deepEqual([two.s.turn, two.s.mute], [null, true]);
    synth.end(synth.made[0]); // stale end cannot revive anything
    two.s.quiet(false);
    // pause while it is speaking
    const three = set({ clips: false });
    three.s.say('Καλησπέρα! Στην Καινούργια Πλατεία, παρακαλώ.', 'anna');
    await tick(230);
    assert.equal(synth.made.length, 2);
    synth.start(synth.made[1]);
    three.s.pause(true);
    assert.equal(three.s.turn, null);
    assert.equal(three.s.paused, true);
    three.s.pause(false);
  });
});

test('a direction or other line is never read out by the browser: only the recordings it has', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }]);
  await withEngine(synth, async () => {
    const { s } = set({ clips: false }), keep = [];
    s.learn('anna', 'Εδώ δεξιά.', { url: 'voices/anna/right.mp3', secs: 0.05 });
    s.say('Εδώ δεξιά στη Σταδίου, και αμέσως αριστερά.', 'anna', undefined, keep);
    await tick(220);
    assert.deepEqual(ids(keep), ['right.mp3'], 'the recorded part plays');
    assert.equal(synth.made.length, 0, 'the missing street name of a direction is not handed to browser TTS');
  });
});

const VOICES = LINES.voices || {};
const clipFor = (who, lang, text) => (lang === 'el' && VOICES[who]?.el?.[text]) || (lang === 'en' && VOICES[who]?.en?.[text]) || LINES[lang][text];

test('the Cretan forms of shared lines and Heraklion\'s own lines play as real clips, never as whole-sentence browser speech', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s, played, ducked } = set();
    const n = s.addLines(LINES);
    assert.equal(n, Object.keys(LINES.el).length + Object.keys(LINES.en).length + Object.values(VOICES).reduce((k, p) => k + Object.keys(p.el || {}).length + Object.keys(p.en || {}).length, 0));
    for (const who of ['anna', 'chrysa', 'stavros', 'miltiadis']) {
      for (const text of Object.keys(LINES.el)) assert.equal(s.cast[who].get(keyOf(text)).url.endsWith(clipFor(who, 'el', text)[0] + '.mp3'), true, `${who}: ${text}`);
    }
    for (const text of Object.keys(LINES.en)) assert.equal(s.cast.sloane.get(keyOf(text)).url.endsWith(clipFor('sloane', 'en', text)[0] + '.mp3'), true, text);
    // a Cretan form of a recorded shared line: «Ωχ, μανούλα μου!» became «Ωχ, μανά μου!» and now has its own Greek clip
    const cretan = 'Ωχ, μανά μου!', keep = [];
    s.learn('anna', 'Ωχ, μανούλα μου!', { url: 'voices/anna/old.mp3', secs: 0.8 }); // the shared recording still stands under the shared words
    s.say(cretan, 'anna', undefined, keep);
    await tick();
    assert.deepEqual(ids(keep), [clipFor('anna', 'el', cretan)[0] + '.mp3'], 'the Cretan clip plays, not the shared one and not silence');
    assert.ok(played.length >= 1 && ducked.at(-1) === true, 'it plays through the normal WebAudio turn and ducks the street');
    played.at(-1).end();
    // «όξω» in the laundry line, and a Heraklion talk line starting «Πάμε…» (whole line beats the place-name parser)
    const laundry = 'Τώρα θυμήθηκα ότι άφησα τη μπουγάδα όξω.', k2 = [];
    s.say(laundry, 'chrysa', undefined, k2);
    await tick();
    assert.deepEqual(ids(k2), [clipFor('chrysa', 'el', laundry)[0] + '.mp3']);
    played.at(-1).end();
    const pame = 'Πάμε αύριο στην Κνωσό με το ταξί.';
    s.learn('anna', pame, { url: 'voices/heraklion/pame.mp3', secs: 1.2 });
    const k3 = [];
    s.say(pame, 'anna', undefined, k3);
    await tick();
    assert.deepEqual(ids(k3), ['pame.mp3'], 'a whole line starting «Πάμε…» is found before the place-name parser strips «πάμε»');
    played.at(-1).end();
    // a tourist's Heraklion talk line: the English clip belongs to sloane and is heard
    const english = Object.keys(LINES.en).find((t) => t.startsWith('We are going to Knossos tomorrow')), k4 = [];
    assert.ok(english);
    s.say(english, 'sloane', undefined, k4);
    await tick();
    assert.deepEqual(ids(k4), [clipFor('sloane', 'en', english)[0] + '.mp3']);
    played.at(-1).end();
    // shared words that did not change keep their shared recording; the generated clips did not shadow them
    s.learn('anna', 'Καλησπέρα!', { url: 'voices/anna/hello.mp3', secs: 0.5 });
    const k5 = [];
    s.say('Καλησπέρα!', 'anna', undefined, k5);
    await tick();
    assert.deepEqual(ids(k5), ['hello.mp3']);
    assert.equal(synth.made.length, 0, 'browser speechSynthesis is never asked to read a whole Greek line');
  });
});

test('each piloted Greek voice plays its own clip, and a voice or line without one falls back to the shared pack', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s, played } = set(), keep = [];
    s.addLines(LINES);
    for (const who of ['anna', 'chrysa']) {
      const own = Object.keys(VOICES[who]?.el || {});
      assert.ok(own.length >= 20, `${who}: the pilot ships its own clips`);
      const text = own[0], k = [];
      s.say(text, who, undefined, k);
      await tick();
      assert.deepEqual(ids(k), [VOICES[who].el[text][0] + '.mp3'], `${who} plays its own neural clip`);
      assert.notEqual(VOICES[who].el[text][0], LINES.el[text][0], `${who}: not the shared gTTS clip`);
      played.at(-1).end();
      const missing = Object.keys(LINES.el).find((t) => !VOICES[who].el[t]);
      if (missing) { // a line the voice has no clip for yet keeps the shared fallback
        const k2 = [];
        s.say(missing, who, undefined, k2);
        await tick();
        assert.deepEqual(ids(k2), [LINES.el[missing][0] + '.mp3'], `${who}: «${missing}» falls back to the shared Greek clip`);
        played.at(-1).end();
      }
    }
    // a Greek voice without its own pack keeps the shared clips, with no extra file
    const bare = ['stavros', 'miltiadis'].find((who) => !VOICES[who]?.el);
    assert.ok(bare, 'at least one Greek voice is left on the shared fallback');
    const baseText = Object.keys(LINES.el)[0];
    s.say(baseText, bare, undefined, keep);
    await tick();
    assert.deepEqual(ids(keep), [LINES.el[baseText][0] + '.mp3'], `${bare} falls back to the shared Greek clip`);
    played.at(-1).end();
    // synthetic data: a per-voice entry overrides the shared one, a missing line or voice keeps the shared one, only sloane gets English
    const { s: t } = set({ clips: false, greet: false });
    const n = t.addLines({
      el: { 'Γεια σου.': ['aaaa000000000001', 1], 'Τι κάνεις;': ['aaaa000000000002', 1] },
      en: { 'Hello.': ['bbbb000000000001', 1] },
      voices: {
        anna: { el: { 'Γεια σου.': ['cccc000000000001', 1] } },
        chrysa: { el: { 'Γεια σου.': ['dddd000000000001', 1], 'Τι κάνεις;': ['dddd000000000002', 1] } },
        sloane: { en: { 'Hello.': ['eeee000000000001', 1] } },
        nobody: { el: { 'Γεια σου.': ['ffff000000000001', 1] } },
      },
    });
    assert.equal(n, 2 + 1 + 1 + 2 + 1, 'shared and known per-voice entries learned; the unknown voice is ignored');
    assert.equal(t.cast.anna.get(keyOf('Γεια σου.')).url.endsWith('cccc000000000001.mp3'), true);
    assert.equal(t.cast.anna.get(keyOf('Τι κάνεις;')).url.endsWith('aaaa000000000002.mp3'), true, 'a line with no per-voice clip keeps the shared fallback');
    assert.equal(t.cast.chrysa.get(keyOf('Γεια σου.')).url.endsWith('dddd000000000001.mp3'), true);
    assert.equal(t.cast.chrysa.get(keyOf('Τι κάνεις;')).url.endsWith('dddd000000000002.mp3'), true);
    assert.equal(t.cast.stavros.get(keyOf('Γεια σου.')).url.endsWith('aaaa000000000001.mp3'), true, 'a voice with no pack keeps the shared clips');
    assert.equal(t.cast.sloane.get(keyOf('Hello.')).url.endsWith('eeee000000000001.mp3'), true);
    assert.equal(t.cast.anna.has(keyOf('Hello.')), false, 'English clips still belong to sloane alone');
    assert.equal(t.cast.nobody, undefined, 'an unknown voice name is ignored');
    // an old lines.json without `voices` still loads: every Greek voice gets the shared Greek clips, sloane the English ones
    const { s: o } = set({ clips: false, greet: false });
    assert.equal(o.addLines({ el: { 'Γεια σου.': ['aaaa000000000001', 1] }, en: { 'Hello.': ['bbbb000000000001', 1] } }), 2);
    for (const who of ['anna', 'chrysa', 'stavros', 'miltiadis']) assert.equal(o.cast[who].get(keyOf('Γεια σου.')).url.endsWith('aaaa000000000001.mp3'), true, who);
    assert.equal(o.cast.sloane.get(keyOf('Hello.')).url.endsWith('bbbb000000000001.mp3'), true);
  });
});

test('every Cretan dialect form and every audible Heraklion line has a clip in lines.json and on disk', async () => {
  const { existsSync, statSync } = await import('node:fs');
  const { TALK } = await import('#talk');
  for (const [from, to] of Object.entries(TALK.dialect)) {
    assert.ok(LINES.el[to], `no clip for dialect form: ${to}`);
    assert.notEqual(to, from);
  }
  const every = { ...LINES.el, ...LINES.en };
  for (const [who, pack] of Object.entries(VOICES)) for (const lang of ['el', 'en']) for (const [text, [id, secs]] of Object.entries(pack[lang] || {})) {
    assert.ok(LINES[lang][text], `per-voice line ${who}/${lang} is not in the shared list: ${text}`);
    assert.ok(id !== LINES[lang][text][0], `${who}: per-voice clip is the shared clip: ${text}`);
    every[`${who}:${text}`] = [id, secs];
  }
  for (const [text, [id, secs]] of Object.entries(every)) {
    assert.match(id, /^[0-9a-f]{16}$/, text);
    assert.ok(secs > 0.2, `${text}: ${secs}`);
    const path = new URL(`../../../public/voices/heraklion/${id}.mp3`, import.meta.url);
    assert.ok(existsSync(path) && statSync(path).size > 1000, `missing clip for ${text}`);
  }
  const piloted = ['anna', 'chrysa', 'stavros', 'miltiadis'].filter((who) => Object.keys(VOICES[who]?.el || {}).length >= 20);
  assert.ok(piloted.length >= 2, `at least two Greek passenger voices have their own clips, found ${piloted.join(', ') || 'none'}`);
  for (const who of piloted) {
    assert.ok(VOICES[who].voice && VOICES[who].engine, `${who}: pack says which free engine and voice made it`);
    assert.equal(new Set(Object.values(VOICES[who].el).map(([id]) => id)).size, Object.keys(VOICES[who].el).length, `${who}: every line clip is its own file`);
  }
  if (VOICES.sloane?.en) {
    assert.equal(Object.keys(VOICES.sloane.en).length, Object.keys(LINES.en).length);
    assert.ok(VOICES.sloane.voice && VOICES.sloane.engine, 'sloane: pack says which free engine and voice made it');
  }
  for (const x of TALK.talks) for (const pair of x.say) assert.ok(LINES.el[pair[0]], `no clip for talk line: ${pair[0]}`);
  for (const o of TALK.openers) assert.ok(LINES.el[o.el], `no clip for opener: ${o.id}`);
  for (const x of TALK.tourist) for (const pair of x.say) assert.ok(LINES.en[pair[1]], `no clip for tourist line: ${pair[1]}`);
  for (const o of TALK.openersEn) assert.ok(LINES.en[o.en], `no clip for English opener: ${o.id}`);
});

test('loadLines reads the line list once and gives Greek clips to every Greek voice and English clips to sloane', async () => {
  const was = globalThis.fetch, asked = [];
  globalThis.fetch = async (url) => (asked.push(String(url)), new Response(JSON.stringify(LINES), { status: 200, headers: { 'content-type': 'application/json' } }));
  try {
    const { s } = set({ clips: false, greet: false });
    const data = await s.loadLines();
    assert.equal(data, s.lines);
    assert.equal(asked.length, 1);
    assert.ok(asked[0].endsWith('/voices/heraklion/lines.json'), asked[0]);
    const text = 'Ωχ, μανά μου!', en = 'Here, in Heraklion?';
    for (const who of ['anna', 'chrysa', 'stavros', 'miltiadis']) assert.equal(s.cast[who].get(keyOf(text)).url.endsWith(clipFor(who, 'el', text)[0] + '.mp3'), true, who);
    assert.equal(s.cast.sloane.get(keyOf(en)).url.endsWith(clipFor('sloane', 'en', en)[0] + '.mp3'), true);
    assert.equal(s.cast.anna.has(keyOf(en)), false, 'English clips are only for the tourist voice');
    await s.loadLines();
    assert.equal(asked.length, 1, 'read once');
  } finally {
    globalThis.fetch = was;
  }
});

test('loadNames reads the list once and adds the place-name clips to every Greek voice', async () => {
  const was = globalThis.fetch, asked = [];
  globalThis.fetch = async (url) => (asked.push(String(url)), new Response(JSON.stringify(NAMES), { status: 200, headers: { 'content-type': 'application/json' } }));
  try {
    const { s } = set({ clips: false, greet: false });
    const data = await s.loadNames();
    assert.equal(data, s.names);
    assert.equal(asked.length, 1);
    assert.ok(asked[0].endsWith('/voices/heraklion/names.json'), asked[0]);
    for (const who of ['anna', 'chrysa', 'stavros', 'miltiadis']) {
      assert.equal(s.cast[who].get('στην κνωσό').url.endsWith(NAMES.famous['στην Κνωσό'][0] + '.mp3'), true, who);
      assert.equal(s.cast[who].get('47').url.endsWith(NAMES.numbers['47'][0] + '.mp3'), true, who);
    }
    assert.equal(s.cast.sloane, undefined, 'Greek clips are only for the Greek voices');
    await s.loadNames();
    assert.equal(asked.length, 1, 'read once');
  } finally {
    globalThis.fetch = was;
  }
});
