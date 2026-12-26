// The browser's own voice for lines without recordings: which language and voice it picks, when it is used at all, and that a line cut off stays cut off.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestVoice, fallback, language, seconds, Speech } from './speech.js';

class FakeUtterance {
  constructor(text) { this.text = text; this.lang = ''; this.voice = null; this.volume = 1; }
}

/** A speechSynthesis that says nothing: what is spoken is kept, and started and ended by hand. */
function engine(voices = []) {
  const made = [], events = new Map();
  const synth = {
    made, speaking: false, pending: false, paused: false, cancelled: 0, resumed: 0,
    getVoices: () => voices,
    addEventListener(what, f) { (events.get(what) || events.set(what, []).get(what)).push(f); },
    fire(what) { for (const f of events.get(what) || []) f(); },
    speak(u) { made.push(u); synth.pending = true; },
    cancel() { synth.cancelled++; synth.speaking = synth.pending = false; },
    resume() { synth.resumed++; synth.paused = false; },
    start(u = made.at(-1)) { synth.pending = false; synth.speaking = true; u.onstart?.(); },
    end(u = made.at(-1)) { synth.speaking = synth.pending = false; u.onend?.(); },
    fail(what, u = made.at(-1)) { synth.speaking = synth.pending = false; u.onerror?.({ error: what }); },
  };
  return synth;
}
const tick = (ms = 5) => new Promise((ok) => setTimeout(ok, ms));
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

test('Greek words are spoken as Greek, a tourist\'s English as English', () => {
  assert.equal(language('Καλησπέρα! Στην Κνωσό, παρακαλώ.'), 'el-GR');
  assert.equal(language('Καλησπέρα! Στην Κλινική Creta InterClinic, παρακαλώ.'), 'el-GR'); // a Latin name inside a Greek line does not change the voice
  assert.equal(language('To Knossos, please.'), 'en-GB');
  assert.equal(language(''), 'en-GB');
});

test('the voice is chosen by language: the same region first, a local voice before a remote one', () => {
  const V = (name, lang, localService = true) => ({ name, lang, localService });
  const all = [V('Stefanos', 'el-GR'), V('Google Ελληνικά', 'el-GR', false), V('Daniel', 'en-GB'), V('Greek US', 'el-US'), V('Catalan', 'ca-ES')];
  assert.equal(bestVoice(all, 'el-GR').name, 'Stefanos');
  assert.equal(bestVoice([V('Google Ελληνικά', 'el-GR', false), V('Stefanos', 'el-GR')], 'el-GR').name, 'Stefanos');
  assert.equal(bestVoice([V('Google Ελληνικά', 'el-GR', false), V('Greek US', 'el-US')], 'el-GR').name, 'Google Ελληνικά');
  assert.equal(bestVoice([V('Greek US', 'el-US')], 'el-GR').name, 'Greek US');
  assert.equal(bestVoice(all, 'en-GB').name, 'Daniel');
  assert.equal(bestVoice([V('underscore', 'el_GR')], 'el-GR').name, 'underscore');
  assert.equal(bestVoice([V('Greek US', 'el-US'), V('Stefanos', 'el-GR')], 'en-US'), null, 'never another language');
  assert.equal(bestVoice([], 'el-GR'), null);
  assert.equal(bestVoice(undefined, 'el-GR'), null);
});

test('the browser voice is only for what the recordings cannot say, and a draft city never plays a bare greeting alone', () => {
  const attr = { text: 'Καλησπέρα! Στην Κνωσό, παρακαλώ.', clips: 1, left: 22, draft: true };
  assert.equal(fallback(attr), true, 'draft city, only Καλησπέρα recorded: the whole line goes to the browser');
  assert.equal(fallback({ ...attr, left: 0 }), false, 'a line that is completely recorded is played as recorded');
  assert.equal(fallback({ ...attr, draft: false }), false, 'recorded city, partly recorded line: the recordings alone, as before');
  assert.equal(fallback({ ...attr, clips: 0, draft: false }), true, 'no recording at all: the browser voice, in any city');
  assert.equal(fallback({ ...attr, outside: 1 }), false, 'a shout in the street is not a passenger line');
  assert.equal(fallback({ ...attr, outside: 'soft' }), false);
  assert.equal(fallback({ text: '   ', clips: 0 }), false);
  assert.equal(fallback({ text: '', clips: 0, left: 0, draft: true }), false);
  assert.equal(fallback(), false);
});

