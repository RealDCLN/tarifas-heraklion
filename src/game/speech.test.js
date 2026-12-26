// The browser's own voice for the place phrase that no clip covers: which language and voice it picks, when it is used at all, what is left of a
// line after its recordings, and that Greek words are never handed to an English voice.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestVoice, language, placeRemainder, seconds, Speech } from './speech.js';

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
const EL = { name: 'Stefanos', lang: 'el-GR', localService: true }, EN = { name: 'Daniel', lang: 'en-GB', localService: true };

test('Greek words are spoken as Greek, a tourist\'s English as English, and digits a Greek says are Greek too', () => {
  assert.equal(language('Καλησπέρα! Στην Κνωσό, παρακαλώ.'), 'el-GR');
  assert.equal(language('Καλησπέρα! Στην Κλινική Creta InterClinic, παρακαλώ.'), 'el-GR'); // a Latin name inside a Greek line does not change the voice
  assert.equal(language('To Knossos, please.'), 'en-GB');
  assert.equal(language(''), 'en-GB');
  assert.equal(language('47', 'anna'), 'el-GR', 'a bare house number is said by a Greek voice');
  assert.equal(language('Knossos', 'anna'), 'el-GR', 'so is a Latin name that a Greek passenger asks for');
  assert.equal(language('47', 'sloane'), 'en-GB');
  assert.equal(language('Knossos', 'sloane'), 'en-GB');
  assert.equal(language('47'), 'en-GB');
});

test('the voice is chosen by language: the same region first, a local voice before a remote one, and never another language', () => {
  const V = (name, lang, localService = true) => ({ name, lang, localService });
  const all = [V('Stefanos', 'el-GR'), V('Google Ελληνικά', 'el-GR', false), V('Daniel', 'en-GB'), V('Greek US', 'el-US'), V('Catalan', 'ca-ES')];
  assert.equal(bestVoice(all, 'el-GR').name, 'Stefanos');
  assert.equal(bestVoice([V('Google Ελληνικά', 'el-GR', false), V('Stefanos', 'el-GR')], 'el-GR').name, 'Stefanos');
  assert.equal(bestVoice([V('Google Ελληνικά', 'el-GR', false), V('Greek US', 'el-US')], 'el-GR').name, 'Google Ελληνικά');
  assert.equal(bestVoice([V('Greek US', 'el-US')], 'el-GR').name, 'Greek US');
  assert.equal(bestVoice(all, 'en-GB').name, 'Daniel');
  assert.equal(bestVoice([V('underscore', 'el_GR')], 'el-GR').name, 'underscore');
  assert.equal(bestVoice([V('Greek US', 'el-US'), V('Stefanos', 'el-GR')], 'en-US'), null, 'an English request does not get the Greek voice');
  assert.equal(bestVoice(all, 'fr-FR'), null);
  assert.equal(bestVoice([V('Greek', '')], 'el-GR').name, 'Greek', 'a voice without lang is trusted by its name');
  assert.equal(bestVoice([V('English', '')], 'el-GR'), null, 'an unnamed language is never given Greek words');
  assert.equal(bestVoice([], 'el-GR'), null);
  assert.equal(bestVoice(undefined, 'el-GR'), null);
});

