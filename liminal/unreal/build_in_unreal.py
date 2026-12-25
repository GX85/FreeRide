# Строит первый этаж The Liminal Traveller в открытом уровне Unreal.
# Запуск: Tools > Execute Python Script (нужен плагин Python Editor Script Plugin).
import os, json, unreal
HERE = os.path.dirname(os.path.abspath(__file__))
data = json.load(open(os.path.join(HERE, 'floor1.json'), encoding='utf-8'))
actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
cube = unreal.EditorAssetLibrary.load_asset('/Engine/BasicShapes/Cube.Cube')   # куб 100 см
sx, sz = data['start']['x'], data['start']['z']

def pos(x, z, y):   # игра: метры, y вверх. Unreal: сантиметры, z вверх. Старт в нуле
    return unreal.Vector((x - sx) * 100, (z - sz) * 100, y * 100)

def box(x, z, w, h, y0, y1, folder):
    a = actors.spawn_actor_from_object(cube, pos(x + w / 2, z + h / 2, (y0 + y1) / 2))
    a.set_actor_scale3d(unreal.Vector(w, h, y1 - y0))
    a.set_folder_path(folder)

with unreal.ScopedEditorTransaction('Liminal floor 1'):
    for x, z, w, h, fy, cy in data['floors']:
        if fy > -5:                                  # глубокие провалы не строим
            box(x, z, w, h, fy - 0.1, fy, 'Liminal/Floor')
        box(x, z, w, h, cy, cy + 0.1, 'Liminal/Ceiling')
    for x, z, w, h, ch in data['walls']:
        box(x, z, w, h, 0, ch, 'Liminal/Walls')
    for x, z, y in data['lamps']:
        a = actors.spawn_actor_from_class(unreal.PointLight, pos(x, z, y - 0.15))
        c = a.get_component_by_class(unreal.PointLightComponent)
        c.set_intensity_units(unreal.LightUnits.CANDELAS)
        c.set_intensity(6.0)
        c.set_attenuation_radius(550.0)
        c.set_light_color(unreal.LinearColor(1.0, 0.82, 0.55, 1.0))
        c.set_cast_shadows(False)
        a.set_folder_path('Liminal/Lamps')
    actors.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, 0, 100)).set_folder_path('Liminal')

    # модели: части уже стоят на своих местах, поэтому ставим все в одну точку
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    for name, x in (('Fokusnik', 400), ('Bolt', 150)):
        t = unreal.AssetImportTask()
        t.filename = os.path.join(HERE, 'models', name + '.glb')
        t.destination_path = '/Game/Liminal/' + name
        t.automated, t.save, t.replace_existing = True, True, True
        tools.import_asset_tasks([t])
        for p in unreal.EditorAssetLibrary.list_assets('/Game/Liminal/' + name, recursive=True):
            m = unreal.EditorAssetLibrary.load_asset(p)
            if isinstance(m, unreal.StaticMesh):
                actors.spawn_actor_from_object(m, unreal.Vector(x, 0, 0)).set_folder_path('Liminal/' + name)

    # звуки и голос
    for sub in ('sounds', 'voice'):
        d, tasks = os.path.join(HERE, sub), []
        for f in sorted(os.listdir(d)):
            t = unreal.AssetImportTask()
            t.filename, t.destination_path = os.path.join(d, f), '/Game/Liminal/' + sub
            t.automated, t.save, t.replace_existing = True, True, True
            tasks.append(t)
        tools.import_asset_tasks(tasks)
unreal.log('Liminal: готово')
