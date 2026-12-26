"""Records the Greek place-name clips that Heraklion passengers say after the lines already recorded: a draft city has no voice pack of its own,
so the browser used to read whole sentences, and with no Greek system voice it spelled Greek letters in an American voice.

Writes public/voices/heraklion/<id>.mp3 and public/voices/heraklion/names.json, read by src/game/audio.js (addNames/loadNames).
Needs gTTS (Greek), ffmpeg/ffprobe (32 kbps mono MP3, 24 kHz), Node.js (to read PLACES from doors.js), and no API key:
  python -m pip install gTTS
  python tools/heraklion-voice-names.py            (reuse clips already here, record the missing ones)
  python tools/heraklion-voice-names.py --force    (record everything again)
  python tools/heraklion-voice-names.py --head     (read the map from git HEAD, for when the working copy is being rebuilt)

The clips are the place phrases of the map's famous places and doors.js PLACES, the landmark names, and the street names and house numbers of the
addresses. Each entry in names.json is [id, seconds]; ids are stable for a given voice and text, so a clip that is already there is not recorded
twice. The spoken text of Latin names is written in Greek letters (READ_* below), so the Greek voice never has to read Latin or an English name.
"""
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

from gtts import gTTS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'voices', 'heraklion')
VOICE = 'el'  # gTTS Greek voice
RATE = 24000
BITRATE = 32000
FORCE = '--force' in sys.argv
HEAD = '--head' in sys.argv