test('only the place phrase is left after the parts that are recorded, never the greeting or the politeness around it', () => {
  const cases = [
    ['καλησπέρα! στην κνωσό, παρακαλώ', 'στην κνωσό'],
    ['καλησπέρα! στα κτελ, στον σταθμό λιμένος, παρακαλώ', 'στα κτελ, στον σταθμό λιμένος'],
    ['καλησπέρα. la palma, παρακαλώ. είναι στην οδό αγίου ραφαήλ', 'la palma'],
    ['καλησπέρα. πανεπιστήμιο κρήτης, παρακαλώ. είναι στην οδό καλοκαιρινού ανδρ.', 'πανεπιστήμιο κρήτης'],
    ['καλησπέρα! πάμε ούλωφ πάλμε 47;', 'ούλωφ πάλμε 47'],
    ['καλησπέρα, ούλωφ πάλμε 47', 'ούλωφ πάλμε 47'],
    ['παρακαλώ', ''],
    ['παρακαλώ. είναι στην οδό βαγίας', ''],
    ['είναι στην οδό βαγίας', ''],
    ['ούλωφ πάλμε 47, παρακαλώ', 'ούλωφ πάλμε 47'],
    ['47, παρακαλώ', '47'],
    ['to knossos, please', 'knossos'],
    ['to la palma (hotel), please. it\'s on βαγίας.', 'la palma'],
    ['to knossos, please. it\'s on the street.', 'knossos'],
    ['ελευθερίου βενιζέλου 216, please.', 'ελευθερίου βενιζέλου 216'],
    ['', ''],
    ['   ', ''],
    [null, ''],
  ];
  for (const [rest, want] of cases) assert.equal(placeRemainder(rest), want, `${JSON.stringify(rest)} → ${JSON.stringify(want)}`);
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
    assert.equal(speech.supports('el-GR'), false, 'no Greek voice yet');
    speech.speak('Στην Κνωσό', 'el-GR', { onstart: () => heard.push('start'), onend: () => heard.push('end') });
    await tick();
    assert.equal(synth.made.length, 0, 'nothing is said before the voices are known');
    synth.getVoices = () => [EL, EN];
    synth.fire('voiceschanged');
    await tick(10);
    assert.equal(speech.supports('el-GR'), true);
    assert.equal(synth.made.length, 1);
    const u = synth.made[0];
    assert.deepEqual([u.text, u.lang, u.voice.name, u.volume], ['Στην Κνωσό', 'el-GR', 'Stefanos', 1]);
    synth.start(u);
    synth.end(u);
    assert.deepEqual(heard, ['start', 'end']);
  });
});

test('Greek words are never handed to an English voice (the American voice that spells every letter), and no voice means no words', async () => {
  const synth = engine([{ name: 'Microsoft Zira Desktop', lang: 'en-US', localService: true }]);
  await withEngine(synth, async () => {
    const speech = new Speech(10), errors = [], heard = [];
    assert.equal(speech.supports('el-GR'), false, 'an American English voice is not a Greek voice');
    assert.equal(speech.supports('en-US'), true);
    speech.speak('Στην Κνωσό', 'el-GR', { onstart: () => heard.push('start'), onerror: (e) => errors.push(e) });
    await tick(25);
    assert.deepEqual([synth.made.length, heard], [0, []], 'not a Greek syllable goes to the English voice');
    assert.equal(synth.speaking, false);
    assert.equal(synth.pending, false);
    assert.equal(synth.cancelled, 0);
    assert.equal(errors[0].error, 'voice-unavailable');
    assert.equal(errors[0].quiet, true);
    // even a caller that labels Greek as English does not get the American voice
    speech.speak('Καλησπέρα! Στην Κνωσό, παρακαλώ.', 'en-GB', { onerror: (e) => errors.push(e) });
    await tick(25);
    assert.equal(synth.made.length, 0);
    assert.equal(errors.length, 2);
    // English words may go to the English voice, and only those
    speech.speak('Knossos', 'en-GB', { onstart: () => heard.push('start'), onend: () => heard.push('end') });
    await tick(25);
    assert.equal(synth.made.length, 1);
    const u = synth.made[0];
    assert.deepEqual([u.text, u.lang, u.voice.name], ['Knossos', 'en-GB', 'Microsoft Zira Desktop']);
    synth.start(u);
    synth.end(u);
    assert.deepEqual(heard, ['start', 'end']);
  });
});

test('a line that is cut off can neither start, end nor fail after the one that took its place', async () => {
  const synth = engine([EL]);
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
  const synth = engine([EL]);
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
    const speech = new Speech(10), heard = [];
    assert.equal(speech.available, false);
    assert.equal(speech.supports('el-GR'), false);
    speech.unlock();
    speech.cancel();
    speech.speak('Καλησπέρα.', 'el-GR', { onerror: (e) => heard.push(e.message) });
    await tick(25);
    assert.deepEqual(heard, ['no speech']);
  });
});

test('the tap on Play unlocks the engine once, with a silent blank', async () => {
  const synth = engine([EL]);
  await withEngine(synth, async () => {
    const speech = new Speech();
    speech.unlock();
    speech.unlock();
    assert.equal(synth.made.length, 1);
    assert.deepEqual([synth.made[0].lang, synth.made[0].volume], ['el-GR', 0]);
    assert.equal(speech.unlocked, true);
  });
});
