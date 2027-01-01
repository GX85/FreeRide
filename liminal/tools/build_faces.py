"""Мимика живых странников: разница между спокойным лицом и мимическими морфами MakeHuman (CC0).
build_faces.py <makehuman git clone> <asset pack dir> <web/assets/char>  ->  <имя>_f.bin рядом с <имя>.bin"""
import sys, json, struct, pathlib, re
import numpy as np
src = (pathlib.Path(__file__).parent / 'build_people.py').read_text('utf8'); OUT = sys.argv[3]
src = src[:src.index('\ndef im(p)')]; NS = {'__name__': 'bp'}; exec(compile(src, 'build_people', 'exec'), NS); CH = NS['CH']
U = NS['X']; both = lambda s, k=1: [(U + s.replace('@', q), k) for q in ('left', 'right')]
M = {'blinkL': [(U + 'eye-left-closure', 1)], 'blinkR': [(U + 'eye-right-closure', 1)], 'wide': both('eye-@-opened-up'), 'slit': both('eye-@-slit'),
     'inner': both('eyebrows-@-inner-up'), 'brow': both('eyebrows-@-up'), 'frown': both('eyebrows-@-down'), 'sad': [(U + 'mouth-depression', 1)], 'smile': [(U + 'mouth-corner-puller', 1)],
     'open': [(U + 'mouth-open', 1)], 'oo': [(U + 'mouth-protusion', .8), (U + 'mouth-pursing', .5)], 'ee': [(U + 'mouth-retraction', 1)], 'press': [(U + 'mouth-compression', 1)], 'nose': both('nose-@-elevation')}
KEEP = ('body', 'eyebrow', 'eyelash', 'teeth')
def run(name, extra):                        # та же сборка, что build(), но к лицу добавлен один морф, а сетка не меняется
    c = dict(CH[name]); body = src[src.index('def build(name):'):src.index('    js = [dict(n=n')]
    # J, lo, cz, k берём от исходной фигуры, чтобы тронутой оказалась только мимика
    body = body.replace('def build(name):', 'def _b(name, extra, ref):').replace("    parts = []; gone = set()", "    V0 = V.copy()\n    for t, q in extra: morph(V, t, q)\n    parts = []; gone = set()", 1)
    body = body.replace("J = np.array([joint(V, SK", "VV = V; V = V0; J = np.array([joint(V, SK", 1).replace("    hd = ", "    hd = ", 1)
    body = re.sub(r"    k = c\['h'\]", "    k = c['h']", body); i = body.index("    G = lambda p:"); body = body[:i] + "    if ref: lo, cz, k = ref\n" + body[i:] + "    return out, (lo, cz, k)\n"
    exec(compile(body, 'faces', 'exec'), NS); return NS['_b'](name, extra, run.ref.get(name))
run.ref = {}
for n in [k for k, c in CH.items() if c.get('live')]:
    base, ref = run(n, []); run.ref[n] = ref
    raw = open(f'{OUT}/{n}.bin', 'rb').read(); hl = struct.unpack('<I', raw[:4])[0]; h = json.loads(raw[4:4 + hl])
    for p in h['parts']:
        if not p['name'].startswith(KEEP): continue
        q = np.frombuffer(raw, '<f4', p['nv'] * 3, 4 + hl + p['p']).reshape(-1, 3); e = np.abs(q - base[p['name']]['p']).max(); print(n, p['name'], p['nv'], 'расхождение с игрой', round(float(e), 6)); assert e < 2e-4
    head = dict(names=list(M), parts=[]); buf = b''
    D = {k: run(n, v)[0] for k, v in M.items()}
    for p in h['parts']:
        if not p['name'].startswith(KEEP): continue
        a = np.stack([D[k][p['name']]['p'] - base[p['name']]['p'] for k in M]).astype('f4'); m = np.abs(a).max((0, 2)) > 5e-5; ix = np.nonzero(m)[0]; s = float(np.abs(a).max()) or 1; d = np.round(a[:, ix] / s * 32767).astype('<i2')
        if not len(ix): continue
        e = dict(name=p['name'], n=len(ix), s=s)
        for key, b in (('i', ix.astype('<u2').tobytes()), ('d', d.tobytes())): buf += b'\0' * (-len(buf) % 4); e[key] = len(buf); buf += b
        head['parts'].append(e); print('  ', p['name'], len(ix), 'max, мм', {k: round(float(np.abs(a[i]).max()) * 1000, 1) for i, k in enumerate(M)})
    hb = json.dumps(head, separators=(',', ':')).encode(); hb += b' ' * (-len(hb) % 4); open(f'{OUT}/{n}_f.bin', 'wb').write(struct.pack('<I', len(hb)) + hb + buf); print(n, (len(hb) + len(buf)) // 1024, 'K')