# Latin words inside Greek phrases, as a Greek voice says them.
READ_FAMOUS = {
    'στο FORTH': 'στο Φορθ',
    'στο Talos Plaza': 'στο Τάλος Πλάζα',
    'στο Bravo Water Park': 'στο Μπράβο Γουότερ Παρκ',
    'στην Κλινική Creta InterClinic': 'στην Κλινική Κρέτα Ίντερ Κλίνικ',
}
# Landmarks whose map name is in Latin letters: what the Greek voice reads.
READ_LANDMARKS = {
    'La Palma': 'Λα Πάλμα',
    'Lino Mare': 'Λίνο Μάρε',
    'Manos Studios Hotel': 'Μάνος Στούντιος Χότελ',
    'Paralos Lifestyle Beach': 'Πάραλος Λάιφσταϊλ Μπιτς',
    'Petousis Hotel & Suites': 'Πετούσης Χότελ και Σουίτς',
    'Marilena': 'Μαριλένα',
    'Emi Seaside': 'Έμι Σίσαϊντ',
    'Frank Apartments': 'Φρανκ Απαρτμέντς',
    'Hotel Australia': 'Χότελ Αυστραλία',
    'Georgia garden Hotel': 'Τζόρτζια Γκάρντεν Χότελ',
    'Villa Marina': 'Βίλα Μαρίνα',
    'Sun Hotel': 'Σαν Χότελ',
    'Vanisko': 'Βανίσκο',
    'Creta InterClinic': 'Κρέτα Ίντερ Κλίνικ',
    'Porta Suites': 'Πόρτα Σουίτς',
    'Castello City Hotel': 'Καστέλο Σίτι Χότελ',
    'El Greco Hotel': 'Ελ Γκρέκο Χότελ',
    'Veneziano Boutique Hotel': 'Βενετσιάνο Μπουτίκ Χότελ',
    'Artion': 'Άρτιον',
    'Lemon Garden': 'Λέμον Γκάρντεν',
    'Metropole Urban': 'Μετρόπολ Ούρμπαν',
    'Atrion': 'Άτριον',
    'Hotel Kastro': 'Χότελ Κάστρο',
    'Rea': 'Ρέα',
    'Mirabello Hotel': 'Μιραμπέλο Χότελ',
    'Mark Hotel': 'Μαρκ Χότελ',
    'DIMARGIO LUXURY HOTEL AND SPA': 'Διμάρτζιο Λάξουρι Χότελ εντ Σπα',
    'Kipos': 'Κήπος',
    'Palace of Knossos': 'Ανάκτορο Κνωσού',
    'Capsis Astoria': 'Κάψις Αστορία',
    'Daidalos': 'Δαίδαλος',
    'Hotel Olympic': 'Χότελ Όλιμπικ',
    'Hotel Olive Green': 'Χότελ Όλιβ Γκριν',
    'Affidea Ηρακλείου Κρήτης': 'Άφιντέα Ηρακλείου Κρήτης',
    'Raise Kornarou City Stay': 'Ρέιζ Κορνάρου Σίτι Στέι',
    'RAM Rulers': 'Ραμ Ρούλερς',
    'Lato Boutique Hotel': 'Λατώ Μπουτίκ Χότελ',
    'Kronos Hotel': 'Κρόνος Χότελ',
    'Ibis Styles': 'Ίμπις Στάιλς',
    'Pagopoieion Exclusive Suites': 'Παγοποιείον Εξκλούσιβ Σουίτς',
    'Candia Suits': 'Καντιά Σουίτς',
    'Infinity City Boutique': 'Ινφίνιτι Σίτι Μπουτίκ',
    'Hotel Lato Boutique': 'Χότελ Λατώ Μπουτίκ',
    'Evans': 'Έβανς',
    'Asterion': 'Αστέριον',
    'Hotel Galaxy': 'Χότελ Γκάλαξι',
    'centrovero-suites.gr': 'Τσεντροβέρο Σουίτς',
    'Megaron': 'Μέγαρον',
    'Marin Dream Hotel': 'Μάριν Ντριμ Χότελ',
    'Irini': 'Ειρήνη',
    'Athinaikon': 'Αθηναϊκόν',
    'Hotel Sofia': 'Χότελ Σοφία',
}
# Greek street abbreviations, as they are read aloud. An empty string drops an initial that is not certain.
STREET_WORDS = {
    'Ανδρ.': 'Ανδρέα', 'Γεωρ.': 'Γεωργίου', 'Γ.': 'Γεωργίου', 'Δημ.': 'Δημητρίου', 'Νικ.': 'Νικολάου',
    'Στεφ.': 'Στεφάνου', 'Αντ.': 'Αντωνίου', 'Βασ.': 'Βασιλείου', 'Κων.': 'Κωνσταντίνου', 'Μιχ.': 'Μιχαήλ',
    'Εμμ.': 'Εμμανουήλ', 'Μελ.': 'Μελετίου', 'Κυρ.': 'Κυριάκου', 'Κ.': 'Κωνσταντίνου', 'Ν.': 'Νικολάου',
    'Ι.Θ.': '', 'Τιμ.': '',
}
READ_STREETS = {
    '1770': 'χίλια επτακόσια εβδομήντα',
    '1922': 'χίλια εννιακόσια είκοσι δύο',
    '25ης Αυγούστου': 'εικοστής πέμπτης Αυγούστου',
    '62 Μαρτύρων': 'εξήντα δύο Μαρτύρων',
    '62 Μαρτύρων Λ.': 'Λεωφόρος εξήντα δύο Μαρτύρων',
    'Ε.Α.Μ.': 'ΕΑΜ',
    'Ε.Ο.Κ.': 'ΕΟΚ',
    'Ι': 'Γιώτα',
}
ONES = ['μηδέν', 'ένα', 'δύο', 'τρία', 'τέσσερα', 'πέντε', 'έξι', 'επτά', 'οκτώ', 'εννέα']
TEENS = {10: 'δέκα', 11: 'έντεκα', 12: 'δώδεκα', 13: 'δεκατρία', 14: 'δεκατέσσερα', 15: 'δεκαπέντε', 16: 'δεκαέξι', 17: 'δεκαεπτά', 18: 'δεκαοκτώ', 19: 'δεκαεννέα'}
TENS = {2: 'είκοσι', 3: 'τριάντα', 4: 'σαράντα', 5: 'πενήντα', 6: 'εξήντα', 7: 'εβδομήντα', 8: 'ογδόντα', 9: 'ενενήντα'}
HUNDREDS = {1: 'εκατό', 2: 'διακόσια', 3: 'τριακόσια', 4: 'τετρακόσια', 5: 'πεντακόσια', 6: 'εξακόσια', 7: 'επτακόσια', 8: 'οκτακόσια', 9: 'εννιακόσια'}
GREEK = re.compile(r'[\u0370-\u03ff\u1f00-\u1fff]')


