"""Люди: базовая сетка MakeHuman + морфы + одежда (всё CC0) -> компактные .bin для SkinnedMesh.
usage: build_people.py <makehuman git clone> <asset pack dir> <out>"""
import sys, os, json, subprocess, struct
import numpy as np
from PIL import Image, ImageFilter
GIT, PK, O = sys.argv[1:4]; D = 'makehuman/data/'
def show(p):
    c = f'{GIT}/.cache/{p}'
    if not os.path.exists(c): os.makedirs(os.path.dirname(c), exist_ok=True); open(c, 'wb').write(subprocess.run(['git', '-C', GIT, 'show', 'HEAD:' + p], check=True, capture_output=True).stdout)
    return open(c, encoding='utf8', errors='ignore').read()
def obj(t):
    v, uv, f, g = [], [], [], ''
    for l in t.splitlines():
        a = l.split()
        if not a: continue
        if a[0] == 'v': v.append([float(x) for x in a[1:4]])
        elif a[0] == 'vt': uv.append([float(x) for x in a[1:3]])
        elif a[0] == 'g': g = a[1] if len(a) > 1 else ''
        elif a[0] == 'f': q = [[int(x) - 1 if x else 0 for x in (b.split('/') + [''])[:2]] for b in a[1:]]; f.append((g, q))
    return np.array(v, 'f8'), np.array(uv, 'f8'), f
BV, BU, BF = obj(show(D + '3dobjs/base.obj')); SK = json.loads(show(D + 'rigs/default.mhskel')); WT = json.loads(show(D + 'rigs/default_weights.mhw'))['weights']
def morph(V, p, k):
    for l in show(D + 'targets/' + p + '.target').splitlines():
        a = l.split()
        if len(a) == 4 and a[0][0] != '#': V[int(a[0])] += np.array([float(x) for x in a[1:]]) * k
