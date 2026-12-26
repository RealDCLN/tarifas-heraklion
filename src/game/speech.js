// The browser's own voice (Web Speech API) for passengers whose lines have no recording. A draft city such as Heraklion ships no
// voice pack yet: a destination written only on the subtitle would never be heard. Recorded voices stay in audio.js; this is the fallback.

const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;
const WAIT = 450; // milliseconds to wait for the voices that Chrome and Android list only after they are asked for the first time
const AGAIN = 80; // milliseconds after a cancel before the next utterance, for Chrome drops one that follows in the same tick

/** The language a line is spoken in: Greek for Greek words, English for the English of a tourist. */
export const language = (text) => (GREEK.test(String(text)) ? 'el-GR' : 'en-GB');

/** How many seconds a line takes to say, more or less. The browser does not tell, so this is only a little longer than most voices need. */
export const seconds = (text) => Math.min(30, Math.max(1.2, 0.9 + String(text).length * 0.08));

/**
 * Whether a line goes to the browser's voice instead of the recordings.
 * text: what is to be said. clips: recordings found for it. left: letters that no recording covers.
 * draft: a city with no recorded voice pack yet. outside: a voice of the street, not the passenger in the cab.
 */
export function fallback({ text = '', clips = 0, left = 0, draft = false, outside = false } = {}) {
  if (outside || !String(text).trim()) return false;
  if (clips && !left) return false; // completely recorded: the recordings
  if (clips && !draft) return false; // partly recorded in a city with a pack: as before, the recordings alone
  return true; // nothing recorded, or a draft city where the bare greeting alone would leave out the place
}

const norm = (l) => String(l || '').trim().toLowerCase().replace(/_/g, '-');

/** The best voice for a language: the same region first, then another region of the same language; a local voice before a remote one. */
export function bestVoice(voices, lang) {
  const want = norm(lang), stem = want.split('-')[0];
  let best = null, top = 0;
  for (const v of voices || []) {
    const l = norm(v?.lang);
    if (!l) continue;
    const fit = l === want ? 2 : l.split('-')[0] === stem ? 1 : 0;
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
  /** Resolves as soon as a voice for lang is known, or after WAIT: a missing voice must not hold the game. */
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
      const timer = setTimeout(finish, WAIT);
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
    this.cancel();
    const mine = ++this.token;
    this.ready(lang).then(() => {
      if (mine !== this.token) return;
      const start = () => {
        if (mine !== this.token) return;
        const s = this.synth;
        if (!s) return void onerror?.(new Error('no speech'));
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
          const voice = bestVoice(this.voices.length ? this.voices : this.refresh(), lang);
          const u = new globalThis.SpeechSynthesisUtterance(String(text));
          u.lang = lang;
          if (voice) u.voice = voice;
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
