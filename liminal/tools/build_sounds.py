"""Записи freesound.org под CC0 -> короткие mp3. usage: build_sounds.py <dir с результатами поиска *.json> <кэш> <out>"""
import sys, json, glob, os, subprocess, urllib.request
import numpy as np
from concurrent.futures import ThreadPoolExecutor
S, C, O = sys.argv[1:4]; ALL = {r[0]: r for f in glob.glob(S + '/*.json') for r in json.load(open(f)) if r[3]}
# имя: (id, начало, длина, вид). steps = нарезка на шесть шагов по 0.6 с
L = {'step_tile': (677069, 0, 17, 'steps'), 'step_hard': (861817, 0, 3, 'steps'), 'step_carpet': (638509, 0, 17, 'steps'), 'step_water': (861369, 0, 8.8, 'steps'), 'step_grass': (653114, 0, 20, 'steps'),
 'slam1': (570004, 0, 6, ''), 'slam2': (372877, 0, 1.6, ''), 'creak1': (607912, 0, 6, ''), 'creak2': (216877, 0, 2.9, ''), 'hum': (776265, 3, 16, 'loop'), 'vent': (187277, 20, 40, 'loop'), 'scream1': (406088, 0, 2.6, ''), 'scream2': (609973, 0, 2.2, ''), 'scream3': (850699, 0, 5, ''), 'roar1': (563689, 0, 5, ''), 'roar2': (698876, 0, 4, ''), 'roar3': (696331, 0, 1.6, ''),
 'breath': (554906, 0, 7, 'loop'), 'whisper1': (143902, 0, 11, ''), 'whisper2': (832266, 0, 14, ''), 'drip': (177031, 0, 40, 'loop'), 'knock1': (586974, 0, 3, ''), 'knock2': (553297, 0, 1.6, ''), 'gun': (402789, 0, 2.6, ''), 'cry': (449439, 0, 16, ''), 'glass': (558969, 0, 2.9, ''), 'elev': (140896, 0, 26, ''), 'alarm': (668980, 0, 5.1, 'loop'), 'sting1': (578382, 0, 3.6, ''), 'sting2': (578370, 0, 8, ''), 'sting3': (440481, 0, 9, ''),
 'drone1': (452999, 0, 20, 'loop'), 'drone2': (560618, 10, 60, 'loop'), 'scratch': (655451, 0, 6.4, ''), 'insects': (250540, 0, 14, 'loop'), 'click': (457207, 0, .7, ''), 'splash': (637948, 0, 4.7, ''), 'gasp1': (736458, 0, .58, ''), 'gasp2': (736663, 0, 2.8, ''), 'laugh': (779213, 0, 9, '')}
R = 44100
def get(i):
    f = f'{C}/{i}.mp3'
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(ALL[str(i)][3].replace('-lq.', '-hq.'), headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60).read())
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').copy()
def run(kv):
    n, (i, a, d, k) = kv; x = get(i)[int(a * R):int((a + d) * R)]
    if k == 'steps':
        e = np.convolve(x * x, np.ones(441) / 441, 'same'); on = []; th = np.percentile(e, 99) * .25; p = 0
        while p < len(x) - int(.45 * R):
            if e[p] > th: on.append((e[p:p + 8000].max(), max(0, p - 900))); p += int(.3 * R)
            else: p += 200
        on = sorted(sorted(on, reverse=True)[len(on) // 8:len(on) // 8 + 6], key=lambda t: t[1]); on = (on * 6)[:6]; o = np.zeros(int(3.6 * R), 'f4')
        for j, (_, q) in enumerate(on): s = x[q:q + int(.5 * R)].copy(); s *= np.minimum(1, np.minimum(np.arange(len(s)) / 200, (len(s) - np.arange(len(s))) / 5000)); s /= np.abs(s).max() + 1e-6; o[int(j * .6 * R):int(j * .6 * R) + len(s)] = s * .8
        x = o
    elif k == 'loop': m = int(min(1.5, len(x) / R / 5) * R); w = np.linspace(0, 1, m); h = x[:m] * np.sqrt(w) + x[-m:] * np.sqrt(1 - w); x = np.concatenate([h, x[m:-m]]); x = x / (np.sqrt((x * x).mean()) + 1e-6) * .1
    else:
        t = np.abs(x).max() * .03; s = np.argmax(np.abs(x) > t); x = x[max(0, s - 300):]; x = x / np.abs(x).max() * .89; f = min(len(x) // 5, 8000); x[-f:] *= np.linspace(1, 0, f)
    x = np.clip(x, -.97, .97); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '96k' if k != 'loop' else '80k', f'{O}/{n}.mp3'], input=x.astype('<f4').tobytes(), check=True); r = ALL[str(i)]; return n, i, r[1], len(x) / R, float(np.sqrt((x * x).mean()))
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as p: r = list(p.map(run, L.items()))
    for q in r: print(q[0], round(q[3], 1), round(q[4], 3), end=' | ')
    json.dump([[q[0], q[1], q[2]] for q in r], open(O + '/sources.json', 'w'), ensure_ascii=False, indent=0)