test('the length of a spoken line grows with its words and is always usable', () => {
  const a = seconds('Ναι.'), b = seconds('Καλησπέρα! Στην Κνωσό, παρακαλώ.'), c = seconds('x'.repeat(2000));
  assert.ok(a >= 1.2 && a < b && b < c && c === 30, `${a} ${b} ${c}`);
});

test('the list of voices arrives late, as on Chrome and Android, and the line waits for it', async () => {
  const synth = engine([]);
  await withEngine(synth, async () => {
    const speech = new Speech(), heard = [];
    assert.equal(speech.available, true);
    speech.speak('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'el-GR', { onstart: () => heard.push('start'), onend: () => heard.push('end') });
    await tick();
    assert.equal(synth.made.length, 0, 'nothing is said before the voices are known');
    synth.getVoices = () => [{ name: 'Stefanos', lang: 'el-GR', localService: true }, { name: 'Daniel', lang: 'en-GB', localService: true }];
    synth.fire('voiceschanged');
    await tick(10);
    assert.equal(synth.made.length, 1);
    const u = synth.made[0];
    assert.deepEqual([u.text, u.lang, u.voice.name, u.volume], ['Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'el-GR', 'Stefanos', 1]);
    synth.start(u);
    assert.deepEqual(heard, ['start']);
    synth.end(u);
    assert.deepEqual(heard, ['start', 'end']);
  });
});

test('a line that is cut off can neither start, end nor fail after the one that took its place', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }]);
  await withEngine(synth, async () => {
    const speech = new Speech(), log = [];
    speech.speak('Πρώτη γραμμή.', 'el-GR', { onstart: () => log.push('one start'), onend: () => log.push('one end'), onerror: () => log.push('one error') });
    await tick();
    assert.equal(synth.made.length, 1);
    const first = synth.made[0];
    synth.start(first);
    log.push('cut');
    speech.speak('Δεύτερη γραμμή.', 'el-GR', { onstart: () => log.push('two start'), onend: () => log.push('two end') });
    await tick(120); // the short pause after a cancel
    synth.end(first); first.onerror?.({ error: 'interrupted' }); // too late: they belong to the line that was cut off
    assert.deepEqual(log, ['one start', 'cut']);
    assert.equal(synth.made.length, 2);
    const second = synth.made[1];
    assert.equal(second.text, 'Δεύτερη γραμμή.');
    synth.start(second);
    synth.end(second);
    assert.deepEqual(log, ['one start', 'cut', 'two start', 'two end']);
    // and a cancelled line says nothing at all
    speech.speak('Τρίτη γραμμή.', 'el-GR', { onstart: () => log.push('three start'), onend: () => log.push('three end'), onerror: () => log.push('three error') });
    await tick(5);
    speech.cancel();
    synth.end(synth.made[2]);
    assert.deepEqual(log, ['one start', 'cut', 'two start', 'two end']);
  });
});

test('a voice that refuses a line reports it and leaves the engine ready for the next', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }]);
  await withEngine(synth, async () => {
    const speech = new Speech(), heard = [];
    speech.speak('Καλησπέρα.', 'el-GR', { onend: () => heard.push('end'), onerror: (e) => heard.push('error ' + e.error) });
    await tick();
    synth.fail('not-allowed');
    assert.deepEqual(heard, ['error not-allowed']);
    speech.speak('Ξανά.', 'el-GR', { onstart: () => heard.push('again start'), onend: () => heard.push('again end') });
    await tick();
    synth.start();
    synth.end();
    assert.deepEqual(heard, ['error not-allowed', 'again start', 'again end']);
  });
});

test('without speechSynthesis there is nothing to speak with, and nothing throws', async () => {
  await withEngine(null, async () => {
    const speech = new Speech(), heard = [];
    assert.equal(speech.available, false);
    speech.unlock();
    speech.cancel();
    speech.speak('Καλησπέρα.', 'el-GR', { onerror: (e) => heard.push(e.message) });
    await tick(10);
    assert.deepEqual(heard, ['no speech']);
  });
});

test('the tap on Play unlocks the engine once, with a silent blank', async () => {
  const synth = engine([{ name: 'Stefanos', lang: 'el-GR', localService: true }]);
  await withEngine(synth, async () => {
    const speech = new Speech();
    speech.unlock();
    speech.unlock();
    assert.equal(synth.made.length, 1);
    assert.deepEqual([synth.made[0].lang, synth.made[0].volume], ['el-GR', 0]);
    assert.equal(speech.unlocked, true);
  });
});
