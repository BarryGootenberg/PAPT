"""
PAPT rabbi voice test: clone the rabbi's voice from his WhatsApp recordings with Hebrew ChatterBox (runs on this PC's
GPU, free) and read a few blessings and a Torah verse in it. Opens out/test/listen.html, where every try sits next to
the rabbi's real recording of the same words, so you can hear which setting sounds most like him.

Run it with test.bat (after setup.bat). His recordings go in the input folder and never leave this PC.

Tries: 3 pieces of his voice to clone from (speaking, reciting a blessing, chanting) x 2 ways of giving the text
(the siddur's own nikud, or plain text with nikud added by Phonikud). Pick the best pair; the full run uses that.
"""
import argparse, html, json, re, sys, time, unicodedata
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
# His recordings: the "Voice - Avraham" folder at the top of the PAPT folder (or this folder's input\).
# Both are git-ignored, so his voice never goes to GitHub.
INPUT = next((d for d in [HERE.parent.parent / 'Voice - Avraham', HERE / 'input'] if d.exists() and any(d.iterdir())), HERE / 'input')
OUT = HERE / 'out' / 'test'
PHONIKUD_MODEL = HERE / 'phonikud-1.0.int8.onnx'

# ---- the rabbi's recordings (files from WhatsApp, Dec 17 2026), found in input/ by the time in their name
TZAV = '16.58.01'        # Parashat Tzav, Vayikra 6:1-11, chanted
BLESSINGS = '17.00.04'   # the blessings before and after an aliyah
# Pieces of his voice to clone from (seconds). Each is about 10 s, the length ChatterBox listens to.
REFS = {
    'speaking': [(BLESSINGS, 3.0, 6.0), (BLESSINGS, 12.0, 18.2)],   # "...לפני ואחרי העלייה לתורה" / "עכשיו הקהל עונה... ואז העולה לתורה חוזר ואומר"
    'reciting': [(BLESSINGS, 48.0, 58.5)],                          # "ברוך אתה... אשר נתן לנו תורת אמת"
    'chanting': [(TZAV, 12.2, 22.5)],                               # Vayikra 6:2 "צו את אהרן..."
}
# His real recording of lines 3 and 4 below, to compare against.
REAL = {
    'torah-after': (BLESSINGS, 48.0, 68.5),
    'vayikra-6-2': (TZAV, 12.2, 41.6),
}

LINES = [
    ('candles', 'Shabbat candles',
     'בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר שֶׁל שַׁבַּת קֹדֶשׁ.'),
    ('hamotzi', 'HaMotzi',
     'בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, הַמּוֹצִיא לֶחֶם מִן הָאָרֶץ.'),
    ('torah-after', 'Blessing after the Torah reading (he recorded this one)',
     'בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר נָתַן לָנוּ תּוֹרַת אֱמֶת, וְחַיֵּי עוֹלָם נָטַע בְּתוֹכֵנוּ. בָּרוּךְ אַתָּה יְיָ, נוֹתֵן הַתּוֹרָה.'),
    ('vayikra-6-2', 'Vayikra 6:2 (he chanted this one)',
     'צַ֞ו אֶֽת־אַהֲרֹן֙ וְאֶת־בָּנָ֣יו לֵאמֹ֔ר זֹ֥את תּוֹרַ֖ת הָעֹלָ֑ה הִ֣וא הָעֹלָ֡ה עַל֩ מוֹקְדָ֨ה עַל־הַמִּזְבֵּ֤חַ כׇּל־הַלַּ֙יְלָה֙ עַד־הַבֹּ֔קֶר וְאֵ֥שׁ הַמִּזְבֵּ֖חַ תּ֥וּקַד בּֽוֹ׃'),
    ('tutor', 'A tutor line (everyday Hebrew)',
     'יַאלְלָה, בּוֹא נִקְרָא אֶת הָעֲלִיָּה הָרִאשׁוֹנָה בְּיַחַד. קָטָן עָלֶיךָ!'),
]