def group(b):                                # 163 кости -> суставы игры
    s = 'L' if b.endswith('.L') else 'R'; n = b.split('.')[0]
    if n.startswith('finger'): i, k = int(n[6]), int(n[8]); return f"{'f' if k == 1 else 't'}{s}{(i - 2) if i > 1 else 4}"
    for a, c in (('metacarpal', 'hand'), ('wrist', 'hand'), ('lowerarm', 'fore'), ('upperarm', 'arm'), ('shoulder', 'chest'), ('clavicle', 'chest'), ('upperleg', 'leg'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
        if n.startswith(a): return c if c == 'chest' else c + s
    if n in ('root', 'pelvis', 'spine05'): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n in ('spine02', 'spine01', 'breast'): return 'chest'
    if n.startswith('neck'): return 'neck'
    if n == 'jaw' or n.startswith('tongue') or n in ('special04', 'oris04', 'oris03', 'oris07', 'oris06') : return 'jaw' if n in ('jaw', 'special04', 'oris04', 'oris06', 'oris07') or n.startswith('tongue') else 'head'
    return 'head'
HEADS = {'hips': 'spine05', 'spine': 'spine04', 'chest': 'spine02', 'neck': 'neck01', 'head': 'head', 'jaw': 'jaw'}
PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'jaw': 'head'}
for s in 'LR':
    for a, b, p in (('arm', 'upperarm01', 'chest'), ('fore', 'lowerarm01', 'arm' + s), ('hand', 'wrist', 'fore' + s), ('leg', 'upperleg01', 'hips'), ('shin', 'lowerleg01', 'leg' + s), ('foot', 'foot', 'shin' + s)): HEADS[a + s] = f'{b}.{s}'; PAR[a + s] = p
    for i in range(5): m = i + 2 if i < 4 else 1; HEADS[f'f{s}{i}'] = f'finger{m}-1.{s}'; PAR[f'f{s}{i}'] = 'hand' + s; HEADS[f't{s}{i}'] = f'finger{m}-2.{s}'; PAR[f't{s}{i}'] = f'f{s}{i}'
JN = list(HEADS); JI = {n: i for i, n in enumerate(JN)}
W = np.zeros((len(BV), len(JN)))
for b, l in WT.items():
    for i, w in l: W[i, JI[group(b)]] += w
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
def joint(V, n): return V[SK['joints'][n]].mean(0)
def rot(a, b):                               # поворот вектора a в b
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def fit(V, path):                            # посадка одежды по .mhclo
    d = os.path.dirname(path); n = os.path.basename(path)[:-6]; sc = [1, 1, 1]; rows = []; dele = set(); mode = ''; o = n + '.obj'
    for l in open(path, encoding='utf8', errors='ignore'):
        a = l.split()
        if not a or a[0][0] == '#': continue
        if a[0] in ('x_scale', 'y_scale', 'z_scale'): k = 'xyz'.index(a[0][0]); sc[k] = abs(V[int(a[1])][k] - V[int(a[2])][k]) / float(a[3])
        elif a[0] == 'obj_file': o = a[1]
        elif a[0] == 'verts': mode = 'v'
        elif a[0] == 'delete_verts': mode = 'd'
        elif a[0] == 'weights': mode = ''
        elif mode == 'v' and a[0].lstrip('-').isdigit(): rows.append(a)
        elif mode == 'd':
            t = l.replace('-', ' - ').split(); i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': dele.update(range(int(t[i]), int(t[i + 2]) + 1)); i += 3
                else: dele.add(int(t[i])) if t[i].isdigit() else 0; i += 1
    X, U, F = obj(open(f'{d}/{o}', encoding='utf8', errors='ignore').read()); P = np.zeros((len(rows), 3)); Q = np.zeros((len(rows), len(JN)))
    for i, a in enumerate(rows):
        if len(a) == 1: P[i] = V[int(a[0])]; Q[i] = W[int(a[0])]
        else: v = [int(x) for x in a[:3]]; w = np.array([float(x) for x in a[3:6]]); P[i] = w @ V[v] + np.array([float(x) for x in a[6:9]]) * sc; Q[i] = np.maximum(w, 0) @ W[v]
    Q /= np.maximum(Q.sum(1, keepdims=True), 1e-9); return P, Q, U, [f for _, f in F], dele
def normals(P, F):
    N = np.zeros_like(P)
    for f in F:
        i = [a[0] for a in f]; n = np.cross(P[i[1]] - P[i[0]], P[i[2]] - P[i[0]]); 
        if len(i) == 4: n = n + np.cross(P[i[2]] - P[i[0]], P[i[3]] - P[i[0]])
        for k in i: N[k] += n
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def pack(P, Q, U, F, C=None):
    N = normals(P, F); m, v, ix = {}, [], []
    for f in F:
        q = [m.setdefault(tuple(a), len(m)) for a in f]; ix += [q[0], q[1], q[2]] + ([q[0], q[2], q[3]] if len(q) == 4 else [])
    k = np.array(list(m)); vi, ti = k[:, 0], k[:, 1]; w = Q[vi]; j = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, j, 1); ww /= ww.sum(1, keepdims=True); wb = np.round(ww * 255).astype(int); wb[:, 0] += 255 - wb.sum(1)
    c = np.ones((len(vi), 3)) if C is None else C[vi]
    return dict(p=P[vi].astype('<f4'), n=np.round(N[vi] * 32767).astype('<i2'), u=U[ti].astype('<f4'), j=j.astype('u1'), w=wb.astype('u1'), c=np.round(np.clip(c, 0, 1) * 255).astype('u1'), i=np.array(ix, '<u4'))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
