"""
Read Torah verses in the AI copy of Rabbi Avraham's voice (Hebrew ChatterBox, cloned from his speaking voice), for
verses he has not recorded yet. Reads, it does not chant. The app labels these as AI.

    render.bat                      -> texts/parah-19-1-22.json (his son's Maftir, Bamidbar 19)
    render.bat texts\\other.json

Each verse is cut into short phrases at the trope's pause marks (long lines make the model stop early or loop), every
phrase is checked for a sensible length and made again (another seed) if it looks cut or looped, and the phrases are
joined. Output in out/<name>/: <name>.wav (all verses, 0.6 s apart) and times.json (verse -> start, end seconds).
"""
import json, re, sys, time
from pathlib import Path

import numpy as np
import soundfile as sf

import test_voice as tv

GAP_PHRASE, GAP_VERSE = 0.25, 0.6
PAUSE_MARKS = '\u0591\u0592\u0593\u0594\u0595\u0597'   # etnachta, segol, shalshelet, zakef katan/gadol, revia


def phrases(verse):
    words = verse.replace('׃', '').replace('׀', ' ').split()
    out, cur = [], []
    for w in words:
        cur.append(w)
        if any(m in w for m in PAUSE_MARKS):
            out.append(' '.join(cur)); cur = []
    if cur:
        out.append(' '.join(cur))
    letters = lambda s: len(re.sub(r'[^\u05D0-\u05EA]', '', s))
    merged = []
    for p in out:                                     # very short bits ride with the phrase before them
        if merged and (letters(p) < 12 or letters(merged[-1]) < 12):
            merged[-1] += ' ' + p
        else:
            merged.append(p)
    return merged


def main():
    src = Path(sys.argv[1] if len(sys.argv) > 1 else tv.HERE / 'texts' / 'parah-19-1-22.json')
    job = json.loads(src.read_text(encoding='utf-8'))
    out = tv.HERE / 'out' / job['name']
    out.mkdir(parents=True, exist_ok=True)

    import torch, perth
    if getattr(perth, 'PerthImplicitWatermarker', None) is None:
        class _NoWatermark:
            def apply_watermark(self, wav, sample_rate=None, **kw):
                return wav
        perth.PerthImplicitWatermarker = _NoWatermark
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from phonikud_onnx import Phonikud
    from phonikud import lexicon

    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print('Using', torch.cuda.get_device_name(0) if device == 'cuda' else 'the CPU (slow)')
    ref = out / 'ref-speaking.wav'
    y, sr0 = tv.cut(tv.REFS['speaking'], {})
    sf.write(ref, y, sr0)
    model = ChatterboxMultilingualTTS.from_pretrained(device=device)
    phonikud = Phonikud(str(tv.PHONIKUD_MODEL))
    sr = model.sr

    pieces, times, log = [], {}, []
    t = 0.0
    for key, verse in job['verses']:
        start = t
        for k, ph in enumerate(phrases(verse)):
            text = tv.by_phonikud(ph, phonikud, lexicon)
            n = len(re.sub(r'[^\u05D0-\u05EA]', '', text))
            best = None
            for seed in (7, 11, 23, 42):
                torch.manual_seed(seed)
                wav = model.generate(text, language_id='he', audio_prompt_path=str(ref), exaggeration=0.4, cfg_weight=0.5).squeeze(0).cpu().numpy()
                dur = len(wav) / sr
                good = 0.04 * n <= dur <= 0.14 * n + 1.0      # not cut short, not looped
                best = (wav, dur, seed, good)
                if good:
                    break
            wav, dur, seed, good = best
            log.append({'verse': key, 'phrase': k, 'text': text, 'seconds': round(dur, 2), 'seed': seed, 'ok': good})
            print(f'  {key} phrase {k + 1}: {dur:.1f}s seed {seed}{"" if good else "  <- CHECK"}')
            pieces += [wav, np.zeros(int(GAP_PHRASE * sr), dtype=np.float32)]
            t += dur + GAP_PHRASE
        pieces[-1] = np.zeros(int(GAP_VERSE * sr), dtype=np.float32)
        t += GAP_VERSE - GAP_PHRASE
        times[key] = [round(start, 2), round(t - GAP_VERSE, 2)]
    audio = np.concatenate(pieces)
    sf.write(out / (job['name'] + '.wav'), audio, sr)
    (out / 'times.json').write_text(json.dumps({'book': job['book'], 'file': job['name'], 'times': times, 'log': log}, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'\nDone: {len(times)} verses, {len(audio) / sr / 60:.1f} minutes -> {out}')


if __name__ == '__main__':
    main()
