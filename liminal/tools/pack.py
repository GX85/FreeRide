"""Склеивает реплики в один voice.mp3, а текстуры для телефона в один m.bin: два запроса вместо двухсот.
python3 pack.py <папка с l_*.mp3> <папка с tex/ и char/> <liminal/web>"""
import sys, json, pathlib
V, M, W = map(pathlib.Path, sys.argv[1:4])
def pack(files, out):
    idx, o = {}, 0
    with open(out, 'wb') as f:
        for name, p in files: b = p.read_bytes(); f.write(b); idx[name] = [o, len(b)]; o += len(b)
    return idx
v = pack([(p.stem, p) for p in sorted(V.glob('l_*.mp3'))], W / 'assets/snd/voice.mp3')
m = pack([(str(p.relative_to(M)), p) for p in sorted(M.rglob('*.webp'))], W / 'assets/m.bin')
(W / 'js/pack.js').write_text('// Собирает tools/pack.py: где в общем файле лежит реплика или картинка\nexport const VOICE = ' + json.dumps(v, separators=(',', ':')) + ';\nexport const MTEX = ' + json.dumps(m, separators=(',', ':')) + ';\n', encoding='utf8'); print(len(v), len(m))
