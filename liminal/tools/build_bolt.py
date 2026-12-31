"""Голос Болта на двух языках из lines.BOLT и BOLT_X. build_bolt.py <модель vosk-tts> <en.onnx> <web> [папка для wav]
ru: vosk-model-tts-ru-0.9-multi, голос male_1 (Apache 2.0, Alpha Cephei), en: john (public domain, LibriVox). Дальше оба идут через один ржавый динамик."""
import sys, json, re, zlib, pathlib, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from vosk_tts import Model, Synth
from piper import PiperVoice, SynthesisConfig
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import lines
R = 44100; MD, EN, W = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3]); OUT = pathlib.Path(sys.argv[4]) if len(sys.argv) > 4 else None
ru = Synth(Model(model_path=MD)); en = PiperVoice.load(EN)
# ударения, которые словарь ставит не туда: плюс перед гласной
FIX = {'стены': 'стен+ы', 'шаги': 'шаг+и', 'патроны': 'патр+оны', 'дома': 'д+ома', 'руки': 'р+уки', 'этажу': 'этаж+у', 'двери': 'дв+ери', 'пошли': 'пошл+и'}
fix = lambda s: re.sub('[А-Яа-яЁё]+', lambda m: FIX.get(m[0].lower(), m[0]), s.replace('«', '').replace('»', ''))
TEMPO = {'hunt': 1.16, 'mob': .96, 'idle': .9, 'odd': .84, 'him': .86, 'rage': .92, 'chim': .86, 'hurt': .95, 'fake': .9}
def ff(x, rate, *af): p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', ','.join(af), '-ar', str(R), '-ac', '1', '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True); return np.frombuffer(p.stdout, '<f4').copy()
norm = lambda a: a / (np.abs(a).max() + 1e-6); fit = lambda a, n: a[:n] if len(a) >= n else np.pad(a, (0, n - len(a)))
def raw(li, k, s, r):                    # по предложениям: между ними он думает, поэтому паузы разные
    out = []; q = re.findall(r'[^.!?]+[.!?]+', s) or [s]; t = TEMPO.get(k, 1)
    for i, u in enumerate(q):
        u = u.strip(); v = t * r.uniform(.94, 1.06)
        if li == 0: x = ru.synth_audio(fix(u), speaker_id=4, noise_level=.85, speech_rate=v, duration_noise_level=.9).astype('f4') / 32768; sr = 22050
        else: x = np.concatenate([a.audio_float_array for a in en.synthesize(u, syn_config=SynthesisConfig(length_scale=1.02 / v, noise_scale=.8, noise_w_scale=.95))]); sr = en.config.sample_rate
        a = np.abs(x) > .012; x = x[max(0, a.argmax() - 400):len(x) - max(0, a[::-1].argmax() - 1200)]; out += [norm(x) * r.uniform(.86, 1), np.zeros(int(sr * (r.uniform(.1, .2) if k == 'hunt' else r.uniform(.26, .55)))) if i < len(q) - 1 else np.zeros(8)]
    return np.concatenate(out).astype('f4'), sr
def comb(x, ms, fb):                     # жестяной корпус отзывается коротким эхом
    d = int(R * ms / 1000); y = x.copy()
    for i in range(1, 7): y[d * i:] += x[:-d * i] * fb ** i * (-1) ** i
    return y
