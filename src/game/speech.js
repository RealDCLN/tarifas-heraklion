// The browser's own voice (Web Speech API), only for the place phrase that neither the shared recordings nor the place-name clips cover.
// A draft city such as Heraklion ships no voice pack yet: a destination written only on the subtitle would never be heard. Recorded voices stay
// in audio.js; this is the fallback, and it never hands Greek words to a voice that does not speak Greek.

const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;
const GREEK_VOICES = new Set(['anna', 'chrysa', 'stavros', 'miltiadis']); // src/game/cast.js: the voices of Greek passengers
const WAIT = 450; // milliseconds to wait for the voices that Chrome and Android list only after they are asked for the first time
const AGAIN = 80; // milliseconds after a cancel before the next utterance, for Chrome drops one that follows in the same tick
const NAMED = { el: /greek|ελλην/i, en: /english|αγγλ/i }; // for a voice that gives no lang, only a name that says it

/** The language a line is spoken in: the Greek of a Greek passenger (even when only digits or a Latin name are left), the English of a tourist. */
export const language = (text, who) => {
  if (who === 'sloane') return 'en-GB';
  if (GREEK.test(String(text)) || GREEK_VOICES.has(who)) return 'el-GR';
  return 'en-GB';
};

/** How many seconds a line takes to say, more or less. The browser does not tell, so this is only a little longer than most voices need. */
export const seconds = (text) => Math.min(30, Math.max(1.2, 0.9 + String(text).length * 0.08));

/**
 * What is left of a passenger's destination line after the recordings and place-name clips that cover it: only the place phrase itself, never the
 * greeting or the politeness around it. rest: the key() form of the line (lower case, no trailing full stop). '' when nothing is left to say.
 *   «Καλησπέρα! Στην Κνωσό, παρακαλώ.» with only Καλησπέρα recorded → «στην κνωσό»
 *   «Καλησπέρα. La Palma, παρακαλώ. Είναι στην οδό …» with only Καλησπέρα recorded → «la palma»
 *   «Καλησπέρα! Πάμε Ούλωφ Πάλμε 47;» with nothing recorded → «ούλωφ πάλμε 47»
 *   «Καλησπέρα! Στην Κνωσό, παρακαλώ.» with Στην Κνωσό already played → «» (only παρακαλώ is left)
 *   «To Knossos, please.» (a tourist) → «knossos»
 */
