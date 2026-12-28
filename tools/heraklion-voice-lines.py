"""Records Heraklion's own lines in several free, no-account neural voices: a pilot that replaces the one shared gTTS voice
for the passenger voices it covers, while `tools/heraklion-voice-names.py` keeps the shared gTTS place-name clips and the
shared `el` / `en` line fallback in `public/voices/heraklion/lines.json`.

Greek passenger voices use Pocket TTS Greek (myned-ai/pocket-tts-greek, CC BY 4.0, fine-tuned from kyutai/pocket-tts;
runs locally on CPU, no key, no account): Eleni for anna, Katerina for chrysa, Kostas for stavros and Spyros for
miltiadis. The tourist voice sloane uses Piper (rhasspy/piper-voices, en_GB-alba-medium) for the English lines. Both
synthesise offline from models downloaded once into a cache outside the repo; nothing is sent to a paid service.

Adds `voices` to lines.json, leaving `el` / `en` untouched as the shared fallback for voices and lines without their own clip:
  voices: { who: { voice, engine, prompt|model, el|en: { text: [id, seconds] } } }
Read by Sound.addLines (src/game/audio.js), which learns the shared clips first and then overrides them per voice.

Needs Python 3.10+ with `pocket-tts` and `piper-tts`, ffmpeg on PATH, and a few GB of disk for the cached models:
  python -m pip install pocket-tts piper-tts
  python tools/heraklion-voice-lines.py                         (all voices; reuses clips already here)
  python tools/heraklion-voice-lines.py --voice anna,chrysa,sloane   (pilot subset shipped in Dec 2026)
  python tools/heraklion-voice-lines.py --force                 (record the selected voices again)
  python tools/heraklion-voice-lines.py --voice anna,chrysa --index  (no synthesis: list the clips already on disk, even a partial pack)
A voice's pack may hold only the lines that have a clip; Sound.addLines falls back to the shared `el` / `en` clip for the rest.
Models are cached in ~/.cache/tarifas-heraklion-voices (override with VOICE_MODELS); Pocket TTS downloads its own
weights and voice prompts through huggingface_hub on first use.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'voices', 'heraklion')
LINES = os.path.join(OUT, 'lines.json')
RATE = 24000
BITRATE = 32000
FF = shutil.which('ffmpeg')
GREEK_CONFIG = 'hf://myned-ai/pocket-tts-greek/greek.yaml'
PIPER_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alba/medium/'
VOICES = {
    'anna': {'lang': 'el', 'engine': 'pocket-tts', 'voice': 'Pocket TTS Greek (myned-ai/pocket-tts-greek), Eleni', 'prompt': 'hf://myned-ai/pocket-tts-greek/voices/eleni.wav'},
    'chrysa': {'lang': 'el', 'engine': 'pocket-tts', 'voice': 'Pocket TTS Greek (myned-ai/pocket-tts-greek), Katerina', 'prompt': 'hf://myned-ai/pocket-tts-greek/voices/katerina.wav'},
    'stavros': {'lang': 'el', 'engine': 'pocket-tts', 'voice': 'Pocket TTS Greek (myned-ai/pocket-tts-greek), Kostas', 'prompt': 'hf://myned-ai/pocket-tts-greek/voices/kostas.wav'},
    'miltiadis': {'lang': 'el', 'engine': 'pocket-tts', 'voice': 'Pocket TTS Greek (myned-ai/pocket-tts-greek), Spyros', 'prompt': 'hf://myned-ai/pocket-tts-greek/voices/spyros.wav'},
    'sloane': {'lang': 'en', 'engine': 'piper', 'voice': 'Piper en_GB-alba-medium (rhasspy/piper-voices)', 'model': 'en_GB-alba-medium'},
}
# Latin words in the Greek lines, as a Greek voice says them (the same table as tools/heraklion-voice-names.py).
READ_LINE_EL = {'FORTH': 'Φορθ', 'GPS': 'τζι πι ες', 'VOAK': 'Βόακ', 'OFI': 'Όφι', 'PAGNI': 'Παγνή', 'KTEL': 'Κτελ'}
GREEK = re.compile(r'[\u0370-\u03ff\u1f00-\u1fff]')


def read_line_el(text):
    return re.sub(r'[A-Za-z]+', lambda m: READ_LINE_EL.get(m.group(0), m.group(0)), text)


def clip_id(who, lang, text):
    """Stable id of one voice's clip of a line, kept apart from the shared gTTS line ids."""
    return hashlib.sha1(f'voice:{who}:{lang}\n{text}'.encode('utf8')).hexdigest()[:16]