def speaker(x, sr, li, k, r):
    ev = k in ('rage', 'him'); deep = {'him': .8, 'rage': .85, 'odd': .85}.get(k, .9 if li == 0 else .88)
    y = norm(ff(x, sr, f'aresample={R}', f'rubberband=pitch={deep}:formant=shifted:pitchq=quality')); N = len(y); t = np.arange(N) / R
    K = int(R * .012); env = np.convolve(np.abs(y), np.ones(K) / K, 'same'); env /= env.max() + 1e-6
    low = norm(fit(ff(y, R, 'rubberband=pitch=0.5:formant=preserved'), N)); rasp = np.sign(np.sin(2 * np.pi * np.cumsum(46 + 9 * np.sin(2 * np.pi * 1.7 * t + r.uniform(0, 6))) / R)) * .5 + .5
    y = y + low * (.27 if ev else .2) + np.tanh(low * 4) * rasp * env * (.22 if ev else .15) + r.normal(0, 1, N) * env ** 1.4 * (.075 if ev else .05)   # хрип и песок под голосом
    w = 1 + .0045 * np.sin(2 * np.pi * 5.1 * t + r.uniform(0, 6)) + .006 * np.sin(2 * np.pi * .9 * t + r.uniform(0, 6)); p = np.cumsum(w); y = np.interp(p, np.arange(N), y)      # мотор тянет неровно
    y = norm(y); y = np.tanh((y + .12) * (2.6 if ev else 2.1)) - np.tanh(.12 * (2.6 if ev else 2.1)); y = comb(y, 3.7, .36)
    y = ff(y, R, 'highpass=f=170', 'highpass=f=130', 'equalizer=f=310:t=q:w=1.2:g=3', 'equalizer=f=980:t=q:w=2.2:g=4', 'equalizer=f=1500:t=q:w=2:g=-3', 'equalizer=f=2650:t=q:w=2.4:g=6', 'lowpass=f=5200', 'lowpass=f=6400', 'acompressor=threshold=0.14:ratio=4:attack=4:release=90:makeup=2'); y = norm(fit(y, N))
    for _ in range(r.poisson(N / R * (.55 if not ev else .8))):                        # плохой контакт: на миг просел
        i = r.integers(0, max(1, N - 3000)); n = int(r.integers(500, 1500)); y[i:i + n] *= .28; y[i:i + 60] += r.normal(0, .25, len(y[i:i + 60]))
    a, b = int(R * .11), int(R * .2); o = np.concatenate([np.zeros(a), y, np.zeros(b)]); M = len(o); q = np.arange(M) / R; bed = ff(r.normal(0, 1, M), R, 'highpass=f=500', 'lowpass=f=4200')[:M]; o = o + fit(bed, M) * .011 + .006 * np.sin(2 * np.pi * 100 * q) + .004 * np.sin(2 * np.pi * 300 * q)
    for c, g in ((int(R * .03), .4), (M - int(R * .1), .28)): n = int(R * .02); z = np.arange(n) / R; o[c:c + n] += g * np.exp(-z * 420) * np.sin(2 * np.pi * r.uniform(1500, 2100) * z) + g * .5 * np.exp(-z * 900) * r.normal(0, 1, n)   # реле включило динамик и выключило
    return norm(o * np.minimum(1, np.minimum(np.arange(M), np.arange(M)[::-1]) / 200)) * .9
mp3 = lambda y: subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-ar', '32000', '-b:a', '56k', '-f', 'mp3', '-'], input=np.clip(y, -.98, .98).astype('<f4').tobytes(), capture_output=True, check=True).stdout
def one(j): li, k, i, s = j; r = np.random.default_rng(zlib.crc32((k + str(i) + str(li)).encode())); x, sr = raws[j]; return mp3(speaker(x, sr, li, k, r))
ALL = [(k, i, v) for d in (lines.BOLT, lines.BOLT_X) for k, vs in d.items() for i, v in enumerate(vs)]; idx = []
for li, name in enumerate(('voice_b', 'voice_b_en')):
    jobs = [(li, k, i, v[li]) for k, i, v in ALL]; raws = {}
    for j in jobs: raws[j] = raw(li, j[1], j[3], np.random.default_rng(zlib.crc32((j[3]).encode())))
    with ThreadPoolExecutor(4) as ex: done = list(ex.map(one, jobs))
    out, ix = b'', {}
    for (k, i, v), b in zip(ALL, done):
        ix[v[0]] = [len(out), len(b)]; out += b
        if OUT: OUT.mkdir(parents=True, exist_ok=True); (OUT / f'{li}_{k}{i}.mp3').write_bytes(b)
    (W / f'assets/snd/{name}.mp3').write_bytes(out); idx.append(ix); print(name, len(ix), len(out), flush=True)
p = W / 'js/pack.js'; j = p.read_text('utf8'); D = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False); j = re.sub(r'\nexport const BOLT_(RU|EN) = .*?;(?=\n|$)', '', j); p.write_text(j.rstrip('\n') + f'\nexport const BOLT_RU = {D(idx[0])};\nexport const BOLT_EN = {D(idx[1])};\n', 'utf8')