NAME = re.compile(r'(?<![\u05D0-\u05EA\u05B0-\u05C7])([\u05D5\u05D1\u05DC\u05DB\u05DE\u05D4][\u05B0-\u05BC\u05C1\u05C2\u05C7]*)?'
                  r'(\u05D9[\u05B0-\u05BC]*\u05D9[\u05B0-\u05BC]*|\u05D9[\u05B0-\u05BC]*\u05D4[\u05B0-\u05BC]*\u05D5[\u05B0-\u05BC]*\u05D4[\u05B0-\u05BC]*)(?![\u05D0-\u05EA\u05B0-\u05C7])')
ADONAI = 'אֲדֹנָי'
# Words read differently from how they are written (same fixes the app's Google voice uses).
SAY = {'לֵאמֹר': 'לֵמוֹר', 'הִוא': 'הִיא'}


def say_name(m, plain):
    pre = m.group(1) or ''
    name = ADONAI if not plain else 'אדונאי'
    if not pre:
        return name
    if plain:
        return pre[0] + name                                                     # לאדונאי
    keep = '\u05BC' if '\u05BC' in pre else ''
    return pre[0] + keep + '\u05B7' + 'א' + name[2:]                          # לַאדֹנָי: the prefix takes the a


def with_nikud(text):
    """The siddur's own nikud: trope and meteg out, maqaf as a space, God's name said Adonai."""
    t = unicodedata.normalize('NFD', text)
    t = re.sub(r'[\u0591-\u05AF\u05BD\u05C0\u05C4\u05C5]', '', t).replace('\u05BE', ' ').replace('\u05C3', '.')
    t = unicodedata.normalize('NFC', t)
    t = NAME.sub(lambda m: say_name(m, False), t)
    for a, b in SAY.items():
        t = t.replace(a, b)
    return re.sub(r'\s+', ' ', t).strip()


def by_phonikud(text, phonikud, lexicon):
    """Plain letters, then Phonikud adds modern Israeli nikud and stress itself."""
    t = unicodedata.normalize('NFC', with_nikud(text))
    t = t.replace(ADONAI, 'אדונאי')
    t = re.sub(r'[\u0591-\u05C7]', '', unicodedata.normalize('NFD', t))
    t = phonikud.add_diacritics(unicodedata.normalize('NFC', t))
    return re.sub(f'[{lexicon.NON_STANDARD_DIAC}]', '', t)


def load_audio(tag):
    files = [p for p in INPUT.iterdir() if p.is_file() and tag in p.name] if INPUT.exists() else []
    if not files:
        sys.exit(f'Could not find his recording with "{tag}" in its name in {INPUT}.\n'
                 'Put the 3 WhatsApp audio files from the rabbi in the "Voice - Avraham" folder (keep their names) and run test.bat again.')
    import av
    with av.open(str(files[0])) as box:
        stream = box.streams.audio[0]
        res = av.AudioResampler(format='flt', layout='mono', rate=44100)
        chunks = []
        for frame in box.decode(stream):
            for f in res.resample(frame):
                chunks.append(f.to_ndarray().reshape(-1))
        for f in res.resample(None):
            chunks.append(f.to_ndarray().reshape(-1))
    return np.concatenate(chunks).astype(np.float32), 44100


def cut(parts, cache):
    out = []
    for tag, a, b in parts:
        if tag not in cache:
            cache[tag] = load_audio(tag)
        y, sr = cache[tag]
        out.append(y[int(a * sr):int(b * sr)])
        out.append(np.zeros(int(0.25 * sr), dtype=np.float32))
    y = np.concatenate(out[:-1])
    return y / max(1e-6, float(np.abs(y).max())) * 0.9, 44100