X = 'expression/units/caucasian/'
LR = lambda s, k: [(s.replace('@', x), k) for x in 'lr']
FEAR = [(X + 'eyebrows-left-inner-up', .7), (X + 'eyebrows-right-inner-up', .7), (X + 'eye-left-opened-up', .35), (X + 'eye-right-opened-up', .35), (X + 'mouth-depression', .35)]
CH = {
 'measurer': dict(sex='male', body='minmuscle-minweight', h=2.38, thin=.84, limb=1.24, fing=1.55, jaw=.86, cloth=['clothes/male_elegantsuit01', 'clothes/shoes03', 'clothes/fedora01'], skin='old_caucasian_male', eye='ice',
   face=[('head/head-age-incr', .9), ('chin/chin-jaw-drop-incr', 1.), ('chin/chin-height-incr', 1.), ('forehead/forehead-temple-decr', .8)] + LR('cheek/@-cheek-volume-decr', 1.4) + LR('cheek/@-cheek-inner-decr', 1.3) + LR('cheek/@-cheek-bones-incr', 1.) + LR('eyes/@-eye-push1-in', 1.) + LR('eyes/@-eye-scale-incr', .7) + [(X + 'mouth-open', 1.), (X + 'mouth-compression', .5)]),
 'giant': dict(sex='male', body='minmuscle-minweight', h=2.4, thin=.86, limb=1.2, fing=1.6, jaw=1.18, cloth=['clothes/male_elegantsuit01', 'clothes/shoes03'], skin='old_caucasian_female', eye='ice', wide=1,
   face=[('head/head-age-incr', 1.2), ('chin/chin-jaw-drop-incr', 1.6), ('chin/chin-height-incr', 1.4)] + LR('cheek/@-cheek-volume-decr', 1.9) + LR('cheek/@-cheek-inner-decr', 1.7) + LR('eyes/@-eye-scale-incr', 1.8) + LR('eyes/@-eye-height2-incr', 1.8) + LR('eyes/@-eye-push1-in', 1.2) + [(X + 'mouth-open', 1.7), (X + 'mouth-compression', .8)]),
 'nurse': dict(sex='female', body='minmuscle-minweight', h=1.74, thin=.95, limb=1.16, fing=1.5, jaw=.5, cloth=['clothes/female_elegantsuit01', 'clothes/shoes04', 'hair/bob02'], skin='old_caucasian_female', eye='blind',
   face=[('head/head-age-incr', 1.)] + LR('cheek/@-cheek-volume-decr', 1.) + LR('eyes/@-eye-bag-incr', 1.) + LR('cheek/@-cheek-inner-decr', 1.2) + LR('eyes/@-eye-push1-in', 1.1) + [('chin/chin-jaw-drop-incr', 1.), (X + 'mouth-open', .7)]),
 'drowned': dict(sex='male', body='minmuscle-maxweight', h=1.84, thin=1.04, limb=1.03, fing=1.3, jaw=.7, cloth=['clothes/male_casualsuit04', 'hair/long01'], skin='middleage_caucasian_male', eye='blind',
   face=[('head/head-fat-incr', .8)] + LR('eyes/@-eye-bag-incr', 1.5) + LR('cheek/@-cheek-volume-incr', .7) + [(X + 'mouth-open', .8)]),
 'neighbour': dict(sex='male', body='averagemuscle-averageweight', h=1.8, thin=1., limb=1., fing=1., jaw=0, cloth=['clothes/male_casualsuit06', 'clothes/shoes06'], skin='middleage_caucasian_male', eye='brown', face=[], nohead=1),
 'mannequin': dict(sex='female', body='averagemuscle-averageweight', h=1.78, thin=.97, limb=1.03, fing=1.05, jaw=0, cloth=['clothes/female_elegantsuit01', 'clothes/shoes04'], skin='', eye='', face=[], plastic=1),
 # живые странники: обычные люди, только невыспавшиеся и напуганные
 'rita': dict(live=1, race='caucasian', sex='female', body='averagemuscle-averageweight', h=1.68, thin=1., limb=1., fing=1., jaw=.03, cloth=['clothes/female_casualsuit01', 'clothes/shoes02', 'hair/ponytail01', 'eyebrows/eyebrow001', 'eyelashes/eyelashes01'], skin='young_caucasian_female', eye='brown', face=FEAR + [('head/head-oval', .6), ('nose/nose-scale-horiz-decr', .4)]),
 'pavel': dict(live=1, race='caucasian', sex='male', body='averagemuscle-averageweight', h=1.8, thin=1.03, limb=1., fing=1., jaw=.03, cloth=['clothes/male_worksuit01', 'clothes/shoes06', 'hair/short02', 'eyebrows/eyebrow006', 'eyelashes/eyelashes01'], skin='middleage_caucasian_male', eye='brown', face=FEAR + [('head/head-age-incr', .55), ('head/head-square', .5), ('nose/nose-hump-incr', .6), ('nose/nose-scale-vert-incr', .4)]),
 'kira': dict(live=1, race='african', sex='female', body='averagemuscle-averageweight', h=1.71, thin=.98, limb=1., fing=1., jaw=.03, cloth=['clothes/female_casualsuit02', 'clothes/shoes05', 'hair/braid01', 'eyebrows/eyebrow004', 'eyelashes/eyelashes01'], skin='young_african_female', eye='brown', face=FEAR + [('head/head-triangular', .4)]),
 'oleg': dict(live=1, race='asian', sex='male', body='averagemuscle-averageweight', h=1.76, thin=.98, limb=1., fing=1., jaw=.03, cloth=['clothes/male_casualsuit03', 'clothes/shoes01', 'hair/short04', 'eyebrows/eyebrow010', 'eyelashes/eyelashes01'], skin='young_asian_male', eye='brown', face=FEAR + [('head/head-rectangular', .4), ('chin/chin-width-incr', .3)]),
 'arms': dict(sex='male', body='averagemuscle-averageweight', h=1.8, thin=1., limb=1., fing=1.04, jaw=0, cloth=['clothes/male_elegantsuit01'], skin='', eye='', face=[], nohead=1, arms=1),
}
def drop_tongue(P, F):                       # язык наружу смешит, а не пугает: оставляем только зубы и дёсны
    par = {}
    def find(a):
        while par.setdefault(a, a) != a: a = par[a]
        return a
    for f in F:
        r = find(f[0][0])
        for a in f[1:]: par[find(a[0])] = r
    comp = {}
    for i, f in enumerate(F): comp.setdefault(find(f[0][0]), []).append(i)
    print('  mouth parts', sorted((len(v), [round(float(q), 2) for q in np.ptp(P[[a[0] for i in v for a in F[i]]], axis=0)]) for v in comp.values())[-6:])
    bad = set()
    for v in comp.values():
        q = P[[a[0] for i in v for a in F[i]]]; e = np.ptp(q, axis=0); c = q.mean(0)
        if len(v) > 60 and np.abs(q[:, 0]).min() < .02 and np.median(np.abs(q[:, 0])) < e[0] * .3 and e[2] > e[0] * .9: bad |= set(v)
    return [f for i, f in enumerate(F) if i not in bad]