def models_dir():
    d = Path(os.environ.get('VOICE_MODELS') or Path.home() / '.cache' / 'tarifas-heraklion-voices')
    d.mkdir(parents=True, exist_ok=True)
    return d


def piper_model(name):
    d = models_dir() / 'piper'
    d.mkdir(parents=True, exist_ok=True)
    out, cfg = d / f'{name}.onnx', d / f'{name}.onnx.json'
    for path, file in ((out, f'{name}.onnx'), (cfg, f'{name}.onnx.json')):
        if not path.exists() or path.stat().st_size == 0:
            print(f'downloading {file}...', flush=True)
            tmp = str(path) + '.part'
            urllib.request.urlretrieve(f'{PIPER_BASE}{file}', tmp)
            os.replace(tmp, path)
    return str(out), str(cfg)


def level_pcm(a, rate):
    """Trims silence, evens the speech out to about -17 dBFS (like cast.js even) and fades the edges: int16 bytes, seconds."""
    import numpy as np
    a = np.asarray(a, dtype=np.float32).reshape(-1)
    if not len(a):
        raise RuntimeError('no audio')
    a = a - float(a.mean())
    peak = float(np.max(np.abs(a))) or 1.0
    on = np.abs(a) > max(0.01 * peak, 1e-4)
    if not on.any():
        raise RuntimeError('silent audio')
    idx = np.flatnonzero(on)
    a = a[max(0, idx[0] - int(0.04 * rate)):min(len(a), idx[-1] + int(0.08 * rate))]
    step = rate // 50
    if len(a) >= step * 2:
        frames = a[:len(a) // step * step].reshape(-1, step)
        rms = np.sqrt((frames ** 2).mean(axis=1))
        loud = rms[rms > rms.max() * 0.2]
        gain = 0.141 / (float(np.sqrt((loud ** 2).mean())) or 1.0)
        a = a * gain
    a = np.where(np.abs(a) > 0.85, np.sign(a) * (0.85 + 0.13 * np.tanh((np.abs(a) - 0.85) / 0.13)), a)
    f = min(len(a) // 4, int(0.008 * rate))
    if f > 1:
        ramp = np.linspace(0.0, 1.0, f, dtype=np.float32)
        a[:f] *= ramp
        a[-f:] *= ramp[::-1]
    return (np.clip(a, -1.0, 1.0) * 32767.0).astype('<i2').tobytes(), round(len(a) / rate, 2)


def encode(pcm, path):
    """Raw 16-bit mono PCM at RATE -> 32 kbps mono MP3 at 24 kHz."""
    tmp = path + '.part'
    r = subprocess.run([FF, '-v', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0', '-ac', '1', '-ar', str(RATE),
                        '-b:a', f'{BITRATE // 1000}k', '-map_metadata', '-1', '-f', 'mp3', tmp], input=pcm, capture_output=True)
    if r.returncode != 0:
        raise RuntimeError('ffmpeg: ' + r.stderr.decode('utf8', 'replace')[:200])
    os.replace(tmp, path)


def pocket_shard(job):
    """One process: load Pocket TTS Greek once, then make the clips of one shard."""
    import numpy as np
    import torch
    torch.set_num_threads(int(os.environ.get('POCKET_THREADS', '2')))
    from pocket_tts import TTSModel
    who, items = job
    spec = VOICES[who]
    model = TTSModel.load_model(config=GREEK_CONFIG)
    state = model.get_state_for_audio_prompt(spec['prompt'])
    made = []
    for n, (cid, text, path) in enumerate(items, 1):
        for attempt in range(3):
            try:
                audio = model.generate_audio(state, text).detach().cpu().numpy()
                pcm, secs = level_pcm(audio, RATE)
                if secs < 0.2:
                    raise RuntimeError(f'too short: {secs} s')
                encode(pcm, path)
                made.append((cid, secs))
                print(f'  {who} {n}/{len(items)} {secs}s {text[:34]}', flush=True)
                break
            except Exception as e:  # noqa: BLE001 - a rare bad draw: try again
                print(f'  {who} retry {attempt + 1} for {cid}: {e}', flush=True)
                if attempt == 2:
                    raise
    return made


def piper_shard(job):
    who, items = job
    import numpy as np
    from piper_tts import PiperVoice
    spec = VOICES[who]
    model_path, config_path = piper_model(spec['model'])
    voice = PiperVoice.load(model_path, config_path=config_path)
    made = []
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, 'line.wav')
        for cid, text, path in items:
            import wave
            with wave.open(wav, 'wb') as w:
                voice.synthesize_wav(text, w)
            with wave.open(wav, 'rb') as w:
                rate = w.getframerate()
                a = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768.0
            if rate != RATE:
                # linear resample to 24 kHz is enough for speech at 22.05 kHz -> 24 kHz, but let ffmpeg do it properly
                raw = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
                r = subprocess.run([FF, '-v', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0', '-ac', '1', '-ar', str(RATE),
                                    '-f', 's16le', 'pipe:1'], input=raw, capture_output=True, check=True)
                a = np.frombuffer(r.stdout, dtype='<i2').astype(np.float32) / 32768.0
            pcm, secs = level_pcm(a, RATE)
            encode(pcm, path)
            made.append((cid, secs))
            print(f'  {who} {len(made)}/{len(items)} {secs}s {text[:34]}', flush=True)
    return made


def shards(voices, base, force):
    """[(who, [(id, spoken, path), ...])], split so every CPU has work."""
    jobs = []
    size = max(1, int(ARG.get('shard', 40)))
    for who in voices:
        lang = VOICES[who]['lang']
        items = []
        for text in base[lang]:
            cid = clip_id(who, lang, text)
            path = os.path.join(OUT, cid + '.mp3')
            if not force and os.path.exists(path) and os.path.getsize(path) > 1000:
                continue
            spoken = read_line_el(text) if lang == 'el' else text
            items.append((cid, spoken, path))
        for i in range(0, len(items), size):
            jobs.append((who, items[i:i + size]))
    return jobs


def main():
    global ARG
    if not FF:
        raise SystemExit('ffmpeg is needed on PATH to write 32 kbps mono MP3 clips')
    voices = [v.strip() for v in (ARG.get('voice') or ','.join(VOICES)).split(',') if v.strip()]
    bad = [v for v in voices if v not in VOICES]
    if bad:
        raise SystemExit(f'unknown voice(s): {", ".join(bad)}; choose from {", ".join(VOICES)}')
    force = '--force' in sys.argv
    index_only = '--index' in sys.argv  # no synthesis: index the clips already on disk (partial packs are allowed)
    with open(LINES, encoding='utf8') as f:
        data = json.load(f)
    base = {'el': data.get('el') or {}, 'en': data.get('en') or {}}
    for lang, items in base.items():
        for text in items:
            spoken = read_line_el(text) if lang == 'el' else text
            if not spoken:
                raise SystemExit(f'lines {lang}: nothing to say for {text!r}')
            if lang == 'el' and (not GREEK.search(spoken) or re.search(r'[A-Za-z]', spoken)):
                raise SystemExit(f'lines el: not clean Greek for {text!r}: {spoken!r} (add Latin words to READ_LINE_EL)')
            if lang == 'en' and GREEK.search(spoken):
                raise SystemExit(f'lines en: Greek in an English line: {spoken!r}')
    jobs = [] if index_only else shards(voices, base, force)
    print(f'{len(jobs)} shard(s) for {", ".join(voices)}: {sum(len(j[1]) for j in jobs)} clips to record, {len(voices)} voice(s), {"index only" if index_only else "force" if force else "reusing clips already here"}', flush=True)
    os.makedirs(OUT, exist_ok=True)
    made = {}
    if jobs:
        workers = max(1, min(int(ARG.get('workers', 8)), len(jobs)))
        with ProcessPoolExecutor(max_workers=workers) as pool:
            futs = [pool.submit(piper_shard if VOICES[job[0]]['engine'] == 'piper' else pocket_shard, job) for job in jobs]
            for fut in as_completed(futs):
                for cid, secs in fut.result():
                    made[cid] = secs
    # seconds of every selected voice clip, from the recording or from the MP3 itself
    old = data.get('voices') or {}
    packs = dict(old)
    for who in voices:
        lang, spec = VOICES[who]['lang'], VOICES[who]
        clips = {}
        for text, item in base[lang].items():
            cid = clip_id(who, lang, text)
            path = os.path.join(OUT, cid + '.mp3')
            exists = os.path.exists(path) and os.path.getsize(path) > 1000
            if cid not in made:
                if not exists:
                    if index_only:
                        continue
                    raise SystemExit(f'missing clip {cid} for {who}: {text}')
                made[cid] = round(max(0.2, os.path.getsize(path) * 8 / BITRATE - 0.04), 2)
            clips[text] = [cid, made[cid]]
        if not clips:
            if index_only:
                print(f'  {who}: no clips on disk, skipped', flush=True)
                continue
            raise SystemExit(f'no clips for {who}')
        packs[who] = {
            'voice': spec['voice'],
            'engine': spec['engine'],
            **({'prompt': spec['prompt'].rsplit('/', 1)[-1]} if spec['engine'] == 'pocket-tts' else {'model': spec['model']}),
            lang: clips,
        }
    data['voices'] = dict(sorted(packs.items()))
    data['note'] = 'Generated by tools/heraklion-voice-names.py (shared fallback el/en) and tools/heraklion-voice-lines.py (per-voice lines); do not hand-edit.'
    with open(LINES, 'w', encoding='utf8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        f.write('\n')
    # remove clips no longer named in any of the lists (names.json, shared lines, per-voice lines)
    names_path = os.path.join(OUT, 'names.json')
    names = json.load(open(names_path, encoding='utf8')) if os.path.exists(names_path) else {}
    keep = {item[0] + '.mp3' for pack in packs.values() for lang in ('el', 'en') for item in (pack.get(lang) or {}).values()}
    keep |= {item[0] + '.mp3' for lang in ('el', 'en') for item in base[lang].values()}
    keep |= {item[0] + '.mp3' for g in ('famous', 'landmarks', 'streets', 'numbers') for item in (names.get(g) or {}).values()}
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f not in keep:
            os.remove(os.path.join(OUT, f))
        elif f.endswith('.part'):
            os.remove(os.path.join(OUT, f))
    total = sum(os.path.getsize(os.path.join(OUT, item[0] + '.mp3')) for pack in packs.values() for lang in ('el', 'en') for item in (pack.get(lang) or {}).values())
    print(f'wrote lines.json with {len(packs)} voice(s): {", ".join(packs)}; {sum(len(p.get("el") or {}) + len(p.get("en") or {}) for p in packs.values())} per-voice clips, {total / 1024:.0f} KB', flush=True)


ARG = {}
if __name__ == '__main__':
    args = sys.argv[1:]
    for i, a in enumerate(args):
        if a in ('--voice', '--workers', '--shard') and i + 1 < len(args):
            ARG[a[2:]] = args[i + 1]
        elif a.startswith('--') and '=' in a:
            k, v = a[2:].split('=', 1)
            if k in ('voice', 'workers', 'shard'):
                ARG[k] = v
    main()
