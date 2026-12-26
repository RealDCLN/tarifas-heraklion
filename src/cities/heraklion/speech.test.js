// Heraklion has no recorded voice pack yet: a destination without a recording is said by the browser's own voice, place name and all.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.CITY_ID = 'heraklion'; // before audio.js reads #talk: this is the draft city
globalThis.location = new URL('http://localhost/?q=light');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)) };

const { Sound } = await import('../../game/audio.js');
const { TALK } = await import('#talk');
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
/** A Sound without a loudspeaker: what plays through Web Audio is written down, not heard. */
function set() {
  const s = new Sound(), played = [], ducked = [], reported = [];
  s.voice = {};
  s.master = { gain: { setTargetAtTime() {} } };
  s.duck = (on) => ducked.push(on);
  s.mix = () => {};
  s.report = (what, more) => reported.push([what, more]);
  s.ctx = {
    state: 'running', currentTime: 0,
    createBuffer: (_, n, rate) => ({ duration: n / rate, getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => { const b = { connect() {}, start: () => played.push(b), stop() {}, end: () => b.onended?.() }; return b; },
  };
  return { s, played, ducked, reported };
}

test('Heraklion is a draft city, and the Athens recordings cover only the greeting of a Heraklion destination', () => {
  assert.equal(TALK.draft, true);
  const { s } = set();
  s.learn('anna', 'Καλησπέρα.', { url: 'hello', secs: 1 }); // what the shared pack has for «Καλησπέρα! Στην Κνωσό, παρακαλώ.»
  const text = 'Καλησπέρα! Στην Κνωσό, παρακαλώ.', list = s.clips(text, 'anna');
  assert.ok(list.length > 0 && list.left > 0, 'only Καλησπέρα is recorded: the place name would be left out');
});

test('a Heraklion destination that has only the greeting recorded is said whole, in Greek, and not as the bare greeting', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s, played, ducked } = set();
    s.learn('anna', 'Καλησπέρα.', { url: 'hello', secs: 1 });
    const text = 'Καλησπέρα! Στην Κνωσό, παρακαλώ.';
    const secs = s.say(text, 'anna');
    assert.ok(secs > 1, `${secs} s`);
    await tick();
    assert.equal(played.length, 0, 'the recorded greeting is not played on its own');
    assert.equal(synth.made.length, 1);
    const u = synth.made[0];
    assert.deepEqual([u.text, u.lang, u.voice.name, u.volume], [text, 'el-GR', 'Stefanos', 1], 'the whole line, place name and all, in Greek');
    assert.equal(s.turn?.speech, true, 'the line is a turn of its own, so nothing talks over it');
    assert.equal(ducked.at(-1), false, 'not yet speaking: the radio is still up');
    synth.start(u);
    assert.equal(ducked.at(-1), true, 'while it speaks the radio and the street go down');
    assert.ok(s.left > 0, 'the talk waits for the browser voice');
    synth.end(u);
    assert.deepEqual([s.turn, s.left, ducked.at(-1)], [null, 0, false]);
    // a line that is completely covered by recordings would never get here: fallback says so (speech.test.js)
  });
});

test('a tourist\'s English destination is said in English, and a Greek one never gets the English voice', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s } = set();
    s.say('To Knossos, please.', 'sloane');
    await tick();
    const en = synth.made[0];
    assert.deepEqual([en.text, en.lang, en.voice.name], ['To Knossos, please.', 'en-GB', 'Daniel']);
    synth.end(en);
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'sloane');
    await tick();
    const el = synth.made[1];
    assert.deepEqual([el.lang, el.voice.name], ['el-GR', 'Stefanos'], 'Greek words get the Greek voice, whoever the passenger is');
    synth.end(el);
  });
});

test('the next line cuts off the browser voice; a mute, a pause or a hush does too, and an error does not hang the turn', async () => {
  const synth = engine();
  await withEngine(synth, async () => {
    const { s, played, ducked, reported } = set();
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna');
    await tick();
    synth.start();
    const first = synth.made[0];
    s.say('Γεια σας, πάμε στην Κνωσό;', 'anna');
    synth.end(first); // stale: the first line was cut off, it cannot end the second
    assert.equal(s.turn?.speech, true, 'the second line is still the turn');
    await tick(120); // the short pause after cancelling
    assert.equal(synth.made.length, 2);
    assert.equal(synth.made[1].text, 'Γεια σας, πάμε στην Κνωσό;');
    assert.ok(synth.cancelled >= 1, 'the browser was told to stop the first');
    synth.fail('not-allowed');
    assert.deepEqual([s.turn, ducked.at(-1), played.length], [null, false, 0]);
    assert.ok(reported.some(([what, more]) => what === 'fault' && /not-allowed/.test(more.why)), JSON.stringify(reported));

    // mute: nothing is said, and a line already speaking is cut off
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna');
    await tick();
    synth.start();
    s.quiet(true);
    assert.deepEqual([s.turn, s.mute], [null, true]);
    await tick(10);
    const before = synth.made.length;
    assert.equal(s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna'), 0);
    await tick(10);
    assert.equal(synth.made.length, before, 'muted: the browser is not asked to say a word');
    s.quiet(false);

    // pause: the film holds its breath, and so does the browser voice
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna');
    await tick();
    synth.start();
    s.pause(true);
    assert.equal(s.turn, null);
    await tick(10);
    const parked = synth.made.length;
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna');
    await tick(10);
    assert.equal(synth.made.length, parked, 'while the film runs, no browser voice');
    s.pause(false);

    // hush: the driver speaks or the ride ends, and the passenger stops
    s.say('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'anna');
    await tick();
    synth.start();
    s.hushNow();
    assert.equal(s.turn, null);
    assert.equal(ducked.at(-1), false);
  });
});