def greek_number(n):
    """0 to 999, in the words a Greek says an address with."""
    if n == 0:
        return ONES[0]
    parts = []
    h, r = divmod(n, 100)
    if h == 1:
        parts.append('εκατό' if r == 0 else 'εκατόν')
    elif h > 1:
        parts.append(HUNDREDS[h])
    if r:
        if r < 10:
            parts.append(ONES[r])
        elif r < 20:
            parts.append(TEENS[r])
        else:
            t, o = divmod(r, 10)
            parts.append(TENS[t] + ((' ' + ONES[o]) if o else ''))
    return ' '.join(parts)


def read_number(text):
    m = re.fullmatch(r'(\d+)\s*([A-Za-zΑ-Ωα-ω])?', text.strip())
    if not m:
        return text
    spoken = greek_number(int(m.group(1)))
    if m.group(2):
        spoken += ' άλφα' if m.group(2).upper() in ('A', 'Α') else ' ' + m.group(2)
    return spoken


def read_street(name):
    if name in READ_STREETS:
        return READ_STREETS[name]
    tokens = name.split()
    if tokens and tokens[-1] == 'Λ.':
        rest = ' '.join(tokens[:-1])
        if rest.startswith('Πάροδος '):
            return 'Πάροδος Λεωφόρου ' + rest[len('Πάροδος '):]
        return 'Λεωφόρος ' + rest
    return ' '.join(STREET_WORDS.get(t, t) for t in tokens if STREET_WORDS.get(t, t)).strip()


def read_famous(phrase):
    return READ_FAMOUS.get(phrase, phrase)


def read_landmark(name):
    if name in READ_LANDMARKS:
        return READ_LANDMARKS[name]
    return name


def head_json(path):
    return json.loads(subprocess.run(['git', 'show', 'HEAD:' + path], cwd=ROOT, capture_output=True, check=True).stdout.decode('utf8'))


def places_js():
    code = "import { PLACES } from './src/cities/heraklion/doors.js'; console.log(JSON.stringify(PLACES.map((p) => [p[0], p[1]])))"
    out = subprocess.run(['node', '--input-type=module', '-e', code], cwd=ROOT, capture_output=True, check=True, env={**os.environ, 'CITY_ID': 'heraklion'}).stdout.decode('utf8')
    return json.loads(out)


def lists():
    places = head_json('public/heraklion/map/places.json') if HEAD else json.load(open(os.path.join(ROOT, 'public/heraklion/map/places.json'), encoding='utf8'))
    graph = head_json('public/heraklion/map/graph.json') if HEAD else json.load(open(os.path.join(ROOT, 'public/heraklion/map/graph.json'), encoding='utf8'))
    places_rows = places_js()
    recorded = {en for _, en in places_rows}
    famous = [row[0] for row in places['famous'] if row[1] not in recorded] + [to for to, _ in places_rows]
    goes = lambda l: l[2] != 'station' and len(l[0]) < 46
    landmarks = [l[0] for l in places['landmarks'] if goes(l)]
    streets = sorted({graph['names'][a[0]][0] for a in places['addresses'] if a[0] < len(graph['names']) and graph['names'][a[0]][0]})
    numbers = sorted({a[1] for a in places['addresses']}, key=lambda n: (int(re.match(r'\d+', n).group()), n))
    return famous, landmarks, streets, numbers


def clip_id(text):
    return hashlib.sha1((VOICE + '\n' + text).encode('utf8')).hexdigest()[:16]


