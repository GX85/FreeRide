# The Liminal Traveller: строит все 50 этажей как отдельные уровни /Game/Liminal/Maps/F01..F50.
# Запуск: Tools > Execute Python Script (плагин Python Editor Script Plugin).
# Текущий уровень перед запуском СОХРАНИ: скрипт открывает новые уровни.
# Уже построенные этажи пропускаются, так что прерванную сборку можно просто запустить снова.
import os, json, math, traceback, unreal

ONLY = globals().get('ONLY', [])   # пусто = все этажи; test_floor1.py передаёт [1]
LAMP_SHADOWS = True       # тени от всех ламп. Нужен MegaLights, без него будет слайд-шоу
LAMP_CANDELA = 9.0        # яркость одной лампы
EXPOSURE = (1.0, 3.0)     # вилка экспозиции внутри помещений (EV100): меньше числа = светлее

HERE = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(HERE, 'manifest.json'), encoding='utf-8'))
ROOT = '/Game/Liminal'
EAL = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
tools = unreal.AssetToolsHelpers.get_asset_tools()
actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
meshsys = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
subobj = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem)
warned = set()


def put(obj, name, value):
    """Задать свойство; если в этой версии его нет, предупредить и ехать дальше."""
    try:
        obj.set_editor_property(name, value)
    except Exception as e:
        if name not in warned:
            warned.add(name)
            unreal.log_warning('Liminal: нет свойства %s (%s)' % (name, e))


def run_import(path, dest):
    t = unreal.AssetImportTask()
    for k, v in (('filename', path), ('destination_path', dest), ('destination_name', os.path.splitext(os.path.basename(path))[0]),
                 ('automated', True), ('save', True), ('replace_existing', True)):
        put(t, k, v)
    tools.import_asset_tasks([t])
    return [o for o in t.get_objects() if o]


# ---------- текстуры ----------
textures = {}


def tex(file, role):
    if file in textures:
        return textures[file]
    name = os.path.splitext(file)[0]
    path = '%s/Tex/%s' % (ROOT, name)
    t = EAL.load_asset(path) if EAL.does_asset_exist(path) else None
    if not t:
        found = [o for o in run_import(os.path.join(HERE, 'tex', file), ROOT + '/Tex') if isinstance(o, unreal.Texture2D)]
        t = found[0]
        if role == 'n':
            put(t, 'compression_settings', unreal.TextureCompressionSettings.TC_NORMALMAP)
            put(t, 'srgb', False)
        elif role == 'm':
            put(t, 'compression_settings', unreal.TextureCompressionSettings.TC_MASKS)
            put(t, 'srgb', False)
        EAL.save_loaded_asset(t)
    textures[file] = t
    return t


# ---------- материалы ----------
masters, instances = {}, {}
S = unreal.MaterialSamplerType
P = unreal.MaterialProperty


def node(mat, cls, x, y, **props):
    n = MEL.create_material_expression(mat, cls, x, y)
    for k, v in props.items():
        put(n, k, v)
    return n


