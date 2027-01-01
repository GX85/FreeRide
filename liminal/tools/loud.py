"""Ровная громкость. Меряет каждый звук (самый громкий миг, LUFS), учитывает, с какой силой его играет код,
и пишет в js/loud.js поправку в децибелах, чтобы звуки одного рода звучали одинаково. loud.py <web>"""
import sys, re, glob, math, json, subprocess, statistics as st, pathlib
W = pathlib.Path(sys.argv[1])
CLASS = {  # цель в LUFS вплотную к слушателю: кто
    -27: 'step_tile step_hard step_carpet step_water step_grass step_wood step_metal step_snow step_gravel',
    -25: 'click tick tack pick beep dry servo drawer sit shell creak1 creak2 whoosh pop laugh',
    -21: 'knock1 knock2 metalhit thud scratch glass ceramic splash swim static breath pant cry gasp1 gasp2 whisper1 whisper2',
    -17: 'slam1 slam2 flesh rattle elev', -14: 'gun gun2 roar3 sting1 sting2 sting3', -12: 'roar1 roar2 scream1 scream2 scream3 strike'}
LOOP = dict(vent=(-33, .85), drip=(-32, .8), breath=(-27, .5), insects=(-30, .5), alarm=(-24, .4), siren=(-22, .35), rattle=(-21, .7), wind=(-33, .5), pool=(-33, .42), dive=(-28, .8), pant=(-26, .4), static=(-26, .5))
STEP = dict(step_carpet=.3, step_water=.59, step_tile=.49); HELP = dict(beep=.16, thud=.7, whoosh=.5, laugh=.4, creak1=.84, creak2=.84, slam1=1.6, slam2=1.6, sting1=1.1, sting2=1.1, sting3=1.1, scream1=1.1, scream2=1.1, scream3=1.1, roar1=1.1, roar2=1.1, roar3=.6, whisper1=1.1, whisper2=1.1, gun=1.4, gun2=1.3)
def loud(f, loop):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(f), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s*(-?[\d.]+)', r)[-1]) if loop else max(float(x) for x in re.findall(r' M:\s*(-?[\d.]+)', r))
use = {}
for f in (W / 'js').glob('*.js'):
    for m in re.finditer(r"play\(((?:[^(){}]|\([^()]*\))*?),\s*\{([^{}]*)\}", f.read_text('utf8')):
        g = re.search(r'\bg: ?([^,}]+)', m[2]); n = [float(x) for x in re.findall(r'(?<![a-zA-Z0-9])(\d*\.?\d+)', g[1])] if g else []
        for k in re.findall(r"'([a-z]+\d?(?:_[a-z]+)?)'", m[1]): use.setdefault(k, []).append(n[0] if n and n[0] > 0 else 1)
P, L = {}, {}
for t, names in CLASS.items():
    for k in names.split():
        f = W / f'assets/snd/{k}.mp3'
        if not f.exists(): continue
        g = STEP.get(k, .43) if k[:5] == 'step_' else HELP.get(k) or st.median(use.get(k, [1])); d = t - loud(f, 0) - 20 * math.log10(g); P[k] = round(max(-14, min(10, d)), 1)
for k, (t, g) in LOOP.items(): L[k] = round(max(-16, min(3, t - loud(W / f'assets/snd/{k}.mp3', 1) - 20 * math.log10(g))), 1)
(W / 'js/loud.js').write_text('// Поправки громкости в децибелах, считает tools/loud.py. Разовые звуки и петли отдельно\nexport const DB = ' + json.dumps(P).replace('"', '') + ';\nexport const DB_LOOP = ' + json.dumps(L).replace('"', '') + ';\n', 'utf8'); print(P, L)
