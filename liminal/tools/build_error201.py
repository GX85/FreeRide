"""ERROR 201: статую из GLB режем по лицу, сажаем на кости и ужимаем текстуры. build.py src.glb out.glb"""
import sys, struct, json, io, numpy as np
from PIL import Image
S = 3.1; b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5125: '<u4', 5126: '<f4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.frombuffer(B, dt, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k).copy()
at = j['meshes'][0]['primitives'][0]['attributes']; P = acc(at['POSITION']).astype('f8'); N = acc(at['NORMAL']).astype('f8'); UV = acc(at['TEXCOORD_0']); I = acc(j['meshes'][0]['primitives'][0]['indices']).reshape(-1, 3)
# модель смотрит по +X, игра по +Z
P[:, 1] -= P[:, 1].min(); P = np.stack([-P[:, 2], P[:, 1], P[:, 0]], 1) * S; N = np.stack([-N[:, 2], N[:, 1], N[:, 0]], 1)
g = lambda x, y, z: np.array([x, y, z]) * S            # точка в осях игры, из измерений модели
J = {}
for s, e in (('L', 1), ('R', -1)):
    J['sho' + s] = g(e * .085, .628, -.017); J['elb' + s] = g(e * .24, .616, -.022); J['wri' + s] = g(e * .415, .616, -.014); J['knu' + s] = g(e * .45, .612, -.012); J['tip' + s] = g(e * .5, .605, -.02)
    J['hip' + s] = g(e * .042, .445, .005); J['kne' + s] = g(e * .041, .285, .026); J['ank' + s] = g(e * .057, .075, -.033); J['toe' + s] = g(e * .066, .012, .03)
# отрезки костей: 0 таз 1 живот 2 грудь 3 шея 4 голова 5/6 половины лица, 7.. рука L (плечо, предплечье, кисть, пальцы), 11.. рука R, 15.. нога L (бедро, голень, стопа), 18.. нога R
SEG = {0: (g(0, .43, 0), g(0, .475, 0)), 1: (g(0, .49, .004), g(0, .53, .012)), 2: (g(0, .56, .0), g(0, .64, -.012)), 3: (g(0, .665, -.004), g(0, .69, .01)), 4: (g(0, .705, .015), g(0, .75, .015))}
for k, s in ((7, 'L'), (11, 'R')): SEG[k] = (J['sho' + s], J['elb' + s]); SEG[k + 1] = (J['elb' + s], J['wri' + s]); SEG[k + 2] = (J['wri' + s], J['knu' + s]); SEG[k + 3] = (J['knu' + s], J['tip' + s])
for k, s in ((15, 'L'), (18, 'R')): SEG[k] = (J['hip' + s], J['kne' + s]); SEG[k + 1] = (J['kne' + s], J['ank' + s]); SEG[k + 2] = (J['ank' + s], J['toe' + s])
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def chain(t, cuts, width):                               # плавный переход между костями вдоль цепочки
    W = np.zeros((len(t), len(cuts) + 1)); w = np.ones(len(t))
    for i, (c, r) in enumerate(zip(cuts, width)): k = sm(c - r, c + r, t); W[:, i] = w * (1 - k); w = w * k
    W[:, -1] = w; return W
def weights(P):
    x, y, z = (P / S).T; n = len(P); W = np.zeros((n, 21)); ax = np.abs(x)
    T = chain(y, [.482, .545, .662, .698], [.03, .03, .014, .01]); W[:, 0:5] = T                    # туловище по высоте
    for k, e in ((7, 1), (11, -1)):                          # руки по размаху
        s = x * e; a = sm(.062, .098, s) * (y > .5) * (y < .72); C = chain(s, [.24, .415, .447], [.022, .014, .008]); W *= (1 - a)[:, None]; W[:, k:k + 4] += C * a[:, None]
    for k, e in ((15, 1), (18, -1)):                         # ноги по высоте
        s = x * e; a = (1 - sm(.405, .462, y)) * (s >= 0); C = chain(-y, [-.285, -.075], [.026, .018]); W *= (1 - a)[:, None]; W[:, k:k + 3] += C * a[:, None]
    f = W[:, 4].copy(); return W, f