def tts(text):
    """Greek MP3 at 32 kbps mono, 24 kHz. gTTS sends 64 kbps; ffmpeg shrinks it for the public folder."""
    last = None
    for k in range(4):
        try:
            raw = io.BytesIO()
            gTTS(text, lang=VOICE, slow=False).write_to_fp(raw)
            data = raw.getvalue()
            if not data:
                raise RuntimeError('empty')
            if not FF:
                return data
            return subprocess.run([FF, '-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', str(RATE), '-b:a', str(BITRATE // 1000) + 'k', '-map_metadata', '-1', '-f', 'mp3', 'pipe:1'], input=data, capture_output=True, check=True).stdout
        except Exception as e:  # noqa: BLE001 - the service now and then drops a request
            last = e
    raise RuntimeError(f'gTTS failed for {text!r}: {last}')


def duration(path):
    if FFPROBE:
        out = subprocess.run([FFPROBE, '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], capture_output=True, text=True)
        try:
            return round(float(out.stdout.strip()), 2)
        except ValueError:
            pass
    rate = BITRATE if FF else 64000  # gTTS sends 64 kbps when there is no ffmpeg to shrink it
    return round(max(0.2, os.path.getsize(path) * 8 / rate - 0.04), 2)


FF = shutil.which('ffmpeg')
FFPROBE = shutil.which('ffprobe')


def main():
    famous, landmarks, streets, numbers = lists()
    groups = {
        'famous': {text: read_famous(text) for text in dict.fromkeys(famous)},
        'landmarks': {text: read_landmark(text) for text in dict.fromkeys(landmarks)},
        'streets': {text: read_street(text) for text in dict.fromkeys(streets)},
        'numbers': {text: read_number(text) for text in dict.fromkeys(numbers)},
    }
    for group, items in groups.items():
        for key, spoken in items.items():
            if not spoken:
                raise SystemExit(f'{group}: nothing to say for {key!r}')
            if not GREEK.search(spoken):
                raise SystemExit(f'{group}: no Greek in what is to be said for {key!r}: {spoken!r}')
            if re.search(r'[A-Za-z]', spoken):
                raise SystemExit(f'{group}: Latin letters left in what is to be said for {key!r}: {spoken!r}')
    jobs = {}
    for group, items in groups.items():
        for text in items.values():
            jobs[clip_id(text)] = text
    os.makedirs(OUT, exist_ok=True)
    todo = [(i, t) for i, t in sorted(jobs.items()) if FORCE or not (os.path.exists(os.path.join(OUT, i + '.mp3')) and os.path.getsize(os.path.join(OUT, i + '.mp3')) > 0)]
    print(f'{len(jobs)} clips, {len(todo)} to record, {"ffmpeg" if FF else "no ffmpeg: 64 kbps gTTS mp3"}, {"HEAD map" if HEAD else "working map"}', flush=True)

    def make(pair):
        i, text = pair
        path = os.path.join(OUT, i + '.mp3')
        data = tts(text)
        with open(path, 'wb') as f:
            f.write(data)
        return i, duration(path)

    secs = {}
    if todo:
        with ThreadPoolExecutor(max_workers=4) as pool:
            for n, (i, s) in enumerate(pool.map(make, todo), 1):
                secs[i] = s
                if n % 50 == 0 or n == len(todo):
                    print(f'  {n}/{len(todo)}', flush=True)
    for i in jobs:
        path = os.path.join(OUT, i + '.mp3')
        if i not in secs:
            secs[i] = duration(path)
    names = {
        'voice': f'gTTS el ({RATE} Hz, {BITRATE // 1000} kbps mono MP3)',
        'made': '2026-12-26',
        'note': 'Generated by tools/heraklion-voice-names.py; do not hand-edit.',
        **{group: {key: [clip_id(spoken), secs[clip_id(spoken)]] for key, spoken in items.items()} for group, items in groups.items()},
    }
    with open(os.path.join(OUT, 'names.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(names, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        f.write('\n')
    # remove clips no longer named
    keep = {i + '.mp3' for i in jobs}
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f not in keep:
            os.remove(os.path.join(OUT, f))
    total = sum(os.path.getsize(os.path.join(OUT, i + '.mp3')) for i in jobs)
    print(f'wrote {len(jobs)} clips, {total / 1024:.0f} KB, names.json {os.path.getsize(os.path.join(OUT, "names.json"))} bytes')
    for group, items in groups.items():
        print(f'  {group}: {len(items)}')


if __name__ == '__main__':
    main()
