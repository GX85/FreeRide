# Готовит набор для Unreal из выгрузки export_levels.js: куски этажей, предметы, текстуры, manifest.json.
# python3 pack_unreal.py <выгрузка> <web> <куда>
import sys, os, io, json, glob, struct, shutil
import numpy as np
from PIL import Image
SRC, WEB, OUT = sys.argv[1:4]
TILE = 128.0                                   # метры: такими кусками режем большие меши
for d in ('meshes', 'tex'): os.makedirs(f'{OUT}/{d}', exist_ok=True)

def read_glb(path):
    b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; h = json.loads(b[20:20 + n]); base = 28 + n
    def acc(i):
        a = h['accessors'][i]; v = h['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        x = np.frombuffer(b, '<u4' if a['componentType'] == 5125 else '<f4', a['count'] * k, base + v['byteOffset']); return x.reshape(-1, k) if k > 1 else x
    p = h['meshes'][0]['primitives'][0]
    g = {k: acc(i) for k, i in p['attributes'].items()}; g['i'] = acc(p['indices']); return g

def write_glb(path, g):                        # g: POSITION NORMAL [TEXCOORD_0] [COLOR_0] i
    bins, views, accs, at, off = [], [], [], {}, 0
    def add(arr, typ, ct, tgt, extra={}):
        nonlocal off
        raw = arr.tobytes(); bins.append(raw); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw), 'target': tgt})
        accs.append({'bufferView': len(views) - 1, 'componentType': ct, 'count': len(arr), 'type': typ, **extra}); off += len(raw); return len(accs) - 1
    for k, t in (('POSITION', 'VEC3'), ('NORMAL', 'VEC3'), ('TEXCOORD_0', 'VEC2'), ('COLOR_0', 'VEC4')):
        if k in g:
            a = np.ascontiguousarray(g[k], '<f4')
            at[k] = add(a, t, 5126, 34962, {'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if k == 'POSITION' else {})
    ix = add(np.ascontiguousarray(g['i'], '<u4'), 'SCALAR', 5125, 34963)
    js = json.dumps({'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': os.path.basename(path)[:-4]}],
        'meshes': [{'primitives': [{'attributes': at, 'indices': ix}]}], 'buffers': [{'byteLength': off}], 'bufferViews': views, 'accessors': accs}).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + off) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', off, 0x004E4942)); f.write(b''.join(bins))

STEP = {'POSITION': 512, 'NORMAL': 127, 'TEXCOORD_0': 1024, 'COLOR_0': 255}   # округление: меньше вес, глаз не заметит
def weld(g, tri=None):                         # склеить одинаковые вершины, выкинуть лишнее
    idx = g['i'] if tri is None else tri.reshape(-1)
    used, idx = np.unique(idx, return_inverse=True)
    keys = [k for k in STEP if k in g]
    q = np.hstack([np.round(g[k][used] * STEP[k]) for k in keys]).astype(np.int32)
    u, inv = np.unique(q, axis=0, return_inverse=True)
    out, c = {}, 0
    for k in keys:
        n = g[k].shape[1]; out[k] = (u[:, c:c + n] / STEP[k]).astype('<f4'); c += n
    tri = inv.reshape(-1)[idx].reshape(-1, 3)
    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    out['i'] = tri.reshape(-1); return out

def start_height(geo, limit):                  # пол под точкой старта (0, 0)
    best = None
    for g in geo:
        t = g['POSITION'][g['i'].reshape(-1, 3)]
        x, z = t[:, :, 0], t[:, :, 2]
        m = (x.min(1) <= 0) & (x.max(1) >= 0) & (z.min(1) <= 0) & (z.max(1) >= 0)
        for a, b, c in t[m]:
            d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
            if abs(d) < 1e-9: continue
            u = ((b[2] - c[2]) * -c[0] + (c[0] - b[0]) * -c[2]) / d; v = ((c[2] - a[2]) * -c[0] + (a[0] - c[0]) * -c[2]) / d
            if u < -1e-6 or v < -1e-6 or u + v > 1 + 1e-6: continue
            y = u * a[1] + v * b[1] + (1 - u - v) * c[1]
            if y <= limit and (best is None or y > best): best = float(y)
    return best or 0.0

def save_img(im, name, normal=False, alpha=False):
    im = im.convert('RGBA' if alpha else 'RGB')
    if normal:                                 # в Unreal зелёный канал нормали смотрит в другую сторону
        ch = list(im.split()); ch[1] = ch[1].point(lambda v: 255 - v); im = Image.merge(im.mode, ch)
    f = name + ('.png' if alpha else '.jpg')
    im.save(f'{OUT}/tex/{f}', **({'optimize': True} if alpha else {'quality': 93})); return f