def page(rows, refs, modes):
    cell = lambda f: f'<audio controls preload="none" src="{html.escape(f)}"></audio>' if f else '—'
    h = ['<!doctype html><meta charset="utf-8"><title>Rabbi voice test</title>',
         '<style>body{font:15px system-ui;background:#0d0b14;color:#eee;margin:24px}h2{margin:28px 0 6px}'
         'p.he{direction:rtl;font-size:22px;margin:4px 0 10px}table{border-collapse:collapse}td,th{padding:6px 10px;border:1px solid #333;vertical-align:top}'
         'th{background:#1c1830;text-align:left}audio{width:230px}.real{background:#14301f}</style>',
         '<h1>Rabbi voice test</h1><p>Each row: one way of giving the text. Each column: the piece of his voice it cloned from. '
         'Green = his real recording. Pick the column + row that sounds most like him and tell Claude.</p>']
    for key, label, text, files, real in rows:
        h.append(f'<h2>{html.escape(label)}</h2><p class="he">{html.escape(with_nikud(text))}</p><table><tr><th></th>')
        h += [f'<th>cloned from his {r}</th>' for r in refs] + ['</tr>']
        for m in modes:
            h.append(f'<tr><th>{"siddur nikud" if m == "nikud" else "Phonikud"}</th>' + ''.join(f'<td>{cell(files.get((r, m)))}</td>' for r in refs) + '</tr>')
        if real:
            h.append(f'<tr class="real"><th>his real recording</th><td colspan="{len(refs)}">{cell(real)}</td></tr>')
        h.append('</table>')
    (OUT / 'listen.html').write_text('\n'.join(h), encoding='utf-8')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='comma list of line keys to make (default: all)')
    ap.add_argument('--exaggeration', type=float, default=0.5, help='0.25 calm .. 1.0 very expressive')
    ap.add_argument('--cfg', type=float, default=0.5, help='lower (0.3) = slower, more careful')
    ap.add_argument('--seed', type=int, default=7)
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)

    import torch
    import perth
    if getattr(perth, 'PerthImplicitWatermarker', None) is None:
        # The Perth audio watermark has no Windows build; ChatterBox crashes without it, so pass the audio through as is.
        class _NoWatermark:
            def apply_watermark(self, wav, sample_rate=None, **kw):
                return wav
        perth.PerthImplicitWatermarker = _NoWatermark
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from phonikud_onnx import Phonikud
    from phonikud import lexicon

    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print('Using', torch.cuda.get_device_name(0) if device == 'cuda' else 'the CPU (slow: the GPU build of PyTorch did not load)')
    cache = {}
    for name, parts in REFS.items():
        y, sr = cut(parts, cache)
        sf.write(OUT / f'ref-{name}.wav', y, sr)
    real_files = {}
    for key, (tag, a, b) in REAL.items():
        y, sr = cut([(tag, a, b)], cache)
        sf.write(OUT / f'real-{key}.wav', y, sr)
        real_files[key] = f'real-{key}.wav'

    print('Loading the voice model (the first run downloads about 3 GB)...')
    model = ChatterboxMultilingualTTS.from_pretrained(device=device)
    phonikud = Phonikud(str(PHONIKUD_MODEL))
    modes = ['nikud', 'phonikud']
    only = set(args.only.split(',')) if args.only else None
    rows, log = [], []
    for key, label, text in LINES:
        if only and key not in only:
            continue
        files = {}
        inputs = {'nikud': with_nikud(text), 'phonikud': by_phonikud(text, phonikud, lexicon)}
        for ref in REFS:
            for m in modes:
                torch.manual_seed(args.seed)
                t0 = time.time()
                wav = model.generate(inputs[m], language_id='he', audio_prompt_path=str(OUT / f'ref-{ref}.wav'),
                                     exaggeration=args.exaggeration, cfg_weight=args.cfg)
                f = f'{key}_{ref}_{m}.wav'
                sf.write(OUT / f, wav.squeeze(0).cpu().numpy(), model.sr)
                files[(ref, m)] = f
                print(f'  {f}  ({time.time() - t0:.1f}s)')
                log.append({'file': f, 'text': inputs[m]})
        rows.append((key, label, text, files, real_files.get(key)))
    page(rows, list(REFS), modes)
    (OUT / 'inputs.json').write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding='utf-8')
    print('\nDone. Opening', OUT / 'listen.html')
    if sys.platform == 'win32':
        import os
        os.startfile(OUT / 'listen.html')


if __name__ == '__main__':
    main()
