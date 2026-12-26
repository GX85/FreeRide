# The Liminal Traveller: все 50 этажей в Unreal

## Один раз в проекте
1. Edit > Plugins: включить **Python Editor Script Plugin**, перезапустить.
2. Edit > Project Settings > Engine > Rendering:
   - **Support Hardware Ray Tracing**: вкл (перезапуск);
   - **Use Hardware Ray Tracing when available**: вкл;
   - раздел Direct Lighting: **MegaLights**: вкл.
   Нужна видеокарта с трассировкой лучей (RTX или Radeon RX 6000 и новее).

## Сборка
1. Распаковать архив, например, в `C:\UnrealProjects\LiminalUE`.
2. Сохранить открытый уровень.
3. Tools > Execute Python Script > `test_floor1.py`. Открыть `/Game/Liminal/Maps/F01`, нажать Play.
4. Всё нормально: запустить `build_in_unreal.py`. Это долго: тысячи мешей. Можно отменить и
   запустить снова, готовые этажи пропускаются. Чтобы пересобрать этаж, удали его уровень.

Темно или пересвет: `EXPOSURE` и `LAMP_CANDELA` в начале `build_in_unreal.py` (после правки
удали уровень этажа и собери заново). Тормозит: `LAMP_SHADOWS = False`.

## Чего тут нет
Ходьбы как в игре, монстра, заданий, дверей на петлях (стоят открытыми), травы и неба из браузерной
версии (небо и туман сделаны средствами Unreal).
