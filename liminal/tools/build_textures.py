"""Материалы: фотосканы Poly Haven и ambientCG (CC0) -> готовые листы WebP. usage: build_textures.py <scan_dir> <out_dir> [name...]"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
S, O = sys.argv[1], sys.argv[2]
def im(n, w, h=None, mode='RGB'): return np.asarray(Image.open(f'{S}/{n}.jpg').convert(mode).resize((w, h or w), Image.LANCZOS), np.float32) / 255
def rep(a, kx, ky, W, H):
    h, w = a.shape[:2]; tw, th = max(1, round(W / kx)), max(1, round(H / ky)); m = Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).resize((tw, th), Image.LANCZOS); b = np.asarray(m, np.float32) / 255
    y = (np.arange(H) * th * ky / H).astype(int) % th; x = (np.arange(W) * tw * kx / W).astype(int) % tw; return b[y][:, x]
def load(n, W, H, kx=1, ky=1):              # d, n, rough, ao
    d = rep(im(n + '_d', 2048), kx, ky, W, H); nn = rep(im(n + '_n', 2048), kx, ky, W, H)
    if os.path.exists(f'{S}/{n}_a.jpg'): a = rep(im(n + '_a', 2048), kx, ky, W, H); r, o = a[..., 1], a[..., 0]
    else: r = rep(im(n + '_r', 2048), kx, ky, W, H)[..., 0]; o = rep(im(n + '_o', 2048), kx, ky, W, H)[..., 0] if os.path.exists(f'{S}/{n}_o.jpg') else np.ones_like(r)
    return [d, nn, r, o]
lum = lambda d: d @ np.array([.299, .587, .114], np.float32)
def tint(d, c, k=1.): l = lum(d)[..., None]; l = l / l.mean(); return np.clip(d * (1 - k) + l * np.array(c, np.float32) * k, 0, 1)
def mix(A, B, m): m3 = m[..., None]; return [A[0] * (1 - m3) + B[0] * m3, A[1] * (1 - m3) + B[1] * m3, A[2] * (1 - m) + B[2] * m, A[3] * (1 - m) + B[3] * m]
def noise(W, H, f, seed, oct=5):
    r = np.random.default_rng(seed); o = np.zeros((H, W), np.float32); a = 1; t = 0
    for i in range(oct):
        g = r.random((max(2, round(f * H / W)) * 2 ** i, f * 2 ** i)).astype('f4'); g = np.pad(g, ((1, 2), (1, 2)), 'wrap'); gh, gw = g.shape; y = np.arange(H) / H * (gh - 3) + 1; x = np.arange(W) / W * (gw - 3) + 1; yi, xi = y.astype(int), x.astype(int); fy, fx = (y - yi)[:, None], (x - xi)[None]; fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        o += a * ((g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx) * (1 - fy) + (g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx) * fy); t += a; a *= .55
    return o / t
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
OLD = {'checker', 'white', 'panel', 'drape', 'marble', 'asphalt', 'grass', 'hedge', 'grate', 'facade', 'prop', 'wood', 'path', 'siding'}; SOFT = {'grass', 'hedge', 'asphalt', 'path', 'prop', 'carpet', 'acoustic', 'black', 'grate'}; KB = [1.]   # листы, выросшие с 1024 до 2048: уклон считается на пиксель
def bump(N, h, k):                          # добавить рельеф из карты высот
    k = k * KB[0]; gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = N * 2 - 1; n[..., 0] += gx; n[..., 1] += gy; n /= np.linalg.norm(n, axis=2, keepdims=True); return n * .5 + .5
def drips(W, H, seed, n):                   # потёки сверху вниз
    r = np.random.default_rng(seed); m = np.zeros((H, W), np.float32); X = np.arange(W); w = noise(W, H, 4, seed + 1, 4)
    for _ in range(n):
        x = r.random() * W; s = r.uniform(.0015, .010) * W; y0 = r.random() * H * .35; L = r.uniform(.25, .9) * H; y = np.arange(H); a = ss(y0 - .1 * H, y0 + .06 * H, y) * (1 - ss(y0 + L * .3, y0 + L, y)); cx = x + np.cumsum(r.normal(0, .35, H)); d = np.abs((X[None] - cx[:, None] + W / 2) % W - W / 2); m = np.maximum(m, np.exp(-(d / s) ** 2) * a[:, None] * r.uniform(.4, 1))
    return m * (.25 + 1.1 * ss(.3, .75, w)) * (.6 + .8 * noise(W, H, 60, seed + 9, 3))
def dirt(M, W, H, seed, k=.6, low=0., c=(.30, .24, .16)):
    d, n, r, o = M; a = ss(.48, .74, noise(W, H, 3, seed)) * k * .7
    if low: y = np.linspace(0, 1, H)[:, None]; a = np.maximum(a, low * ss(.72, 1., y + .22 * (noise(W, H, 6, seed + 3) - .5)))
    a3 = a[..., None]; return [d * (1 - a3) + d * np.array(c, 'f4') * 1.6 * a3, n, np.clip(r + a * .25, 0, 1), o]
def stain(M, m, c, dr=.0): m3 = np.clip(m, 0, 1)[..., None]; return [M[0] * (1 - m3) + M[0] * np.array(c, 'f4') * m3, M[1], np.clip(M[2] + dr * m3[..., 0], .03, 1), M[3]]
R = {}
def sheet(w, h, W, H, q=80): return lambda f: R.setdefault(f.__name__, (f, w, h, W, H, q)) and f
@sheet(2.4, 2.6, 2048, 2048)
def wallpaper(W, H):
    p = load('Wallpaper001C', W, H, 1.6, 1.7); old = load('decrepit_wallpaper', W, H, 1, 1.04); L = lum(old[0]); L /= L.mean(); y, x = np.mgrid[0:H, 0:W].astype('f4'); u, v = x / W * 2.4, y / H * 2.6
    base = tint(p[0], (.63, .53, .285), .92); fx = (u / .3) % 1 - .5; row = np.floor(u / .3); fy = ((v + (row % 2) * .2) / .4) % 1 - .5; rr = np.hypot(fx * .3, fy * .4); an = np.arctan2(fy * .4, fx * .3)
    orn = ss(.007, .002, np.abs(rr - .058 * (1 + .34 * np.cos(4 * an)))) + ss(.006, .002, np.abs(rr - .026 * (1 + .5 * np.cos(6 * an)))) + ss(.012, .008, rr) + ss(.0045, .0015, np.abs(np.abs(fx) * .3 - .142 + .006 * np.sin(v * 47))); orn = np.clip(orn, 0, 1) * (.5 + .5 * L)
    d = base * (1 - .32 * orn[..., None] * np.array([.7, .8, .9], 'f4')) * (L[..., None] ** 1.15); seam = ss(.0022, .0008, np.abs((u + .15) % .6 - .3)); d *= 1 - .5 * seam[..., None]; M = [d, bump(p[1] * .5 + old[1] * .5, seam * -1. + orn * .12, .8), np.clip(p[2] * .5 + old[2] * .5 + .06, 0, 1), old[3]]
    peel = ss(.64, .69, noise(W, H, 3, 5, 6)) * ss(.0, .14, np.abs(np.linspace(0, 1, H) - .3))[:, None]; pl = load('worn_plaster_wall', W, H, 1.3, 1.4); e = peel - np.roll(peel, 6, 0); M = mix(M, pl, peel); M[1] = bump(M[1], 1 - peel, 2.2); M[0] *= (1 - .55 * np.clip(-e, 0, 1))[..., None]
    M = stain(M, drips(W, H, 8, 26) * .75, (.55, .42, .26)); M = stain(M, ss(.24, 0, y / H + .12 * (noise(W, H, 5, 9) - .5)) * .6, (.5, .42, .3))
    wd = load('dark_paneled_wood', W, H, 1.7, 1.857); wd = [np.roll(a, int(H * .035), 0) for a in wd]; wd[0] = np.clip(tint(wd[0], (.17, .085, .045), .55) * 1.35, 0, 1); k = (y / H > .652).astype('f4'); M = mix(M, wd, k)
    rail = ss(.012, .008, np.abs(y / H - .652)); d2 = np.array([.13, .066, .036], 'f4'); M[0] = M[0] * (1 - rail[..., None]) + d2 * rail[..., None] * (.8 + .4 * L[..., None]); M[1] = bump(M[1], rail * np.sin(np.clip((y / H - .64) / .024, 0, 1) * 3.14), 3.); M[2] = M[2] * (1 - rail) + .5 * rail; M[2] = np.clip(M[2] + .16 * k, 0, 1); M[1] = M[1] * (1 - .45 * k[..., None]) + np.array([.5, .5, 1], 'f4') * .45 * k[..., None]; M[0] *= (1 - .5 * ss(.02, 0, np.abs(y / H - .672)) * (y / H > .66))[..., None]; return dirt(M, W, H, 3, .35, .5)
@sheet(3.6, 2.9, 2048, 1648)
def paint(W, H):
    up = load('worn_plaster_wall', W, H, 2, 1.611); up[0] = np.clip(tint(up[0], (.60, .575, .50), .55), 0, 1); w2 = load('painted_plaster_wall', W, H, 1.8, 1.45); w2[0] = tint(w2[0], (.66, .635, .55), .8); up = mix(up, w2, ss(.40, .60, noise(W, H, 2, 31)))
    g = load('peeling_painted_wall', W, H, 2, 1.611); red = np.clip((g[0][..., 0] - g[0][..., 1] - .06) / .12, 0, 1); L = lum(g[0]); L /= L.mean(); green = np.array([.125, .235, .165], 'f4') * (L[..., None] ** 1.5) * 1.05; g[0] = g[0] * (1 - red[..., None]) + green * red[..., None]; g[2] = np.clip(g[2] * (1 - red) + red * (.30 + .3 * (g[2] - .4)), .14, 1)
    y = np.mgrid[0:H, 0:W][0].astype('f4') / H; ed = y + .0035 * (noise(W, H, 30, 7, 3) - .5); M = mix(up, g, ss(.4825, .4835, ed)); ln = ss(.005, .0035, np.abs(ed - .4795)); M[0] = M[0] * (1 - ln[..., None]) + np.array([.10, .06, .045], 'f4') * ln[..., None]
    M = stain(M, drips(W, H, 21, 30) * .7, (.52, .42, .28)); M = stain(M, ss(.1, 0, y + .1 * (noise(W, H, 6, 12) - .5)) * .7, (.4, .36, .28)); return dirt(M, W, H, 13, .45, .75)
def tiled(n, k, W, H, c, seed, tk=.5, dk=.6, rd=.0, nd=18):
    M = load(n, W, H, k, k * H / W); M[0] = tint(M[0], c, tk) if tk else M[0]; g = 1 - ss(.35, .9, M[3]); M[0] *= (1 - .55 * g * ss(.35, .6, noise(W, H, 4, seed)))[..., None]; M[2] = np.clip(M[2] + rd, .05, 1); M = stain(M, drips(W, H, seed + 1, nd) * dk, (.60, .47, .27), .12); return dirt(M, W, H, seed + 2, dk, dk * .8)
@sheet(3., 3., 2048, 2048)
def tile(W, H): return tiled('Tiles036', 2, W, H, (.66, .68, .60), 41, .75)
@sheet(3., 3., 2048, 2048)
def pooltile(W, H): return tiled('Tiles133A', 1.5, W, H, (.50, .66, .62), 51, .8, .35, 0, 6)
@sheet(3.2, 3.2, 2048, 2048)
def checker(W, H): return tiled('Tiles012', 1, W, H, (0, 0, 0), 61, 0, .8, .1, 0)
@sheet(2.4, 2.4, 2048, 2048)
def white(W, H): return tiled('Tiles107', 1, W, H, (.8, .8, .78), 71, .3, .12, 0, 0)
@sheet(4., 4., 2048, 2048)
def concrete(W, H):
    M = mix(load('concrete_wall_006', W, H, 2, 2), load('concrete_wall_008', W, H, 1.5, 1.5), ss(.42, .58, noise(W, H, 2, 81))); M[0] = np.clip(tint(M[0], (.36, .345, .315), .55), 0, 1); M = stain(M, drips(W, H, 82, 34) * .85, (.45, .36, .26)); return dirt(M, W, H, 83, .5, .4)
@sheet(4., 4., 2048, 2048)
def concretef(W, H):
    M = load('concrete_floor_worn_001', W, H, 1.33, 1.33); B = load('worn_tile_floor', W, H, 2, 2); M = mix(M, load('concrete_floor_02', W, H, 2, 2), ss(.4, .6, noise(W, H, 2, 91)) * .8); w = ss(.55, .62, noise(W, H, 2, 92, 6)); M[0] = np.clip(tint(M[0], (.26, .25, .235), .5), 0, 1) * (1 - .45 * w[..., None]); M[2] = M[2] * (1 - w) + .1 * w; M[1] = M[1] * (1 - .8 * w[..., None]) + np.array([.5, .5, 1], 'f4') * .8 * w[..., None]; return dirt(M, W, H, 93, .7)
@sheet(2.4, 2.4, 2048, 2048)
def panel(W, H):
    M = load('rusty_painted_metal', W, H, 1, 1); L = lum(M[0]); L /= L.mean(); M[0] = np.clip(np.array([.50, .52, .48], 'f4') * L[..., None] ** .8, 0, 1) * .75 + M[0] * .2; x = np.mgrid[0:H, 0:W][1] / W; y = np.mgrid[0:H, 0:W][0] / H; s = np.maximum(ss(.004, .0015, np.abs(x % .5 - .25)), ss(.0035, .0015, np.abs(y - .5))); M[0] *= (1 - .75 * s[..., None]); M[1] = bump(M[1], -s, 2); M[2] = np.clip(M[2] * .7, .1, 1); return stain(dirt(M, W, H, 103, .4, .5), drips(W, H, 101, 12) * .6, (.5, .38, .24))
@sheet(3., 3., 2048, 2048, 78)
def plaster(W, H):
    M = mix(load('painted_plaster_wall', W, H, 1.5, 1.5), load('white_plaster_02', W, H, 2, 2), ss(.4, .6, noise(W, H, 2, 111))); M[0] = np.clip(tint(M[0], (.60, .585, .54), .8), 0, 1); n = noise(W, H, 2, 112, 6); ring = ss(.03, .0, np.abs(n - .62)) + ss(.62, .68, n) * .45; return stain(M, ring * .8, (.62, .47, .27))
@sheet(1.2, 1.2, 512, 512)
def black(W, H): M = load('Fabric030', W, H, 2, 2); M[0] = M[0] * .16; M[2] = np.clip(M[2] + .2, 0, 1); return M
@sheet(2.4, 2.6, 2048, 2048)
def drape(W, H):
    M = load('Fabric026', W, H, 6, 6); x = np.mgrid[0:H, 0:W][1] / W; y = np.mgrid[0:H, 0:W][0] / H; f = np.sin(x * 6.2832 * 14 + 1.3 * np.sin(x * 6.2832 * 3) + .5 * np.sin(y * 5)) * .5 + .5; f = f ** .7; M[1] = bump(M[1], f, 14); M[0] = tint(M[0], (.27, .028, .03), .8) * (.18 + .9 * f[..., None]); M[3] = M[3] * (.35 + .65 * f); M[2] = np.clip(M[2] + .1, 0, 1); return dirt(M, W, H, 123, .3, .8)
@sheet(3., 3., 2048, 2048)
def marble(W, H): return tiled('Tiles078', 1.5, W, H, (.60, .53, .45), 131, .5, .45, .0, 5)
@sheet(1.6, 1.6, 2048, 2048, 82)
def carpet(W, H):
    M = load('Carpet013', W, H, 4, 4); y, x = np.mgrid[0:H, 0:W].astype('f4'); u, v = x / W * 2, y / H * 2; L = lum(M[0]); L = (L / L.mean())[..., None]; jit = (noise(W, H, 90, 1, 2) - .5) * .03; a, b = u + jit, v + jit; q = np.abs(((a + b) % 1) - .5) * 2; p = np.abs(((a - b) % 1) - .5) * 2; m = np.maximum(q, p); n = np.minimum(q, p); C = lambda *c: np.array(c, 'f4'); d = np.ones((H, W, 3), 'f4') * C(.20, .035, .03)
    def lay(k, c): nonlocal d; d = d * (1 - k[..., None]) + C(*c) * k[..., None]
    lay(ss(.86, .875, m), (.055, .028, .03)); lay(ss(.022, .012, np.abs(m - .80)), (.50, .30, .10)); lay(ss(.035, .025, np.abs(m - .62)), (.055, .028, .03)); lay(ss(.42, .405, m), (.42, .20, .055)); lay(ss(.30, .285, m), (.17, .03, .028)); lay(ss(.016, .008, np.abs(p - q)) * ss(.62, .6, m), (.055, .028, .03)); lay(ss(.13, .115, m), (.55, .36, .14))
    wear = ss(.45, .7, noise(W, H, 3, 141)); M[0] = np.clip(d * L ** 1.7, 0, 1) * (1 - .35 * wear[..., None]); M[0] = M[0] * .86 + lum(M[0])[..., None] * .14 * C(1, .9, .7); M[2] = np.clip(M[2] + .1, .6, 1); return stain(M, ss(.60, .72, noise(W, H, 2, 142, 6)) * .7, (.35, .28, .2), -.15)
@sheet(2., 2., 2048, 2048)
def lino(W, H): M = load('old_linoleum_flooring_01', W, H); M[0] = np.clip(tint(M[0], (.40, .235, .125), .55) * .95, 0, 1); w = noise(W, H, 3, 151); M[2] = np.clip(M[2] * .75 + .3 * (w - .45), .1, 1); return dirt(M, W, H, 152, .9)
@sheet(4., 4., 2048, 2048)
def asphalt(W, H): M = load('asphalt_02', W, H, 1.33, 1.33); w = ss(.54, .60, noise(W, H, 2, 161, 6)); M[0] = np.clip(M[0], 0, 1) * (1 - .55 * w[..., None]) * .8; M[2] = M[2] * (1 - w) + .06 * w; M[1] = M[1] * (1 - .92 * w[..., None]) + np.array([.5, .5, 1], 'f4') * .92 * w[..., None]; return M
@sheet(3., 3., 2048, 2048)
def grass(W, H): M = mix(load('leafy_grass', W, H, 1.5, 1.5), load('grass_path_2', W, H, 1.5, 1.5), ss(.45, .6, noise(W, H, 2, 171))); M[0] = tint(M[0], (.17, .19, .095), .45); return M
@sheet(2., 2., 2048, 2048)
def hedge(W, H): M = load('leafy_grass', W, H); M[0] = tint(M[0], (.10, .125, .055), .6); M[1] = bump(M[1], noise(W, H, 14, 181, 3), 9); return M
@sheet(1., 1., 2048, 2048)
def grate(W, H): M = load('metal_grate_rusty', W, H, 2, 2); M[0] = np.clip(tint(M[0], (.24, .15, .10), .6), 0, 1); return dirt(M, W, H, 191, .6)
@sheet(2.4, 2.4, 2048, 2048)
def acoustic(W, H):
    M = load('OfficeCeiling001', W, H, 1, 1); M[0] = np.clip(tint(M[0], (.62, .59, .50), .85), 0, 1); n = noise(W, H, 2, 201, 6); s = ss(.60, .64, n); ring = ss(.012, 0, np.abs(n - .612)) * ss(.35, .7, noise(W, H, 5, 202)); M = stain(M, s * (.25 + .5 * noise(W, H, 6, 203)) + ring * .35, (.60, .46, .27)); return M
@sheet(6., 5.6, 2048, 1912)
def facade(W, H):
    M = load('concrete_wall_008', W, H, 2, 1.87); M[0] = np.clip(tint(M[0], (.36, .35, .32), .6), 0, 1); F = im('Facade018A_d', 2048); L = im('Facade009_e', 2048); y, x = np.mgrid[0:H, 0:W].astype('f4'); X, Y = x / W * 6, y / H * 5.6; sm = np.maximum(ss(.03, .012, np.abs((X + 1.5) % 3 - 1.5)), ss(.03, .012, np.abs((Y + 1.4) % 2.8 - 1.4))); M[0] *= (1 - .75 * sm[..., None]); M[1] = bump(M[1], -sm, 3)
    for i in range(2):
        for j in range(2):
            cx, cy = 1.5 + i * 3, 1.3 + j * 2.8; fr = (np.abs(X - cx) < .8) & (np.abs(Y - cy) < .72); gl = (np.abs(X - cx) < .74) & (np.abs(Y - cy) < .66) & (np.abs(X - cx - .2) > .03); M[0][fr] = np.array([.42, .40, .36]); lit = (i, j) == (1, 0); g = np.array([.012, .016, .02], 'f4') if not lit else np.array([.9, .62, .27], 'f4'); cur = .55 + .45 * np.sin(X * 34 + np.sin(Y * 3)) if lit else 1.; M[0][gl] = (g * (np.ones((H, W, 1), 'f4') * (cur[..., None] if lit else 1)))[gl]; M[2][gl] = .08; M[1][gl] = np.array([.5, .5, 1])
    return stain(M, drips(W, H, 211, 40) * .8, (.5, .45, .38))
@sheet(1., 1., 2048, 2048)
def prop(W, H): M = load('painted_metal_shutter', W, H) if 0 else load('white_plaster_02', W, H); r = load('rusty_metal_02', W, H); M[1] = r[1] * .5 + M[1] * .5; l = lum(r[0]); M[0] = np.clip(np.repeat((.82 + .5 * (l - l.mean()))[..., None], 3, 2), 0, 1); M[2] = np.clip(.42 + (r[2] - r[2].mean()) * .9, .1, .95); return M
@sheet(1., 1., 2048, 2048)
def wood(W, H): M = load('wood_cabinet_worn_long', W, H); M[0] = np.clip(tint(M[0], (.21, .105, .05), .45) * .95, 0, 1); return M
@sheet(2., 2., 2048, 2048)
def path(W, H): M = load('grass_path_2', W, H); M[0] = np.clip(tint(M[0], (.50, .36, .28), .8), 0, 1); return M
@sheet(2.4, 2.4, 2048, 2048)
def siding(W, H):                           # доски внахлёст, краска потёрта, цвет даёт дом
    M = load('white_plaster_02', W, H); w = load('wood_cabinet_worn_long', W, H, 2, 2); L = lum(w[0]); L = L / L.mean(); y = np.mgrid[0:H, 0:W][0].astype('f4') / H * 12; f = y % 1; h = f * 1.; M[0] = np.clip(np.full_like(M[0], .80) * (.86 + .14 * np.clip(L, .4, 1.5))[..., None], 0, 1); M[0] *= (1 - .55 * ss(.10, .0, f))[..., None]; M[1] = bump(M[1] * .5 + .5 * w[1], h, 5.); M[2] = np.clip(.62 + .2 * (L - 1), .3, 1); k = ss(.62, .72, noise(W, H, 6, 301, 6)); M[0] = M[0] * (1 - .08 * k[..., None]); return dirt(M, W, H, 302, .14, .1)
def height(n):                              # высота из нормалей: лист повторяется, поэтому интеграл честно берётся через FFT
    z = np.maximum(n[..., 2] * 2 - 1, .15); p = -(n[..., 0] * 2 - 1) / z; q = (n[..., 1] * 2 - 1) / z; H, W = z.shape; u = np.fft.fftfreq(W)[None] * 6.28318; v = np.fft.fftfreq(H)[:, None] * 6.28318; k = u * u + v * v; k[0, 0] = 1
    F = (-1j * u * np.fft.fft2(p) - 1j * v * np.fft.fft2(q)) / k; F *= k / (k + (6.28318 * 3 / W) ** 2); F[0, 0] = 0; h = np.fft.ifft2(F).real; a, b = np.percentile(h, [1.5, 98.5]); return np.clip((h - a) / (b - a + 1e-6), 0, 1).astype('f4')
def run(n):
    f, w, h, W, H, q = R[n]; KB[0] = 2. if n in OLD else 1.; d, nn, r, o = f(W, H); d = np.clip(d * (.35 + .65 * o[..., None]), 0, 1); sv = lambda a, s, q, k=1: Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).resize((round(W * k), round(H * k)), Image.LANCZOS).save(f'{O}/{n}_{s}.webp', quality=q, method=5)
    sv(d, 'd', 74 if n in SOFT else q); hh = Image.fromarray((np.clip(np.dstack([nn, .5 + .5 * height(nn)]), 0, 1) * 255).astype('u1')); k = .5 if n in SOFT else 1
    if k < 1: hh = hh.resize((round(W * k), round(H * k)), Image.LANCZOS)
    A = hh.getchannel('A').filter(ImageFilter.GaussianBlur(1.2 * k + .4)); A = Image.fromarray(np.asarray(A) // 3 * 3); hh.putalpha(A); hh.save(f'{O}/{n}_n.webp', quality=76, method=6, exact=True, alpha_quality=30); sv(r, 'r', 70, .5); return f'{n} {w} {h} ' + str(sum(os.path.getsize(f'{O}/{n}_{s}.webp') for s in 'dnr') // 1024) + 'K'
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p:
        for r in p.map(run, sys.argv[3:] or R): print(r, flush=True)