def master(kind, two, vc, has_n, has_r, sample):
    key = (kind, two, vc, has_n, has_r)
    if key in masters:
        return masters[key]
    name = 'M_%s_%d%d%d%d' % (kind, two, vc, has_n, has_r)
    path = '%s/Mat/%s' % (ROOT, name)
    if EAL.does_asset_exist(path):
        masters[key] = EAL.load_asset(path)
        return masters[key]
    m = tools.create_asset(name, ROOT + '/Mat', unreal.Material, unreal.MaterialFactoryNew())
    put(m, 'two_sided', bool(two))
    put(m, 'used_with_instanced_static_meshes', True)
    put(m, 'used_with_nanite', True)
    tint = node(m, unreal.MaterialExpressionVectorParameter, -900, -300, parameter_name='Tint', default_value=unreal.LinearColor(1, 1, 1, 1))

    def mul(a, ao, b, bo, x, y):
        n = node(m, unreal.MaterialExpressionMultiply, x, y)
        MEL.connect_material_expressions(a, ao, n, 'A')
        MEL.connect_material_expressions(b, bo, n, 'B')
        return n

    def scalar(pname, default, y):
        return node(m, unreal.MaterialExpressionScalarParameter, -900, y, parameter_name=pname, default_value=default)

    color, alpha = tint, None
    if sample.get('d'):
        d = node(m, unreal.MaterialExpressionTextureSampleParameter2D, -900, -100, parameter_name='D', texture=sample['d'], sampler_type=S.SAMPLERTYPE_COLOR)
        color, alpha = mul(d, 'RGB', tint, '', -500, -150), d
    if vc:
        v = node(m, unreal.MaterialExpressionVertexColor, -900, -450)
        color = mul(color, '', v, '', -300, -200)

    if kind in ('glow', 'lamp'):
        put(m, 'shading_model', unreal.MaterialShadingModel.MSM_UNLIT)
        out = mul(color, '', scalar('Power', 4.0, 300), '', -100, 0)
        MEL.connect_material_property(out, '', P.MP_EMISSIVE_COLOR)
    else:
        MEL.connect_material_property(color, '', P.MP_BASE_COLOR)
        rough = scalar('Rough', 0.8, 300)
        metal = scalar('Metal', 0.0, 400)
        if has_n:
            nm = node(m, unreal.MaterialExpressionTextureSampleParameter2D, -900, 150, parameter_name='N', texture=sample['n'], sampler_type=S.SAMPLERTYPE_NORMAL)
            MEL.connect_material_property(nm, 'RGB', P.MP_NORMAL)
        if has_r:
            r = node(m, unreal.MaterialExpressionTextureSampleParameter2D, -900, 500, parameter_name='R', texture=sample['r'], sampler_type=S.SAMPLERTYPE_MASKS)
            rough = mul(r, 'G', rough, '', -400, 300)
            if kind == 'prop':
                metal = mul(r, 'B', metal, '', -400, 450)
        MEL.connect_material_property(rough, '', P.MP_ROUGHNESS)
        MEL.connect_material_property(metal, '', P.MP_METALLIC)
    if kind == 'alpha':
        put(m, 'blend_mode', unreal.BlendMode.BLEND_TRANSLUCENT)
        MEL.connect_material_property(alpha, 'A', P.MP_OPACITY)
    if kind == 'water':
        put(m, 'blend_mode', unreal.BlendMode.BLEND_TRANSLUCENT)
        put(m, 'translucency_lighting_mode', unreal.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
        MEL.connect_material_property(scalar('Opacity', 0.55, 600), '', P.MP_OPACITY)
    if kind == 'cut':
        put(m, 'blend_mode', unreal.BlendMode.BLEND_MASKED)
        MEL.connect_material_property(alpha, 'A', P.MP_OPACITY_MASK)
    errors = MEL.recompile_material(m)
    if errors:
        unreal.log_warning('Liminal: материал %s: %s' % (name, errors))
    EAL.save_loaded_asset(m)
    masters[key] = m
    return m


def material(mid, lamp=None):
    """Экземпляр материала по описанию из манифеста. lamp = цвет ламп этажа."""
    d = M['mats'][mid]
    k = d['kind']
    name = 'MI_' + mid + ('_%02d%02d%02d' % tuple(int(c * 99) for c in lamp) if k == 'lamp' else '')
    if name in instances:
        return instances[name]
    path = '%s/Mat/%s' % (ROOT, name)
    if EAL.does_asset_exist(path):
        instances[name] = EAL.load_asset(path)
        return instances[name]
    sample = {}
    if 'd' in d:
        sample['d'] = tex(d['d'], 'd')
    if 'n' in d:
        sample['n'] = tex(d['n'], 'n')
    if 'r' in d and isinstance(d['r'], str):
        sample['r'] = tex(d['r'], 'm')
    if 'a' in d:
        sample['r'] = tex(d['a'], 'm')
    tint = list(d.get('col', [1, 1, 1]))
    rough, metal, power, two, vc = 0.8, 0.0, 4.0, d.get('two', False), d.get('vc', False)
    if k == 'prop':
        base = 'cut' if d['cut'] else 'prop'
        rough, metal = d['r'], d['m'] if 'a' in d else 0.0
    elif k == 'alpha':
        base = 'alpha' if 'd' in sample else 'water'
    elif k == 'lamp':
        base, tint, power, two = 'lamp', lamp, 12.0, True
    elif k == 'lampoff':
        base, tint, rough, two = 'solid', [0.18, 0.18, 0.17], 0.4, True
    elif k == 'screen':
        base, tint, power, two = 'glow', [0.35, 0.45, 0.6], 2.0, True
    elif k == 'water':
        base, tint, rough, two = 'water', [0.02, 0.05, 0.05], 0.03, True
    else:
        base = 'glow' if d.get('glow') else 'solid'
        if 'n' not in sample:
            rough = d.get('r', 0.8) if not isinstance(d.get('r'), str) else 0.8
            metal = d.get('m', 0.0)
        else:
            rough = 1.0
    has_r = 'r' in sample
    parent = master(base, two, vc, 'n' in sample, has_r, sample)
    mi = tools.create_asset(name, ROOT + '/Mat', unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(mi, parent)
    for pname, key in (('D', 'd'), ('N', 'n'), ('R', 'r')):
        if key in sample:
            MEL.set_material_instance_texture_parameter_value(mi, pname, sample[key])
    MEL.set_material_instance_vector_parameter_value(mi, 'Tint', unreal.LinearColor(tint[0], tint[1], tint[2], 1))
    for pname, v in (('Rough', rough), ('Metal', metal), ('Power', power)):
        MEL.set_material_instance_scalar_parameter_value(mi, pname, float(v))
    EAL.save_loaded_asset(mi)
    instances[name] = mi
    return mi


# ---------- меши ----------
loaded = {}


def mesh(mid, folder, dest):
    if mid in loaded:
        return loaded[mid]
    path = '%s/%s/%s' % (ROOT, dest, mid)
    sm = EAL.load_asset(path) if EAL.does_asset_exist(path) else None
    if not isinstance(sm, unreal.StaticMesh):
        found = [o for o in run_import(os.path.join(HERE, folder, mid + '.glb'), ROOT + '/' + dest) if isinstance(o, unreal.StaticMesh)]
        if not found:
            raise RuntimeError('не импортировался ' + mid)
        sm = found[0]
        mat = M.get('_mat', {}).get(mid)
        if not (mat and M['mats'][mat]['kind'] in ('alpha', 'water')):   # прозрачному Nanite нельзя
            ns = meshsys.get_nanite_settings(sm)
            put(ns, 'enabled', True)
            meshsys.set_nanite_settings(sm, ns, True)
        body = sm.get_editor_property('body_setup')
        if body:
            put(body, 'collision_trace_flag', unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
        EAL.save_loaded_asset(sm)
    loaded[mid] = sm
    return sm


# ---------- поправка осей ----------
def calibrate():
    sm = mesh('Calib', 'meshes', 'Meshes')
    box = sm.get_bounding_box()
    lo, hi = box.min, box.max
    want_lo, want_hi = (100, 700, 300), (200, 1000, 500)          # см: X, Y, Z
    got = [unreal.Vector(x, y, z) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    for scale in (1.0, 100.0, 0.01):
        for flip in (1, -1):
            for roll in (0, 90, -90, 180):
                for pitch in (0, 90, -90):
                    for yaw in (0, 90, -90, 180):
                        t = unreal.Transform()
                        t.rotation = unreal.Rotator(roll=roll, pitch=pitch, yaw=yaw).quaternion()
                        t.scale3d = unreal.Vector(scale, scale * flip, scale)
                        pts = [unreal.MathLibrary.transform_location(t, p) for p in got]
                        a = [min(getattr(p, c) for p in pts) for c in 'xyz']
                        b = [max(getattr(p, c) for p in pts) for c in 'xyz']
                        if all(abs(a[i] - want_lo[i]) < 2 and abs(b[i] - want_hi[i]) < 2 for i in range(3)):
                            unreal.log('Liminal: поправка осей roll=%d pitch=%d yaw=%d flip=%d scale=%s' % (roll, pitch, yaw, flip, scale))
                            return t
    raise RuntimeError('Не понял оси импорта. Пришли эту строку: min=%s max=%s' % (lo, hi))


def add_instances(mesh_asset, mat, transforms, label, folder, shadows=True):
    a = actors.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(0, 0, 0))
    a.set_actor_label(label)
    a.set_folder_path(folder)
    put(a.static_mesh_component, 'mobility', unreal.ComponentMobility.STATIC)
    root = subobj.k2_gather_subobject_data_for_instance(a)[0]
    params = unreal.AddNewSubobjectParams(parent_handle=root, new_class=unreal.InstancedStaticMeshComponent)
    handle, why = subobj.add_new_subobject(params)
    lib = unreal.SubobjectDataBlueprintFunctionLibrary
    c = lib.get_object(lib.get_data(handle))
    if not c:
        raise RuntimeError('не создался компонент: %s' % why)
    put(c, 'mobility', unreal.ComponentMobility.STATIC)
    c.set_static_mesh(mesh_asset)
    c.set_material(0, mat)
    put(c, 'cast_shadow', shadows)
    c.add_instances(transforms, False, False)


def transform(row, C):
    t = unreal.Transform()
    t.translation = unreal.Vector(row[0], row[1], row[2])
    t.rotation = unreal.Quat(row[3], row[4], row[5], row[6])
    t.scale3d = unreal.Vector(row[7], row[8], row[9])
    return unreal.MathLibrary.compose_transforms(C, t)


# ---------- свет и атмосфера ----------
def rgb(c):
    return unreal.LinearColor(c[0], c[1], c[2], 1)


SKIES = {   # солнце: цвет, высота, поворот, сила (люкс); туман
    'house':  ((1.0, .74, .62), -30, 150, 6.0, (.40, .34, .52), .010),
    'suburb': ((1.0, .50, .28), -17, -70, 6.0, (1.0, .50, .46), .012),
    'planet': ((1.0, .90, .76), -46, 55, 9.0, (.34, .62, 1.0), .006),
    'moon':   ((.55, .66, 1.0), -34, -55, 0.6, (.055, .08, .17), .015),
    'snow':   ((.88, .90, 1.0), -32, 50, 5.0, (.74, .79, .86), .040),
    'red':    ((1.0, .28, .13), -19, -105, 5.0, (.62, .13, .07), .018),
    'door':   ((.95, 1.0, .74), -40, 125, 6.0, (.42, .62, .54), .009),
    None:     ((.50, .62, 1.0), -35, 40, 0.25, (.03, .04, .08), .030),    # обычная ночь под открытым небом
}


def spawn(cls, label, loc=unreal.Vector(0, 0, 0), rot=unreal.Rotator(0, 0, 0)):
    a = actors.spawn_actor_from_class(cls, loc, rot)
    a.set_actor_label(label)
    a.set_folder_path('Liminal/Light')
    return a


def atmosphere(f):
    outdoor = not f['ceil']
    ppv = spawn(unreal.PostProcessVolume, 'Grade')
    put(ppv, 'unbound', True)
    s = ppv.get_editor_property('settings')
    look = {'bloom_intensity': 0.7, 'vignette_intensity': 0.55, 'scene_fringe_intensity': 0.6, 'film_grain_intensity': 0.18,
            'motion_blur_amount': 0.25, 'lumen_scene_lighting_quality': 2.0, 'lumen_scene_detail': 2.0,
            'lumen_final_gather_quality': 2.0, 'lumen_reflection_quality': 2.0,
            'auto_exposure_min_brightness': -1.0 if outdoor else EXPOSURE[0],
            'auto_exposure_max_brightness': 3.0 if outdoor else EXPOSURE[1]}
    for k, v in look.items():
        put(s, 'override_' + k, True)
        put(s, k, v)
    put(ppv, 'settings', s)

    fog = spawn(unreal.ExponentialHeightFog, 'Fog').get_component_by_class(unreal.ExponentialHeightFogComponent)
    if outdoor:
        col, pitch, yaw, lux, haze, dens = SKIES.get(f['dream'], SKIES[None])
        sun = spawn(unreal.DirectionalLight, 'Sun', rot=unreal.Rotator(roll=0, pitch=pitch, yaw=yaw)).get_component_by_class(unreal.DirectionalLightComponent)
        put(sun, 'mobility', unreal.ComponentMobility.MOVABLE)
        sun.set_intensity(lux)
        sun.set_light_color(rgb(col))
        put(sun, 'atmosphere_sun_light', True)
        spawn(unreal.SkyAtmosphere, 'Sky')
        sky = spawn(unreal.SkyLight, 'SkyLight').get_component_by_class(unreal.SkyLightComponent)
        put(sky, 'mobility', unreal.ComponentMobility.MOVABLE)
        put(sky, 'real_time_capture', True)
    else:
        haze, dens = [c * 0.02 for c in f['col']], f['fog']
    put(fog, 'fog_density', dens)
    put(fog, 'fog_inscattering_luminance', rgb(haze))
    put(fog, 'enable_volumetric_fog', True)
    put(fog, 'volumetric_fog_extinction_scale', 1.0)


def lamps(f):
    col = f['col']
    for i, (x, y, z, pw) in enumerate(f['lamps']):
        a = actors.spawn_actor_from_class(unreal.PointLight, unreal.Vector(x, y, z - 18))
        a.set_folder_path('Liminal/Lamps')
        c = a.get_component_by_class(unreal.PointLightComponent)
        put(c, 'mobility', unreal.ComponentMobility.STATIONARY if not LAMP_SHADOWS else unreal.ComponentMobility.MOVABLE)
        c.set_intensity_units(unreal.LightUnits.CANDELAS)
        c.set_intensity(LAMP_CANDELA * pw)
        c.set_light_color(rgb(col))
        c.set_attenuation_radius(700.0 if z < 420 else z * 1.8)
        c.set_cast_shadows(LAMP_SHADOWS)
        put(c, 'source_radius', 8.0)
        put(c, 'source_length', 60.0)
        put(c, 'max_draw_distance', 5000.0)
        put(c, 'max_distance_fade_range', 800.0)
        put(c, 'volumetric_scattering_intensity', 0.6)


# ---------- этаж ----------
def build(f, C):
    F = 'F%02d' % f['n']
    path = '%s/Maps/%s' % (ROOT, F)
    if EAL.does_asset_exist(path):
        unreal.log('Liminal: %s уже есть, пропускаю' % F)
        return
    # сначала всё импортируем, потом открываем новый уровень
    for mid, mat in f['chunks']:
        M['_mat'][mid] = mat
        mesh(mid, 'floors/' + F, 'Floors/' + F)
    for key in f['inst']:
        for mid, mat in M['meshes'][key]:
            M['_mat'][mid] = mat
            mesh(mid, 'meshes', 'Meshes')
    if not levels.new_level(path):
        raise RuntimeError('не создался уровень ' + path)
    lamp = f['col']
    identity = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]
    for mid, mat in f['chunks']:
        if M['mats'][mat]['kind'] == 'skip':
            continue
        a = actors.spawn_actor_from_object(loaded[mid], unreal.Vector(0, 0, 0))
        a.set_actor_transform(transform(identity, C), False, False)
        a.static_mesh_component.set_material(0, material(mat, lamp))
        a.set_actor_label(mid)
        a.set_folder_path('Liminal/Shell')
    for key, rows in f['inst'].items():
        ts = [transform(r, C) for r in rows]
        for mid, mat in M['meshes'][key]:
            if M['mats'][mat]['kind'] == 'skip':
                continue
            add_instances(loaded[mid], material(mat, lamp), ts, mid, 'Liminal/Props',
                          shadows=M['mats'][mat]['kind'] not in ('lamp', 'alpha', 'water'))
    lamps(f)
    atmosphere(f)
    start = actors.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, 0, f['h'] + 100), unreal.Rotator(roll=0, pitch=0, yaw=f['yaw']))
    start.set_folder_path('Liminal')
    levels.save_current_level()
    unreal.log('Liminal: %s «%s» готов' % (F, f['name']))


def extras():
    """Модели Фокусника и Болта, звуки и голос: только импорт в /Game/Liminal/Extras."""
    for sub in ('models', 'sounds', 'voice'):
        d = os.path.join(HERE, sub)
        for file in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if not EAL.does_asset_exist('%s/Extras/%s/%s' % (ROOT, sub, os.path.splitext(file)[0])):
                run_import(os.path.join(d, file), '%s/Extras/%s' % (ROOT, sub))


M['_mat'] = {}
extras()
todo = [f for f in M['floors'] if not ONLY or f['n'] in ONLY]
failed = []
C = calibrate()
with unreal.ScopedSlowTask(len(todo), 'Liminal: строю этажи') as task:
    task.make_dialog(True)
    for f in todo:
        if task.should_cancel():
            break
        task.enter_progress_frame(1, 'Этаж %d: %s' % (f['n'], f['name']))
        try:
            build(f, C)
        except Exception:
            unreal.log_error('Liminal: этаж %d упал:\n%s' % (f['n'], traceback.format_exc()))
            failed.append(f['n'])
            if len(failed) >= 2:          # одна и та же ошибка на всех 50 никому не нужна
                break
unreal.log('Liminal: всё. Не построились: %s' % (failed or 'нет'))