def mouth_bag(V, F, m):                      # полость рта: отдельный остров развёртки рядом со ртом
    par = {}
    def find(a):
        while par.setdefault(a, a) != a: a = par[a]
        return a
    for f in F:
        q = find(f[0][1])
        for a in f[1:]: par[find(a[1])] = q
    comp = {}
    for f in F: comp.setdefault(find(f[0][1]), set()).update(a[0] for a in f)
    out = set()
    for v in comp.values():
        c = V[list(v)]
        if len(v) < 1500 and np.linalg.norm(c.mean(0) - m) < 1.1 and np.abs(c[:, 0]).max() < .7 and c[:, 2].mean() > .8: print('  bag', len(v), c.mean(0).round(2), np.ptp(c, axis=0).round(2)); out |= v
    return out
def build(name):
    c = CH[name]; V = BV.copy(); age = 'young' if c['body'].startswith('average') else 'old'
    for t in (f"macrodetails/{c.get('race', 'caucasian')}-{c['sex']}-{age}", f"macrodetails/universal-{c['sex']}-{age}-{c['body']}"): morph(V, t, 1)
    for t, k in c['face']: morph(V, t, k)
    parts = []; gone = set()
    ext = [f'{PK}/{p}/{p.split("/")[-1]}.mhclo' for p in c['cloth']]; inner = [] if c.get('plastic') or c.get('nohead') else [f'{PK}/eyes/high-poly/high-poly.mhclo', f'{PK}/teeth/teeth_base/teeth_base.mhclo']
    for p in inner + ext:
        P, Q, U, F, de = fit(V, p); gone |= de
        if 'teeth_base' in p: F = drop_tongue(P, F)
        if 'fedora' in p: m = P.mean(0); P = (P - m) * [1.13, 1.02, 1.13] + m - [0, .42, -.12]
        parts.append([os.path.basename(p)[:-6], P, Q, U, F])
    if 'measurer' in name or name in ('nurse', 'drowned'): gone = {i for i in gone if not W[i, JI['head']] > .5}
    body = [f for g, f in BF if g == 'body' and not all(a[0] in gone for a in f)]
    if c.get('nohead'): body = [f for f in body if not any(W[a[0], JI['head']] + W[a[0], JI['jaw']] > .55 for a in f)]
    parts.insert(0, ['body', V.copy(), W, BU, body])
    if name == 'measurer': by = parts[-1][1][:, 1].min() + .38; body[:] = [f for f in body if min(V[a[0], 1] for a in f) < by]
    if c.get('arms'):
        AI = [JI[n] for n in JN if n[:-1] in ('fore', 'hand') or n[0] in 'ft' and n[-1].isdigit()]
        for q in parts: q[4] = [f for f in q[4] if all(q[2][a[0], AI].sum() > (.93 if q[0] == 'body' else .3) for a in f)]
    J = np.array([joint(V, SK['bones'][HEADS[n]]['head']) for n in JN]); tail = lambda b: joint(V, SK['bones'][b]['tail'])
    # поза привязки: руки вдоль тела, челюсть отвисла, пальцы и конечности вытянуты
    T = {n: (np.eye(3), np.zeros(3)) for n in JN}; A = {}; NJ = {}
    for s in 'LR':
        sx = 1 if s == 'L' else -1; a, f, h = (J[JI[q + s]] for q in ('arm', 'fore', 'hand')); down = np.array([sx * .10, -1, 0.02]); R1 = rot(f - a, down); R2 = rot(h - f, np.array([sx * .04, -1, .10])); mt = J[JI[f'f{s}1']]; R3 = rot(mt - h, np.array([0, -1, .06])); A['arm' + s], A['fore' + s], A['hand' + s] = R1, R2, R3
        for i in range(5): A[f'f{s}{i}'] = A[f't{s}{i}'] = R3
        for q in ('leg', 'shin', 'foot'): A[q + s] = np.eye(3)
    ang = c['jaw']; A['jaw'] = np.array([[1, 0, 0], [0, np.cos(ang), -np.sin(ang)], [0, np.sin(ang), np.cos(ang)]])
    def stretch(n): return c['limb'] if n[:-1] in ('arm', 'fore') else (c['limb'] - 1) * .75 + 1 if n[:-1] in ('leg', 'shin') else c['fing'] if n[0] in 'ft' and n[-1].isdigit() else 1
    AX = {}
    for n in JN:
        kids = [m for m in JN if PAR[m] == n and m[-1] != '4']; ch = J[JI[kids[len(kids) // 2]]] if kids else None
        if n[0] == 't' and n[-1].isdigit(): ch = J[JI[n]] * 2 - J[JI['f' + n[1:]]]
        AX[n] = (ch - J[JI[n]]) / np.linalg.norm(ch - J[JI[n]]) if ch is not None and stretch(n) != 1 else None
    M = {}
    for n in JN:
        p = PAR[n]; S = np.eye(3); k = stretch(n)
        if AX[n] is not None: S = np.eye(3) + (k - 1) * np.outer(AX[n], AX[n])
        M[n] = A.get(n, np.eye(3)) @ S; NJ[n] = J[JI[n]] if p is None else NJ[p] + M[p] @ (J[JI[n]] - J[JI[p]])
    def lbs(P, Q):
        R = np.zeros_like(P)
        for n in JN: q = Q[:, JI[n]]; m = q > 1e-6; R[m] += q[m, None] * ((P[m] - J[JI[n]]) @ M[n].T + NJ[n])
        return R
    out = {}; X = []; hd = J[JI['head']]
    for k, P, Q, U, F in parts: X.append([k, P, lbs(P, Q), Q, U, F])
    allv = np.concatenate([x[2][sorted({a[0] for f in x[5] for a in f})] for x in X if not x[0].startswith('fedora')]); lo, hi = allv[:, 1].min(), allv[:, 1].max(); cz = NJ['hips'][2]; k = c['h'] / (hi - lo) if not c.get('nohead') else 1.52 / (NJ['neck'][1] - lo)
    G = lambda p: (p - [0, lo, cz]) * [k * c['thin'], k, k * c['thin']]
    eyeL, eyeR = (J[JI['head']], J[JI['head']]);
    if inner: e = X[1][1]; eyeL, eyeR = e[e[:, 0] > 0].mean(0), e[e[:, 0] < 0].mean(0)
    mouth = joint(V, SK['bones']['jaw']['tail']) * .0 + V[[a[0] for g, f in BF if g == 'helper-tongue' for a in f]].mean(0) if any(g == 'helper-tongue' for g, _ in BF) else hd
    for name2, P, B, Q, U, F in X:
        C = np.ones((len(P), 3))
        if name2 == 'body' and inner:
            de = np.minimum(np.linalg.norm((P - eyeL) * [1, 1.15, .8], axis=1), np.linalg.norm((P - eyeR) * [1, 1.15, .8], axis=1)); sk = {'measurer': 1., 'giant': 1.15, 'nurse': .8, 'drowned': .5}.get(name, .3); a = ss(.62, .17, de) * 1.05 * sk; C = 1 - np.minimum(a, .97)[:, None] * np.array([.86, .95, .97])
            dm = np.linalg.norm((P - mouth - [0, -.05, .55]) * [.9, 1, .8], axis=1); b = ss(.95, .1, dm) * {'nurse': .3, 'drowned': .22}.get(name, 0 if c.get('live') else .5); C *= 1 - b[:, None] * np.array([.62, .82, .84]); inm = ss(.5, .25, np.linalg.norm((P - mouth) * [1, 1.6, .9], axis=1)); C *= 1 - .93 * inm[:, None]; C[sorted(mouth_bag(P, F, mouth))] = [.012, .006, .006]
        out[name2] = pack(G(B), Q, U, F, C)
    js = [dict(n=n, p=PAR[n], at=[round(float(x), 5) for x in (G(NJ[n]) - (G(NJ[PAR[n]]) if PAR[n] else 0))]) for n in JN]
    head = dict(h=c['h'], joints=js, parts=[]); buf = b''
    for n, m in out.items():
        e = dict(name=n, nv=len(m['p']), ni=len(m['i']))
        for q in 'pnujwci': buf += b'\0' * (-len(buf) % 4); e[q] = len(buf); buf += m[q].tobytes()
        head['parts'].append(e)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(f'{O}/{name}.bin', 'wb').write(struct.pack('<I', len(h)) + h + buf); return f'{name} {[(p["name"], p["nv"]) for p in head["parts"]]} {os.path.getsize(O + '/' + name + '.bin') // 1024}K'
def im(p): return Image.open(p)
def textures():
    Y = {'measurer': ('old_caucasian_male', (.80, .79, .76), .9), 'giant': ('old_caucasian_female', (.72, .72, .70), .94), 'nurse': ('old_caucasian_female', (.80, .81, .80), .9), 'drowned': ('middleage_caucasian_male', (.50, .58, .57), .88), 'neighbour': ('middleage_caucasian_male', (.8, .74, .68), .3)}
    import glob
    for n, (s, t, k) in Y.items():
        a = np.asarray(im(glob.glob(f'{PK}/skins/{s}/*diffuse.png')[0]).convert('RGB').resize((2048, 2048), Image.LANCZOS), 'f4') / 255; l = a @ np.array([.3, .59, .11], 'f4'); bl = np.asarray(Image.fromarray((l * 255).astype('u1')).filter(ImageFilter.GaussianBlur(9)), 'f4') / 255; dt = l - bl
        g = l[..., None] * np.array(t, 'f4') * 1.12; o = a * (1 - k) + g * k; o = o + dt[..., None] * 1.1; r = np.random.default_rng(3); z = np.zeros((2048, 2048), 'f4')
        for f, w in ((24, .5), (60, .3), (150, .2)): z += w * np.asarray(Image.fromarray((r.random((f, f)) * 255).astype('u1')).resize((2048, 2048), Image.BICUBIC), 'f4') / 255
        v = np.clip(1 - np.abs(z - .5) * 26, 0, 1) * (.24 if n == 'drowned' else .2); o = o * (1 - v[..., None] * np.array([.55, .38, .22], 'f4')); o *= (.86 + .28 * z)[..., None]
        Image.fromarray((np.clip(o, 0, 1) * 255).astype('u1')).save(f'{O}/{n}_skin.webp', quality=84); hgt = dt * 1.4 + (l - .5) * .1; gx = (np.roll(hgt, 1, 1) - np.roll(hgt, -1, 1)) * 9; gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 9; N = np.dstack([gx, gy, np.ones_like(gx)]); N /= np.linalg.norm(N, axis=2, keepdims=True)
        if n != 'neighbour': Image.fromarray(((N * .5 + .5) * 255).astype('u1')).resize((1024, 1024), Image.LANCZOS).save(f'{O}/{n}_skin_n.webp', quality=84)
    done = set()
    for c in CH.values():
        for p in c['cloth']:
            b = p.split('/')[-1]
            if b in done: continue
            done.add(b)
            for s in ('diffuse', 'normal'):
                f = f'{PK}/{p}/{b}_{s}.png'
                if os.path.exists(f): i = im(f); i = i.convert('RGBA') if 'hair' in p else i.convert('RGB'); i.thumbnail((1024, 1024), Image.LANCZOS); i.save(f'{O}/{b}_{s[0]}.webp', quality=82)
                elif s == 'diffuse': print('no', f)
    a = np.asarray(im(f'{O}/female_elegantsuit01_d.webp').convert('RGB'), 'f4') / 255; r = np.random.default_rng(4); z = np.asarray(Image.fromarray((r.random((20, 20)) * 255).astype('u1')).resize((a.shape[1], a.shape[0]), Image.BICUBIC), 'f4') / 255   # халат: из той же ткани, выбеленный и в пятнах
    l = np.asarray(Image.fromarray((a.mean(2) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(5)), 'f4') / 255; w = (.60 + .5 * (l - l.mean()))[..., None] * np.array([.93, .91, .82]); st = (np.clip((z - .5) / .5, 0, 1) * .7)[..., None]; Image.fromarray((np.clip(w * (1 - st * [.35, .55, .68]), 0, 1) * 255).astype('u1')).save(f'{O}/nurse_dress_d.webp', quality=82)
    f = f'{O}/male_casualsuit06_d.webp'; a = np.asarray(im(f).convert('RGB'), 'f4').copy(); h, w = a.shape[:2]; t = a[:int(h * .4)]; m = (t.max(2) - t.min(2) > 18) | (t.mean(2) < 190); t[m] = 208; Image.fromarray(a.astype('u1')).save(f, quality=82)
    f = f'{O}/male_casualsuit04_d.webp'; a = np.asarray(im(f).convert('RGB'), 'f4').copy() / 255; W3 = np.array([.3, .59, .11], 'f4'); a[105:235, 508:636] = a[240:370, 508:636]; q = a[:410]; l = q @ W3; m = np.median(l[120:380, 60:320]); l[q[..., 0] > q[..., 2] + .05] = m; z = np.asarray(Image.fromarray((r.random((14, 26)) * 255).astype('u1')).resize((1024, 410), Image.BICUBIC), 'f4') / 255   # майка утопленника без логотипа
    a[:410] = ((np.clip(l / m, .4, 1.3) ** 1.6) * (.62 + .4 * z))[..., None] * np.array([.50, .52, .46], 'f4'); j = a[410:]; a[410:] = ((j @ W3)[..., None] * .75 + j * .25) * np.array([.62, .68, .66], 'f4'); a[985:1015, 860:] = .2; Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).save(f, quality=84)
    for p in glob.glob(f'{PK}/teeth/teeth_base/*.png')[:1]: im(p).convert('RGB').resize((512, 512)).save(f'{O}/teeth.webp', quality=84)
def live_textures():                          # чистая кожа с грязью и рельефом пор, одежда, волосы и брови с прозрачностью
    import glob
    for n, c in CH.items():
        if not c.get('live'): continue
        a = np.asarray(im(glob.glob(f"{PK}/skins/{c['skin']}/*diffuse*.png")[0]).convert('RGB').resize((2048, 2048), Image.LANCZOS), 'f4') / 255; l = a @ np.array([.3, .59, .11], 'f4'); bl = np.asarray(Image.fromarray((l * 255).astype('u1')).filter(ImageFilter.GaussianBlur(7)), 'f4') / 255; dt = l - bl; r = np.random.default_rng(len(n) * 7); z = np.zeros((2048, 2048), 'f4')
        for f, w in ((14, .4), (44, .35), (170, .25)): z += w * np.asarray(Image.fromarray((r.random((f, f)) * 255).astype('u1')).resize((2048, 2048), Image.BICUBIC), 'f4') / 255
        d = np.clip((z - .54) * 5, 0, 1) * .3; o = np.clip(a * .97 + dt[..., None] * .5, 0, 1) * (1 - d[..., None] * np.array([.55, .62, .7], 'f4')); Image.fromarray((np.clip(o, 0, 1) * 255).astype('u1')).save(f'{O}/{n}_skin.webp', quality=82)
        hgt = dt * 1.1; N = np.dstack([(np.roll(hgt, 1, 1) - np.roll(hgt, -1, 1)) * 9, (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 9, np.ones_like(hgt)]); N /= np.linalg.norm(N, axis=2, keepdims=True); Image.fromarray(((N * .5 + .5) * 255).astype('u1')).resize((1024, 1024), Image.LANCZOS).save(f'{O}/{n}_skin_n.webp', quality=82)
        for p in c['cloth']:
            b = p.split('/')[-1]; soft = p.split('/')[0] != 'clothes'
            for s, k in (('diffuse', 'd'), ('normal', 'n')):
                f = [q for q in (f'{PK}/{p}/{b}_{s}.png', f'{PK}/{p}/{b}.png' if k == 'd' else '', *glob.glob(f'{PK}/{p}/*_{s}.png')) if q and os.path.exists(q)]
                if not f or os.path.exists(f'{O}/{b}_{k}.webp'): continue
                i = im(f[0]).convert('RGBA' if soft else 'RGB'); m = 512 if p.startswith('eye') else 1024; i.thumbnail((m, m), Image.LANCZOS)
                if k == 'd' and not soft: q = np.asarray(i, 'f4') / 255; g = np.asarray(Image.fromarray((z * 255).astype('u1')).resize(i.size), 'f4') / 255; i = Image.fromarray((np.clip(q * (1 - np.clip((g - .5) * 4, 0, 1)[..., None] * .38 * np.array([.7, .8, .95], 'f4')), 0, 1) * 255).astype('u1'))
                i.save(f'{O}/{b}_{k}.webp', quality=84)
def shirts():                                # футболки без эмблемы и ярких кантов, каждой свой выцветший цвет; джинсы темнее
    for b, t, pt in (('female_casualsuit01', (.36, .37, .30), .62), ('female_casualsuit02', (.40, .22, .20), .5)):
        f = f'{PK}/clothes/{b}/{b}_diffuse.png'; a = np.asarray(im(f).convert('RGB').resize((1024, 1024), Image.LANCZOS), 'f4') / 255; r = np.random.default_rng(len(b) + int(t[0] * 100)); z = sum(w * np.asarray(Image.fromarray((r.random((q, q)) * 255).astype('u1')).resize((1024, 1024), Image.BICUBIC), 'f4') / 255 for q, w in ((12, .45), (40, .35), (150, .2)))
        yy, xx = np.mgrid[:1024, :1024]; sh = (yy < 436) & ~((xx > 770) & (yy > 408)) | (xx > 742) & (yy > 588) & (yy < 872); l = a @ np.array([.3, .59, .11], 'f4'); m = float(np.median(l[150:300, 100:300])); k = np.clip(l / m, .55, 1.35); bad = (a[..., 0] > a[..., 2] * .75) | ((xx > 728) & (xx < 892) & (yy > 160) & (yy < 312)); k[bad & sh] = .96 + .08 * r.random(int((bad & sh).sum())); k *= .94 + .1 * r.random((1024, 1024))
        o = a * pt; o[sh] = (k[..., None] * np.array(t, 'f4'))[sh]; d = np.clip((z - .5) * 5, 0, 1) * .5; o *= 1 - d[..., None] * np.array([.6, .68, .75], 'f4'); Image.fromarray((np.clip(o, 0, 1) * 255).astype('u1')).save(f'{O}/{b}_d.webp', quality=84)
        f = f'{O}/{b}_n.webp'; n = np.asarray(im(f).convert('RGB')).copy(); q = n.shape[0] / 1024; n[int(158 * q):int(314 * q), int(726 * q):int(894 * q)] = (128, 128, 255); Image.fromarray(n).save(f, quality=84)
for n in sys.argv[4:] or CH:
    if n not in ('tex', 'live'): print(build(n), flush=True)
if 'live' in sys.argv: live_textures(); shirts()
if len(sys.argv) < 5 or 'tex' in sys.argv: textures()