export function placeRemainder(rest) {
  let s = String(rest || '').trim();
  if (!s) return '';
  s = s.replace(/^(?:καλησπέρα|γεια σας|γεια σου|γεια|hello|hi|good (?:evening|morning|afternoon))[\s,.;:!?]*/iu, '');
  s = s.replace(/^(?:πάμε|to|let'?s go)\s+/iu, '');
  s = s.replace(/\s*,?\s*παρακαλώ(?!\p{L})[\s\S]*$/u, ''); // παρακαλώ, and the «Είναι στην οδό …» that follows a landmark's name
  s = s.replace(/\s*\.?\s*είναι\s+(?:στην|στον|στη|στα|στο|στις|στους)(?!\p{L})[\s\S]*$/u, '');
  s = s.replace(/[\s,]*\bplease\b[\s\S]*$/i, '');
  s = s.replace(/\s*,?\s*it'?s on\b[\s\S]*$/i, '');
  s = s.replace(/\s*\([^)]*\)\s*$/u, ''); // the kind of a landmark, as the English ask adds it: «La Palma (hotel)»
  s = s.replace(/^[\s,.;:!?·-]+|[\s,.;:!?·-]+$/gu, '');
  return /^(?:παρακαλώ|σας παρακαλώ|please)$/iu.test(s) ? '' : s;
}

const norm = (l) => String(l || '').trim().toLowerCase().replace(/_/g, '-');

/** The best voice for a language: the same region first, then another region of the same language; a local voice before a remote one. Never another language. */
export function bestVoice(voices, lang) {
  const want = norm(lang), stem = want.split('-')[0];
  let best = null, top = 0;
  for (const v of voices || []) {
    const l = norm(v?.lang);
    const fit = l ? (l === want ? 2 : l.split('-')[0] === stem ? 1 : 0) : NAMED[stem]?.test(String(v?.name || '')) ? 1 : 0;
    if (!fit) continue;
    const score = fit * 2 + (v.localService !== false ? 1 : 0);
    if (score > top) best = v, top = score;
  }
  return best;
}

const clock = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const unref = (timer) => (timer?.unref?.(), timer);

/** The engine of one page: its voices, one utterance at a time, and no call back into a line that has been cut off. */
export class Speech {
  voices = [];
  hooked = false;
  unlocked = false;
  token = 0;
  cancelledAt = -1e9;
  waiters = [];
  asked = new Set(); // languages for which the list of voices has already been waited for once
  failsafe = 0;
  waitMs = WAIT;

  constructor(wait = WAIT) { this.waitMs = wait; }

  get synth() {
    try { return globalThis.speechSynthesis || null; } catch { return null; }
  }
  /** Whether this browser has a voice to give at all. */
  get available() {
    try { return typeof globalThis.SpeechSynthesisUtterance === 'function' && typeof this.synth?.speak === 'function'; } catch { return false; }
  }
  refresh() {
    let list = [];
    try { list = this.synth?.getVoices?.() || []; } catch {}
    if (list.length) this.voices = Array.from(list);
    return this.voices;
  }
  load() {
    const s = this.synth;
    if (!s) return;
    if (!this.hooked) {
      this.hooked = true;
      try { s.addEventListener?.('voiceschanged', () => (this.refresh(), this.wake())); } catch {}
    }
    this.refresh();
  }
  wake() {
    for (const f of this.waiters.splice(0)) f();
  }
  /** Whether a real voice for this language is known now. Greek is never given to an English voice, and no voice at all gets no words. */
  supports(lang) {
    if (!this.available) return false;
    this.load();
    return !!bestVoice(this.voices, lang);
  }
  /** Resolves as soon as a voice for lang is known, or after waitMs: a missing voice must not hold the game. */
  ready(lang) {
    this.load();
    if (bestVoice(this.voices, lang) || !this.available) return Promise.resolve();
    if (this.asked.has(lang)) return Promise.resolve();
    this.asked.add(lang);
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.waiters = this.waiters.filter((f) => f !== finish);
        resolve();
      };
      const timer = setTimeout(finish, this.waitMs);
      this.waiters.push(finish);
    });
  }
  /** Somebody has just clicked Play: let the engine load its voices, and on browsers that speak only after a touch say a blank quietly once. */
  unlock() {
    if (this.unlocked || !this.available) return;
    this.unlocked = true;
    this.load();
    try {
      const s = this.synth;
      if (s.paused) s.resume();
      const blank = new globalThis.SpeechSynthesisUtterance(' ');
      blank.lang = 'el-GR';
      blank.volume = 0;
      s.speak(blank);
    } catch {}
  }
  /** Stops whatever is being said or is about to be; no callback of it is called afterwards. */
  cancel() {
    this.token++;
    this.wake();
    clearTimeout(this.failsafe);
    this.failsafe = 0;
    const s = this.synth;
    if (!s) return;
    let active = false;
    try { active = !!(s.speaking || s.pending); } catch {}
    if (active) {
      this.cancelledAt = clock();
      try { s.cancel(); } catch {}
    }
  }
  /** Says text in lang. onstart, onend and onerror are called only while this utterance is still the current one. */
  speak(text, lang, { onstart, onend, onerror } = {}) {
    // Greek words are only ever given to the Greek voice, however the caller labelled them.
    const sayLang = GREEK.test(String(text)) ? 'el-GR' : lang;
    if (sayLang !== lang) return this.speak(text, sayLang, { onstart, onend, onerror });
    this.cancel();
    const mine = ++this.token;
    this.ready(sayLang).then(() => {
      if (mine !== this.token) return;
      const start = () => {
        if (mine !== this.token) return;
        const s = this.synth;
        if (!s) return void onerror?.(Object.assign(new Error('no speech'), { quiet: true, error: 'voice-unavailable' }));
        let over = false;
        const finish = (how, e) => {
          if (over || mine !== this.token) return;
          over = true;
          this.token++;
          clearTimeout(this.failsafe);
          this.failsafe = 0;
          if (how === 'onend') onend?.(e);
          else onerror?.(e);
        };
        try {
          const voice = bestVoice(this.voices.length ? this.voices : this.refresh(), sayLang);
          // no voice for this language: say nothing rather than let the default (often American English) voice spell Greek letters one by one
          if (!voice) return void finish('onerror', Object.assign(new Error(`no ${sayLang} voice`), { quiet: true, error: 'voice-unavailable' }));
          const u = new globalThis.SpeechSynthesisUtterance(String(text));
          u.lang = sayLang;
          u.voice = voice;
          u.volume = 1;
          u.onstart = () => { if (mine === this.token) onstart?.(); };
          u.onend = () => finish('onend');
          u.onerror = (e) => finish('onerror', e);
          // some engines never say that they are done: then the turn ends by itself, a little after the line should have been over
          this.failsafe = unref(setTimeout(() => {
            if (mine !== this.token) return;
            try { s.cancel(); } catch {}
            finish('onend');
          }, (seconds(text) + 8) * 1000));
          if (s.paused) s.resume();
          s.speak(u);
        } catch (e) {
          finish('onerror', e);
        }
      };
      const delay = Math.max(0, AGAIN - (clock() - this.cancelledAt));
      if (delay > 0) unref(setTimeout(start, delay));
      else start();
    });
    return mine;
  }
}
