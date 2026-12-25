"""Склеивает реплики в один voice.mp3, а текстуры для телефона в несколько листов m0.webp, m1.webp...: пять запросов вместо двухсот.
python3 pack.py <папка с l_*.mp3> <папка с tex/ и char/> <liminal/web>"""
import sys, json, pathlib
from PIL import Image
V, M, W = map(pathlib.Path, sys.argv[1:4])
def pack(files, out):
    idx, o = {}, 0
    with open(out, 'wb') as f:
        for name, p in files: b = p.read_bytes(); f.write(b); idx[name] = [o, len(b)]; o += len(b)
    return idx
v = pack([(p.stem, p) for p in sorted(V.glob('l_*.mp3'))], W / 'assets/snd/voice.mp3')
def atlas(files, w=4096, h=2048):          # полками: картинки по высоте, лист за листом
    idx, k, x, y, row, im = {}, 0, 0, 0, 0, None
    def flush():
        if im: im.save(W / f'assets/m{k}.webp', quality=84, method=5, exact=True)
    for name, p in sorted(files, key=lambda q: -Image.open(q[1]).height):
        a = Image.open(p).convert('RGBA')
        if im and x + a.width > w: x, y, row = 0, y + row, 0
        if not im or y + a.height > h: flush(); k += bool(im); im, x, y, row = Image.new('RGBA', (w, h)), 0, 0, 0
        im.paste(a, (x, y)); idx[name] = [k, x, y, a.width, a.height]; x += a.width; row = max(row, a.height)
    flush(); return idx
m = atlas([(str(p.relative_to(M)), p) for p in sorted(M.rglob('*.webp'))])
(W / 'js/pack.js').write_text('// Собирает tools/pack.py: где в общем файле лежит реплика или картинка\nexport const VOICE = ' + json.dumps(v, separators=(',', ':')) + ';\nexport const MTEX = ' + json.dumps(m, separators=(',', ':')) + ';\n', encoding='utf8'); print(len(v), len(m))
