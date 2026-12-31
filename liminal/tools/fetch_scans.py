"""Качает исходники сканов и моделей (CC0): fetch_scans.py <папка>. Дальше build_textures.py <папка>/scan и build_props.mjs <папка>/mod"""
import json,re,os,sys,time,zipfile,subprocess
from concurrent.futures import ThreadPoolExecutor
L=os.path.dirname(os.path.abspath(__file__))+'/'; H=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else '.'
def get(u,p):
    if os.path.exists(p) and os.path.getsize(p)>0: return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    for k in range(4):
        r=subprocess.run(['curl','-fsSL','-m','180','-A','liminal-builder/1.0','-o',p,u],capture_output=True,text=True)
        if r.returncode==0: return
        time.sleep(2+3*k)
    raise RuntimeError(u+' '+r.stderr[-150:])
def api(n):
    p=f'{H}/api/{n}.json'; get(f'https://api.polyhaven.com/files/{n}',p); return json.load(open(p))
def mod(n):
    f=api(n)['gltf']; k='2k' if n in BIG and '2k' in f else '1k'; g=f[k]['gltf']; get(g['url'],f'{H}/mod/{n}/{n}.gltf')
    for q,v in g['include'].items():
        assert '..' not in q and q[0]!='/'; get(v['url'],f'{H}/mod/{n}/{q}')
    return n
def ph(n):
    f=api(n)
    for a,s in (('Diffuse','d'),('nor_gl','n'),('arm','a')): 
        if a in f: get(f[a]['2k']['jpg']['url'],f'{H}/scan/{n}_{s}.jpg')
        elif a=='arm': get(f['Rough']['2k']['jpg']['url'],f'{H}/scan/{n}_r.jpg')
        else: raise RuntimeError(n+' no '+a+str(list(f)))
    return n
def acg(n):
    z=f'{H}/zip/{n}.zip'; get(f'https://ambientcg.com/get?file={n}_2K-JPG.zip',z)
    with zipfile.ZipFile(z) as Z:
        for m in Z.namelist():
            for t,s in (('_Color','d'),('_NormalGL','n'),('_Roughness','r'),('_AmbientOcclusion','o'),('_Emission','e')):
                if m.endswith(t+'.jpg'): open(f'{H}/scan/{n}_{s}.jpg','wb').write(Z.read(m))
    return n
BIG=set('covered_car old_bed_frame painted_wooden_cabinet_02 vintage_cabinet_01 dining_table GothicBed_01 GothicCabinet_01 painted_wooden_sofa sofa_02 wooden_bookshelf_worn painted_wooden_bench painted_wooden_cabinet vintage_day_bed ArmChair_01 service_pistol potted_plant_01 metal_office_desk'.split())
if __name__=='__main__':
    M=list(json.load(open(L+'props.json'))); T=sorted(set(re.findall(r"(?:load|tiled|im)\('([A-Za-z0-9_]+)'",open(L+'build_textures.py').read()))); T=[re.sub('_[de]$','',t) for t in T]
    J=[(mod,n) for n in M]+[(acg if t[0].isupper() else ph,t) for t in T]
    def go(j):
        try: j[0](j[1]); return None
        except Exception as e: return j[1]+': '+repr(e)[:200]
    with ThreadPoolExecutor(8) as p: bad=[r for r in p.map(go,J) if r]
    print(len(J),'ok, bad:',bad)
