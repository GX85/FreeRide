"""Ударения для русской озвучки. Модель silero-stress (MIT) ставит плюс перед гласной, espeak понимает знак U+0301 после неё."""
import re
from silero_stress import load_accentor
FIX = {'уже': 'уже́', 'дома': 'до́ма', 'стены': 'сте́ны', 'стрелкам': 'стре́лкам', 'двери': 'две́ри'}                                 # слова, где модель ошиблась: 'слово': 'сло́во'
_a = None
def mark(s):
    global _a; _a = _a or load_accentor()
    t = re.sub(r'\+([аеёиоуыэюяАЕЁИОУЫЭЮЯ])', '\\1\u0301', _a(s))
    def word(m):
        w = m[0]; k = w.replace('\u0301', '').lower()
        if k in FIX: return FIX[k] if w[0].islower() else FIX[k][0].upper() + FIX[k][1:]
        return w.replace('\u0301', '') if len(re.findall('[аеёиоуыэюя]', k)) < 2 or 'ё' in k else w
    return re.sub('[А-Яа-яЁё\u0301]+', word, t)
