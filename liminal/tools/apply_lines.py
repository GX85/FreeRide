"""Разложить lines.py по игре: haunt.js, tongue.js, lang_en.js. apply_lines.py <web>"""
import sys, re, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import lines as L
W = pathlib.Path(sys.argv[1]); q = lambda s: "'" + s.replace("'", "\\'") + "'"; E = {}
def edit(f, fn): p = W / 'js' / f; s = p.read_text('utf8'); p.write_text(fn(s), 'utf8')
obj = lambda d: '{\n' + '\n'.join('  ' + ', '.join(f'{k}: {q(v[0])}' for k, v in list(d.items())[i:i + 8]) + ',' for i in range(0, len(d), 8)) + '\n}'
edit('haunt.js', lambda s: re.sub(r'export const LINES = \{.*?\n\};', lambda m: 'export const LINES = ' + obj(L.HAUNT) + ';', s, count=1, flags=re.S))
def tongue(s):
    s = re.sub(r'const BARK = \{.*?\n\};', lambda m: 'const BARK = ' + obj(L.BARK) + ';', s, count=1, flags=re.S); s = re.sub(r'const ROOM = \{.*?\};', lambda m: 'const ROOM = ' + obj(L.ROOM) + ';', s, count=1, flags=re.S)
    for k, v in L.TALK.items(): s, n = re.subn(rf"(\n  {k}: \{{ t: )'(?:[^'\\]|\\.)*'", lambda m: m[1] + q(v[0]), s); assert n == 1, k
    return s
edit('tongue.js', tongue)
edit('dread.js', lambda s: re.sub(r'export const SAYS = \{.*?\n\};', lambda m: 'export const SAYS = ' + obj(L.PRESS) + ';', s, count=1, flags=re.S))
for d in (L.HAUNT, L.TALK, L.BARK, L.ROOM, L.PRESS, L.CUT, L.NEWS):
    for ru, en in d.values(): E[ru.replace('{n}', '{}')] = en.replace('{n}', '{}')
for ru, en, _ in L.FOLK.values(): E[ru] = en
(W / 'js/said.js').write_text('// Собирает tools/apply_lines.py из tools/lines.py: реплика по-русски, по-английски, кто говорит\nexport const SAID = ' + json.dumps({k: list(v) for k, v in L.FOLK.items()}, ensure_ascii=False, separators=(',', ':')).replace('],', '],\n') + ';\n', 'utf8')
lst = lambda d: '{\n' + '\n'.join(f"  {k}: [{', '.join(q(v[0]) for v in vs)}]," for k, vs in d.items()) + '\n}'
edit('buddy.js', lambda s: re.sub(r'const T = \{.*?\n\};', lambda m: 'const T = ' + lst(L.BOLT) + ';', s, count=1, flags=re.S))
E.update(getattr(L, 'UI', {}))
for d in (L.BOLT, L.BOLT_X):
    for vs in d.values(): E.update(dict(vs))
edit('lang_en.js', lambda s: (lambda i: s[:i] + ',\n'.join(json.dumps(a, ensure_ascii=False) + ':' + json.dumps(b, ensure_ascii=False) for a, b in {**json.loads(s[i:s.rindex('}') + 1].replace(',\n}', '\n}')), **E}.items()).join(['{\n', '\n}']) + s[s.rindex('}') + 1:])(s.index('{', s.index('export default'))))

