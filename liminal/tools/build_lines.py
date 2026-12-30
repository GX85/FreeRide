"""Озвучка ERROR 201 на двух языках из lines.py. build_lines.py <ru.onnx> <en.onnx> <временная папка> <web>
Голоса: ru dmitri (CC0), en norman (public domain, LibriVox)."""
import sys, json, re, zlib, pathlib, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from piper import PiperVoice, SynthesisConfig
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import lines
RU, EN, T, W = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3]), pathlib.Path(sys.argv[4]); R = 44100
def ff(x, rate, *af): p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', ','.join(af), '-ar', str(R), '-ac', '1', '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True); return np.frombuffer(p.stdout, '<f4').copy()
def fit(a, n): return a[:n] if len(a) >= n else np.pad(a, (0, n - len(a)))
def norm(a): return a / (np.abs(a).max() + 1e-6)
def whisper(x, rng):
    A, H = 1024, 256; w = np.hanning(A); o = np.zeros(len(x) + A)
    for i in range(0, len(x) - A, H): o[i:i + A] += np.fft.irfft(np.abs(np.fft.rfft(x[i:i + A] * w)) * np.exp(1j * rng.uniform(0, 6.283, A // 2 + 1))) * w
    return o[:len(x)] * .67
def him(v, n, s, base):                  # спокойный, близкий, чуть ниже человеческого. Под ним шёпот и второй голос, который запаздывает
    sr = v.config.sample_rate; rng = np.random.default_rng(zlib.crc32(n.encode())); kid = n[0] == 'g'; pit = lambda x, k, t: ff(x, sr, f'asetrate={int(sr * k)}', f'aresample={R}', f'atempo={max(.5, min(2, t / k)):.4f}')
    x = np.concatenate([np.concatenate([a.audio_float_array, np.zeros(int(sr * rng.uniform(.3, .6)), 'f4')]) for a in v.synthesize(s, syn_config=SynthesisConfig(length_scale=1.16, noise_scale=.45, noise_w_scale=.7))])
    m = norm(pit(x, 1.12 if kid else base, .92)); N = len(m); d = int(R * .034); low = norm(fit(np.pad(pit(x, base * .7, .92), (d, 0)), N)); br = norm(whisper(fit(np.pad(pit(x, 1, .92), (d // 2, 0)), N), rng))
    y = norm(m * .85 + br * (.55 if kid else .42) + (0 if kid else low * .3)); y = ff(np.tanh(y * 1.35), R, 'highpass=f=62', 'equalizer=f=140:t=q:w=1:g=4', 'equalizer=f=420:t=q:w=1.2:g=-3', 'equalizer=f=3200:t=q:w=1:g=3', 'lowpass=f=9000', 'apad=pad_dur=0.7', 'aecho=0.9:0.4:83|171:0.14|0.08'); return norm(y) * .92
def news(v, n, s):
    sr = v.config.sample_rate; x = np.concatenate([np.concatenate([a.audio_float_array, np.zeros(int(sr * .35), 'f4')]) for a in v.synthesize(s, syn_config=SynthesisConfig(length_scale=1.02, noise_scale=.5, noise_w_scale=.7))]); y = norm(ff(x, sr, 'aresample=44100')); y = ff(y + np.random.default_rng(len(s)).normal(0, .012, len(y)), R, 'highpass=f=420', 'lowpass=f=3100', 'acompressor=threshold=0.1:ratio=6:makeup=3'); return norm(y) * .75
def mp3(y, br): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', br, '-f', 'mp3', '-'], input=np.clip(y, -.98, .98).astype('<f4').tobytes(), capture_output=True, check=True).stdout
ALL = {**{k: v for k, v in lines.HAUNT.items()}, **{'v_' + k: v for k, v in lines.TALK.items()}, **lines.BARK, **lines.ROOM, **lines.CUT, **lines.NEWS}
idx = []
for li, (model, base, name) in enumerate([(RU, .8, 'voice'), (EN, .86, 'voice_en')]):
    v = PiperVoice.load(model); one = lambda kv: (kv[0], mp3(news(v, kv[0], kv[1][li]) if kv[0][:2] == 'nw' else him(v, kv[0], kv[1][li].replace('{n}. ', ''), base), '56k' if kv[0][:2] == 'nw' else '64k'))
    out, ix = b'', {}
    with ThreadPoolExecutor(2) as ex:
        for k, b in ex.map(one, ALL.items()): ix['l_' + k] = [len(out), len(b)]; out += b
    (W / f'assets/snd/{name}.mp3').write_bytes(out); idx.append(ix); print(name, len(ix), len(out))
p = W / 'js/pack.js'; j = p.read_text('utf8'); D = lambda o: json.dumps(o, separators=(',', ':')); j = re.sub(r'\nexport const VOICE_EN = .*?;', '', j); j = re.sub(r'export const VOICE = \{.*?\};', lambda m: f'export const VOICE = {D(idx[0])};\nexport const VOICE_EN = {D(idx[1])};', j, count=1); p.write_text(j, 'utf8')
