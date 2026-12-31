"""Голоса странников из lines.FOLK. build_folk.py <папка с моделями> <web>
ru: denis и dmitri (CC0), en: john, norman, kristin, ljspeech (public domain). Женские русские голоса сделаны сдвигом высоты и формант."""
import sys, json, re, zlib, pathlib, numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).parent)); sys.argv[1:1] = []
D, W = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); A = sys.argv; sys.argv = ['x', '', '', '.', str(W)]
import types; src = (pathlib.Path(__file__).parent / 'build_lines.py').read_text('utf8'); src = src[:src.index('idx = []')]; exec(compile(src, 'build_lines', 'exec'))   # общие ff, norm, him, tail, conv, mp3
# кто: (модель, высота, форманты, темп)
WHO = {0: {'p': ('denis', .78, .94, 1.08), 'o': ('dmitri', .86, 1.02, 1.), 'r': ('dmitri', 1.24, 1.15, 1.02), 'k': ('denis', 1.42, 1.19, 1.04)}, 1: {'p': ('john', .94, .97, 1.06), 'o': ('norman', 1.05, 1.04, 1.), 'r': ('kristin', 1., 1., 1.04), 'k': ('ljspeech', 1.03, 1.02, 1.08)}}
FILE = {'denis': 'f/ru_RU-denis-medium.onnx', 'dmitri': 'dmitri.onnx', 'john': 'f/en_US-john-medium.onnx', 'norman': 'norman.onnx', 'kristin': 'f/en_US-kristin-medium.onnx', 'ljspeech': 'f/en_US-ljspeech-medium.onnx'}; M = {}
model = lambda n: M.get(n) or M.setdefault(n, PiperVoice.load(str(D / FILE[n])))
def speak(li, w, n, s):
    m, k, fo, t = WHO[li][w]; v = model(m); sr = v.config.sample_rate; r = np.random.default_rng(zlib.crc32(n.encode())); whisp = w == 'k' and n[0] in 'ei'
    x = np.concatenate([np.concatenate([a.audio_float_array, np.zeros(int(sr * r.uniform(.22, .5)), 'f4')]) for a in v.synthesize(say(s), syn_config=SynthesisConfig(length_scale=t * (.86 if n[:2] == 'pa' else 1.06), noise_scale=.75, noise_w_scale=.95))])
    f = ff(x, sr, f'aresample={R}', f'rubberband=pitch={fo}:formant=shifted' if fo != 1 else 'anull'); return norm(ff(f, R, f'rubberband=pitch={k / fo}:formant=preserved') if abs(k / fo - 1) > .01 else f), r, whisp
def near(li, w, n, s):                   # человек рядом: сбитое дыхание, голос дрожит, комната отвечает
    y, r, _ = speak(li, w, n, s); N = len(y); t = np.arange(N) / R; y = y * (1 + .1 * np.sin(2 * np.pi * 5.3 * t + r.uniform(0, 6))); br = norm(whisper(y, r)); y = norm(y + br * .16); y = ff(y, R, 'highpass=f=75', 'equalizer=f=220:t=q:w=1:g=2', 'equalizer=f=3200:t=q:w=1.1:g=2', 'acompressor=threshold=0.12:ratio=3:makeup=2'); y = norm(y); h = norm(conv(y, tail(.8, r, 2600))); o = np.zeros(N + int(R * .7)); o[:len(y)] += y[:len(o)]; o += h[:len(o)] * .13; return norm(o) * .9
def radio(li, w, n, s):                  # рация: щелчок, узкая полоса, перегруз, волна уплывает
    y, r, wh = speak(li, w, n, s); y = norm(whisper(y, r) * 1.2 + y * .5) if wh else y; p = int(R * .28); y = np.pad(y, (p, int(R * .35))); N = len(y); t = np.arange(N) / R; ns = r.normal(0, 1, N); fade = .5 + .5 * np.sin(2 * np.pi * .43 * t + r.uniform(0, 6)); y = np.tanh(y * 3.2) * (.62 + .38 * (1 - fade ** 3)); y = y + ns * (.05 + .16 * fade ** 3)
    for _ in range(int(N / R * 1.4)): i = r.integers(0, N - 900); y[i:i + 900] += r.normal(0, .5, 900) * np.exp(-np.arange(900) / 160)
    y = ff(y, R, 'highpass=f=380', 'highpass=f=380', 'lowpass=f=3000', 'lowpass=f=3400', 'equalizer=f=1500:t=q:w=1.4:g=5'); y = norm(np.tanh(y[:N] * 1.8)); c = int(R * .05); q = np.arange(c) / R
    for a in (int(p * .5), len(y) - int(R * .3)): y[a:a + c] += np.sign(np.sin(2 * np.pi * 1150 * q)) * np.exp(-q * 60) * .35
    e = np.minimum(1, np.minimum(np.arange(len(y)), np.arange(len(y))[::-1]) / (R * .02)); return norm(y * e) * .85
idx = []; T0 = pathlib.Path(A[3]) if len(A) > 3 else None
for li, name in enumerate(('voice_f', 'voice_f_en')):
    out, ix = b'', {}
    for k, q in lines.FOLK.items():
        w = q[2]; y = him(model('dmitri' if li == 0 else 'norman'), 'w1', q[li], .8 if li == 0 else .86) if w[0] == 'x' else (near if '!' in w else radio)(li, w[0], k, q[li]); b = mp3(y, '56k'); ix['l_' + k] = [len(out), len(b)]; out += b
        if w[0] != 'x' and li == 0 and k in ('d1', 'k1', 'j2', 'o3'):   # проверка высоты голоса, раз на слух не проверить
            z = y[:R * 4]; F = np.abs(np.fft.rfft(z * np.hanning(len(z)), 1 << 19)); hz = np.fft.rfftfreq(1 << 19, 1 / R); hps = sum(np.log(F[np.searchsorted(hz, np.arange(80, 330, .5) * h)] + 1e-6) for h in (1, 2, 3)); print(k, w, 'Hz', 80 + .5 * int(np.argmax(hps)), flush=True)
    (W / f'assets/snd/{name}.mp3').write_bytes(out); idx.append(ix); print(name, len(ix), len(out), flush=True)
p = W / 'js/pack.js'; j = p.read_text('utf8'); D2 = lambda o: json.dumps(o, separators=(',', ':')); j = re.sub(r'\nexport const FOLK_(RU|EN) = .*?;', '', j); p.write_text(j.rstrip('\n') + f'\nexport const FOLK_RU = {D2(idx[0])};\nexport const FOLK_EN = {D2(idx[1])};\n', 'utf8')
