# -*- coding: utf-8 -*-
"""Мультиплеер на 4 игрока и голосовой чат: включает репликацию у Blueprint, пишет настройки. Логика лежит в dsl, её пишет write_logic.py.
ЧЕРНОВИК: на движке ещё не запускался."""
import os, unreal
P = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()); B = '/Game/Liminal/Blueprints'
def log(*a): unreal.log_warning('TLT ' + ' '.join(map(str, a)))
for n in ('BP_Piece', 'BP_Lift', 'BP_Magician'):       # двери не реплицируются: каждый видит чужих игроков и открывает их сам
    b = unreal.EditorAssetLibrary.load_asset(f'{B}/{n}'); c = unreal.get_default_object(b.generated_class())
    for k, v in (('replicates', True), ('always_relevant', True)): c.set_editor_property(k, v)
    unreal.BlueprintEditorLibrary.compile_blueprint(b); unreal.EditorAssetLibrary.save_loaded_asset(b); log(n, 'реплицируется')
def ini(name, sect, lines):
    f = os.path.join(P, 'Config', name); s = open(f, encoding='utf-8-sig').read() if os.path.exists(f) else ''
    if f'[{sect}]' in s: return log(name, sect, 'уже есть, не трогаю')
    open(f, 'w', encoding='utf-8').write(s.rstrip() + f'\n\n[{sect}]\n' + '\n'.join(lines) + '\n'); log(name, sect, 'записан')
ini('DefaultGame.ini', '/Script/Engine.GameSession', ['MaxPlayers=4', 'bRequiresPushToTalk=false'])
ini('DefaultEngine.ini', 'OnlineSubsystem', ['DefaultPlatformService=Null', 'bHasVoiceEnabled=true'])
ini('DefaultEngine.ini', 'Voice', ['bEnabled=true'])
log('МУЛЬТИПЛЕЕР ВСЁ')
