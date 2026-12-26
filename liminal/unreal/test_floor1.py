# Пробный запуск: строит только первый этаж. Если всё выглядит как надо, запускай build_in_unreal.py.
import os
here = os.path.dirname(os.path.abspath(__file__))
main = os.path.join(here, 'build_in_unreal.py')
exec(compile(open(main, encoding='utf-8').read(), main, 'exec'), {'__file__': main, 'ONLY': [1]})
