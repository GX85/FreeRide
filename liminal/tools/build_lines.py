"""Озвучка ERROR 201 на двух языках из lines.py. build_lines.py <ru.onnx> <en.onnx> <временная папка> <web>
Голоса: ru dmitri (CC0), en norman (public domain, LibriVox)."""
import sys, json, re, zlib, pathlib, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from piper import PiperVoice, SynthesisConfig
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import lines; from stress import mark
RU, EN, T, W = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3]), pathlib.Path(sys.argv[4]); R = 44100
def ff(x, rate, *af): p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', ','.join(af), '-ar', str(R), '-ac', '1', '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True); return np.frombuffer(p.stdout, '<f4').copy()
def fit(a, n): return a[:n] if len(a) >= n else np.pad(a, (0, n - len(a)))
def norm(a): return a / (np.abs(a).max() + 1e-6)
def whisper(x, rng):
    A, H = 1024, 256; w = np.hanning(A); o = np.zeros(len(x) + A)
    for i in range(0, len(x) - A, H): o[i:i + A] += np.fft.irfft(np.abs(np.fft.rfft(x[i:i + A] * w)) * np.exp(1j * rng.uniform(0, 6.283, A // 2 + 1))) * w
    return o[:len(x)] * .67
def tail(sec, rng, dark):                 # подвал: глухой длинный отзвук
    n = int(R * sec); t = np.arange(n) / R; h = rng.normal(0, 1, (n,)) * np.exp(-6.9 * t / sec) * np.minimum(1, t / .02); f = np.fft.rfft(h); q = np.fft.rfftfreq(n, 1 / R); return np.fft.irfft(f / (1 + (q / dark) ** 2), n)
def conv(x, h): n = len(x) + len(h); m = 1 << int(np.ceil(np.log2(n))); return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:n]
def drag(x, rng):                        # к концу фразы плёнка тянется: голос сползает вниз
    n = len(x); k = np.linspace(0, 1, n); v = 1 - .13 * np.clip((k - .72) / .28, 0, 1) ** 2 + .006 * np.sin(2 * np.pi * 3.1 * np.arange(n) / R + rng.uniform(0, 6)); p = np.cumsum(v); return np.interp(np.linspace(0, p[-1], int(n * n / p[-1])), np.linspace(0, p[-1], n) * 0 + p, x) if n > 8 else x
def him(v, n, s, base):                  # шепчет в самое ухо, под словами рычит что-то большое. Каждой фразе предшествует вдох и её же эхо задом наперёд
    sr = v.config.sample_rate; rng = np.random.default_rng(zlib.crc32(n.encode())); kid = n[0] == 'g'; mom = n[0] == 'm' and n[1:].isdigit(); hush = n[0] in 'cw' and n[1:].isdigit(); pit = lambda x, k, t: ff(x, sr, f'asetrate={int(sr * k)}', f'aresample={R}', f'atempo={max(.5, min(2, t / k)):.4f}')
    x = np.concatenate([np.concatenate([a.audio_float_array, np.zeros(int(sr * rng.uniform(.45, .85)), 'f4')]) for a in v.synthesize(say(s), syn_config=SynthesisConfig(length_scale=1.02 if kid or mom else 1.2, noise_scale=.6, noise_w_scale=.9))]); T = 1 if kid or mom else .88
    k0 = 1.34 if mom else 1.16 if kid else base * .93; m = norm(pit(x, k0, T)); N = len(m); t = np.arange(N) / R; lay = lambda k, d: norm(fit(np.pad(pit(x, k, T), (int(R * d), 0)), N)); br = norm(whisper(lay(1, .008), rng))
    if kid or mom:                       # чужой голос. Почти настоящий, только второй за ним запаздывает и он мужской
        y = m * .8 + br * .3 + lay(base * .75, .06) * (.16 if mom else .1); w = .55
    else:
        env = np.abs(m); K = int(R * .02); env = np.convolve(env, np.ones(K) / K, 'same'); fry = .5 + .5 * np.sign(np.sin(2 * np.pi * np.cumsum(27 + 6 * np.sin(2 * np.pi * .7 * t)) / R)); low = lay(base * .62, .021); sub = lay(base * .47, .045)
        y = m * (.5 if hush else .72) + br * (.95 if hush else .6) + np.tanh(low * 3) * (.55 + .45 * fry) * (.22 if hush else .42) + sub * .3 + rng.normal(0, 1, N) * env * .05; w = .28
        y = drag(y, rng)
    y = np.tanh(norm(y) * (1.6 if not (kid or mom) else 1.1)); y = ff(y, R, 'highpass=f=48', 'equalizer=f=95:t=q:w=1:g=5', 'equalizer=f=430:t=q:w=1.1:g=-4', 'equalizer=f=2700:t=q:w=1.2:g=4', 'equalizer=f=6500:t=q:w=1:g=3', 'lowpass=f=11000') if not (kid or mom) else ff(y, R, 'highpass=f=240', 'lowpass=f=3600')
    y = norm(y); h = tail(2.4 if not hush else .9, rng, 1500); wet = norm(conv(y, h)); pre = norm(conv(y[:int(R * .5)][::-1], tail(.9, rng, 2200)))[::-1][-int(R * .75):] * np.linspace(0, 1, min(int(R * .75), len(y[:int(R * .5)]) + int(R * .9)))[-int(R * .75):] ** 2
    lead = len(pre) if not (hush or kid or mom or re.fullmatch(r'[shkldnf]\d', n)) else 0; o = np.zeros(lead + len(wet)); o[lead:lead + len(y)] += y; o[lead:] += wet * w
    if lead: o[:lead] += pre * .34
    return norm(o[:lead + len(y) + int(R * (.9 if hush else 1.5))]) * .94
def news(v, n, s):
    sr = v.config.sample_rate; x = np.concatenate([np.concatenate([a.audio_float_array, np.zeros(int(sr * .35), 'f4')]) for a in v.synthesize(say(s), syn_config=SynthesisConfig(length_scale=1.02, noise_scale=.5, noise_w_scale=.7))]); y = norm(ff(x, sr, 'aresample=44100')); y = ff(y + np.random.default_rng(len(s)).normal(0, .012, len(y)), R, 'highpass=f=420', 'lowpass=f=3100', 'acompressor=threshold=0.1:ratio=6:makeup=3'); return norm(y) * .75
def say(s): return mark(s) if re.search('[А-Яа-я]', s) else s
def mp3(y, br): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', br, '-f', 'mp3', '-'], input=np.clip(y, -.98, .98).astype('<f4').tobytes(), capture_output=True, check=True).stdout
ALL = {**{k: v for k, v in lines.HAUNT.items()}, **{'v_' + k: v for k, v in lines.TALK.items()}, **lines.BARK, **lines.ROOM, **lines.PRESS, **lines.CUT, **lines.NEWS}
KEYS = set(sys.argv[5].split(',')) if len(sys.argv) > 5 else None   # только эти ключи, остальное берём из готового файла
OLD = {}
if KEYS:
    j0 = (W / 'js/pack.js').read_text('utf8')
    for c, f in (('VOICE', 'voice'), ('VOICE_EN', 'voice_en')): OLD[f] = (json.loads(re.search(rf'export const {c} = (\{{.*?\}});', j0)[1]), (W / f'assets/snd/{f}.mp3').read_bytes())
idx = []
for li, (model, base, name) in enumerate([(RU, .8, 'voice'), (EN, .86, 'voice_en')]):
    v = PiperVoice.load(model); one = lambda kv: (kv[0], mp3(news(v, kv[0], kv[1][li]) if kv[0][:2] == 'nw' else him(v, kv[0], kv[1][li].replace('{n}. ', ''), base), '56k' if kv[0][:2] == 'nw' else '64k'))
    out, ix = b'', {}
    with ThreadPoolExecutor(2) as ex:
        for k, b in ex.map(lambda kv: one(kv) if not KEYS or kv[0] in KEYS else (kv[0], OLD[name][1][OLD[name][0]['l_' + kv[0]][0]:][:OLD[name][0]['l_' + kv[0]][1]]), ALL.items()): ix['l_' + k] = [len(out), len(b)]; out += b
    (W / f'assets/snd/{name}.mp3').write_bytes(out); idx.append(ix); print(name, len(ix), len(out))
p = W / 'js/pack.js'; j = p.read_text('utf8'); D = lambda o: json.dumps(o, separators=(',', ':')); j = re.sub(r'\nexport const VOICE_EN = .*?;', '', j); j = re.sub(r'export const VOICE = \{.*?\};', lambda m: f'export const VOICE = {D(idx[0])};\nexport const VOICE_EN = {D(idx[1])};', j, count=1); p.write_text(j, 'utf8')
