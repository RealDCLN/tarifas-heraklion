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
const { TALK } = await import('#talk');
const NAMES = JSON.parse(readFileSync(new URL('../../../public/voices/heraklion/names.json', import.meta.url), 'utf8'));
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