lib = json.load(open(f'{SRC}/lib.json', encoding='utf-8'))
mats, sheets = {}, {}
for name, m in lib['mats'].items():
    m = dict(m)
    if 'tex' in m:
        t = m.pop('tex')
        if t not in sheets:
            sheets[t] = {s: save_img(Image.open(f'{WEB}/assets/tex/{t}_{s}.webp'), f'T_{t}_{s}', s == 'n') for s in 'dnr'}
        m.update(sheets[t])
    elif 'img' in m:
        i = m.pop('img'); im = Image.open(f'{SRC}/textures/{i}.png')
        if m['kind'] == 'alpha' and im.convert('RGBA').getextrema()[3][1] == 0: m['kind'] = 'skip'
        m['d'] = save_img(im, 'T_' + i, alpha=m['kind'] == 'alpha')
    mats[name] = m

meshes, bounds = {}, {}
# предметы из assets/prop/*.bin
for f in sorted(glob.glob(f'{WEB}/assets/prop/*.bin')):
    name = os.path.basename(f)[:-4]; b = open(f, 'rb').read(); hl = struct.unpack_from('<I', b, 0)[0]; h = json.loads(b[4:4 + hl]); o = 4 + hl
    lod = [p['lod'][0] for p in h['parts']]
    pos = [np.frombuffer(b, '<f4', l['nv'] * 3, o + l['p']).reshape(-1, 3) for l in lod]
    cz = (min(p[:, 2].min() for p in pos) + max(p[:, 2].max() for p in pos)) / 2
    cx = (min(p[:, 0].min() for p in pos) + max(p[:, 0].max() for p in pos)) / 2
    shift = np.array([-cx, 0, -cz], '<f4') if abs(cz) > 1 else 0      # как в assets.js
    parts = []
    for n, (p, l, xyz) in enumerate(zip(h['parts'], lod, pos)):
        g = {'POSITION': xyz + shift,
             'NORMAL': np.maximum(np.frombuffer(b, '<i2', l['nv'] * 4, o + l['n']).reshape(-1, 4)[:, :3] / 32767, -1).astype('<f4'),
             'TEXCOORD_0': np.frombuffer(b, '<f4', l['nv'] * 2, o + l['u']).reshape(-1, 2),
             'i': np.frombuffer(b, '<u2' if l['s'] else '<u4', l['ni'], o + l['i']).astype('<u4')}
        mid = f'P_{name}_{n}'
        m = {'kind': 'prop', 'col': p['col'], 'r': p['r'], 'm': p['m'], 'two': bool(p['two'] or p['cut']), 'cut': bool(p['cut'])}
        for k, key in (('d', 'd'), ('n', 'n'), ('a', 'a')):
            t = p['tex'].get(k)
            if t:
                im = Image.open(io.BytesIO(b[o + t[0]:o + t[0] + t[1]]))
                m[key] = save_img(im, f'T_{name}_{n}_{k}', k == 'n', k == 'd' and p['cut'])
        mats[mid] = m
        write_glb(f'{OUT}/meshes/{mid}.glb', weld(g)); parts.append([mid, mid])
    meshes['prop:' + name] = parts
# повторяющиеся формы
for mid, mat in lib['shapes'].items():
    write_glb(f'{OUT}/meshes/{mid}.glb', weld(read_glb(f'{SRC}/shapes/{mid}.glb'))); meshes['shape:' + mid] = [[mid, mat]]

floors = []
for jf in sorted(glob.glob(f'{SRC}/floors/F*.json')):
    d = json.load(open(jf, encoding='utf-8')); F = f"F{d['n']:02d}"; os.makedirs(f'{OUT}/floors/{F}', exist_ok=True)
    chunks, ground = [], []
    for mat in d['bake']:
        g = read_glb(f'{SRC}/floors/{F}/{mat}.glb')
        if mat != 'M_water': ground.append(g)
        tri = g['i'].reshape(-1, 3); c = g['POSITION'][tri].mean(1)
        key = np.floor(c[:, [0, 2]] / TILE).astype(int)
        for n, k in enumerate(np.unique(key, axis=0)):
            q = weld(g, tri[(key == k).all(1)])
            if not len(q['i']): continue
            mid = f'{F}_{mat}_{n}'; write_glb(f'{OUT}/floors/{F}/{mid}.glb', q); chunks.append([mid, mat])
    d['chunks'] = chunks; del d['bake']
    d['h'] = round(start_height(ground, 60.0 if d['dream'] else 1.2) * 100)
    d['inst'] = {k: v for k, v in d['inst'].items() if k in meshes}
    floors.append(d); print(F, d['name'], len(chunks), 'кусков, старт на', d['h'], 'см', flush=True)

# калибровка: по этой коробке сборщик проверяет, как Unreal повернул оси
corner = np.array([[x, y, z] for x in (1, 2) for y in (3, 5) for z in (7, 10)], '<f4')
tris = np.array([0,1,3, 0,3,2, 4,6,7, 4,7,5, 0,4,5, 0,5,1, 2,3,7, 2,7,6, 0,2,6, 0,6,4, 1,5,7, 1,7,3], '<u4')
write_glb(f'{OUT}/meshes/Calib.glb', {'POSITION': corner, 'NORMAL': np.tile(np.array([0, 1, 0], '<f4'), (8, 1)), 'i': tris})
json.dump({'mats': mats, 'meshes': meshes, 'floors': floors}, open(f'{OUT}/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
shutil.copy(f'{WEB}/assets/CREDITS.md', f'{OUT}/CREDITS.md')
