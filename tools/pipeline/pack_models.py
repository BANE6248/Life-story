import os,sys,json,shutil,subprocess
from PIL import Image
SRC='/home/claude/ext/ph_models'; WORK='/home/claude/work/ph'; OUT='/home/claude/life-story/game/assets/props'
tris={l.split()[0]:int(l.split()[1]) for l in open('/home/claude/work/tris.txt')}
SKIP={'pine_tree_01','fir_tree_01','jacaranda_tree'}
TREES={'island_tree_01','island_tree_02','island_tree_03','tree_small_02'}
FOLIAGE={'shrub_01','shrub_02','shrub_04','potted_plant_01','potted_plant_02','pachira_aquatica_01','anthurium_botany_01','dandelion_01','periwinkle_plant','flower_ursinia','flower_gazania','grass_medium_01','grass_medium_02','fern_02','calathea_orbifolia_01'}
names=sys.argv[1:] or sorted(tris)
for n in names:
    if n in SKIP: continue
    t=tris[n]; budget=45000 if n in TREES else (12000 if n in FOLIAGE else 14000)
    r=min(1.0,budget/max(t,1))
    w=os.path.join(WORK,n); shutil.rmtree(w,ignore_errors=True); shutil.copytree(os.path.join(SRC,n),w)
    for f in os.listdir(os.path.join(w,'textures')):
        p=os.path.join(w,'textures',f); im=Image.open(p)
        lim=1024 if ('diff' in f and (n in TREES or n in FOLIAGE)) else 512
        if max(im.size)>lim: im=im.resize((lim*im.size[0]//max(im.size),lim*im.size[1]//max(im.size)),Image.LANCZOS)
        im.convert('RGBA' if im.mode in('RGBA','LA','P') else 'RGB').save(p,quality=88) if p.endswith('.jpg') else im.save(p)
    os.makedirs(os.path.join(OUT,n),exist_ok=True)
    cmd=['gltfpack','-i',os.path.join(w,n+'.gltf'),'-o',os.path.join(OUT,n,n+'.glb'),'-noq']
    if r<1: cmd+=['-si','%.4f'%r]+(['-sa'] if r<.2 else [])
    res=subprocess.run(cmd,capture_output=True,text=True)
    sz=os.path.getsize(os.path.join(OUT,n,n+'.glb'))/1e6 if res.returncode==0 else -1
    print(n,t,'r=%.3f'%r,'%.1fMB'%sz,res.stderr.strip()[:200],flush=True)