W, head = weights(P)
# лицо режется по середине: треугольник целиком уходит к своей половине, край рваный. Затылок цел
C = P[I].mean(1) / S; front = (C[:, 2] > .004) & (C[:, 1] > .692) & (np.abs(C[:, 0]) < .04) & (head[I].min(1) > .5); jag = .0012 * np.sin(C[:, 1] * 900) + .0009 * np.sin(C[:, 1] * 2300 + 1); side = np.where(front, np.where(C[:, 0] > jag, 1, 2), 0)
nI = I.copy(); nP, nN, nU, nW = [P], [N], [UV], [W]; base = len(P); half = np.zeros(len(P))
used = [np.unique(I[side == s]) for s in (0, 1, 2)]; both = np.intersect1d(used[1], used[2]); m = {v: base + k for k, v in enumerate(both)}
if len(both):
    for t in np.where(side == 2)[0]: nI[t] = [m.get(v, v) for v in nI[t]]
    nP.append(P[both]); nN.append(N[both]); nU.append(UV[both]); nW.append(W[both])
P, N, UV, W = map(np.concatenate, (nP, nN, nU, nW)); sd = np.zeros(len(P))
sd[np.unique(nI[side == 1])] = 1; r = np.unique(nI[side == 2]); sd[r] = np.where(sd[r] == 1, 0, 2); k = sm(-.002, .012, P[:, 2] / S) * W[:, 4] * sm(.688, .738, P[:, 1] / S)      # к затылку и подбородку половины срастаются
for s in (1, 2): q = (sd == s) * k; W[:, 4] -= q; W[:, 4 + s] += q
o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); print('верт', len(P), 'тр', len(nI), 'разрез', len(both), 'рост', P[:, 1].max(), 'лицо L/R', (side == 1).sum(), (side == 2).sum())
def tex(i, size, q, **k): v = j['bufferViews'][j['images'][i]['bufferView']]; im = Image.open(io.BytesIO(B[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB'); print(im.size); im = im.resize((size, size), Image.LANCZOS); f = io.BytesIO(); im.save(f, 'JPEG', quality=q, **k); return f.getvalue()
img = [tex(0, 2048, 88), tex(1, 1024, 85), tex(2, 2048, 92, subsampling=0)]
bw = np.clip(np.round(w * 65535), 0, 65535).astype('<u2'); parts = [(P.astype('<f4').tobytes(), 34962), (N.astype('<f4').tobytes(), 34962), (UV.astype('<f4').tobytes(), 34962), (o.astype('u1').tobytes(), 34962), (bw.tobytes(), 34962), (nI.astype('<u4').tobytes(), 34963)] + [(i, None) for i in img]
bv, blob = [], b''
for d, t in parts: blob += b'\0' * (-len(blob) % 4); bv.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d), **({'target': t} if t else {})}); blob += d
blob += b'\0' * (-len(blob) % 4); nv = len(P)
G = {'asset': {'version': '2.0', 'generator': 'liminal build_error201'}, 'buffers': [{'byteLength': len(blob)}], 'bufferViews': bv, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'error201'}],
 'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': nv, 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()}, {'bufferView': 1, 'componentType': 5126, 'count': nv, 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5126, 'count': nv, 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5121, 'count': nv, 'type': 'VEC4'}, {'bufferView': 4, 'componentType': 5123, 'normalized': True, 'count': nv, 'type': 'VEC4'}, {'bufferView': 5, 'componentType': 5125, 'count': nI.size, 'type': 'SCALAR'}],
 'images': [{'bufferView': 6 + i, 'mimeType': 'image/jpeg'} for i in range(3)], 'textures': [{'source': i, 'sampler': 0} for i in range(3)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
 'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}}, 'normalTexture': {'index': 2}}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2, 'JOINTS_0': 3, 'WEIGHTS_0': 4}, 'indices': 5, 'material': 0}]}]}
h = json.dumps(G, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(h) + len(blob)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
