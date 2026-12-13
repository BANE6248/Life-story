# Convert MakeHuman proxy assets (hair/clothes/shoes/hats/...) into game assets + catalog.json
import os, sys, json, glob, re, shutil, traceback
from PIL import Image
import mh, proxy
OUT = '/home/claude/ls/assets/wear'
os.makedirs(OUT, exist_ok=True); os.makedirs(OUT + '/thumbs', exist_ok=True)
CAT = OUT + '/catalog.json'
catalog = json.load(open(CAT)) if os.path.exists(CAT) else {}

def slug(s): return re.sub(r'[^a-z0-9_]+', '_', s.lower()).strip('_')

def classify(pack, name, tags):
    t = ' '.join(tags).lower() + ' ' + name.lower(); p = pack
    if p.startswith('hair') or 'hair' in p: return 'hair'
    if 'eyebrow' in p: return 'brows'
    if 'eyelash' in p: return 'lashes'
    if 'shoe' in p or 'shoes' in t or 'boot' in t or 'sneaker' in t or 'heel' in t or 'sandal' in t: return 'shoes'
    if 'hat' in p or 'hats' in t or ' cap' in t or 'helmet' in t or 'crown' in t: return 'hat'
    if 'glasses' in p or 'glasses' in t: return 'glasses'
    if 'glove' in p or 'glove' in t: return 'gloves'
    if 'jewel' in p:
        if 'earring' in t or 'ear' in t: return 'ears'
        if 'necklace' in t or 'neck' in t or 'choker' in t or 'pendant' in t: return 'neck'
        if 'bracelet' in t or 'watch' in t or 'wrist' in t: return 'wrist'
        if 'ring' in t: return 'ring'
        return 'neck'
    if 'underwear' in p or 'bra' in t.split() or 'panties' in t or 'lingerie' in t or 'bikini' in t or 'swim' in t:
        if any(k in t for k in ('bra', 'top')) and not any(k in t for k in ('panties', 'brief', 'bottom', 'thong', 'boxer', 'set', 'swimsuit', 'bikini')): return 'under_top'
        if any(k in t for k in ('panties', 'brief', 'bottom', 'thong', 'boxer', 'shorts')) and 'bra' not in t: return 'under_bottom'
        return 'under_full'
    if 'dress' in p or 'dress' in t or 'gown' in t: return 'full'
    if 'suit' in p or 'suit' in t or 'jumpsuit' in t or 'overall' in t or 'uniform' in t: return 'full'
    if 'skirt' in p or 'skirt' in t: return 'bottom'
    if 'pant' in p or any(k in t for k in ('pants', 'jeans', 'shorts', 'trousers', 'leggings', 'bottom')): return 'bottom'
    if 'shirt' in p or any(k in t for k in ('shirt', 'top', 'blouse', 'sweater', 'hoodie', 'jacket', 'tank', 'tee', 'coat', 'vest')):
        if any(k in t for k in ('jacket', 'coat', 'cardigan', 'blazer')): return 'outer'
        return 'top'
    return 'full'

def convert_dir(item_dir, pack, lic_default):
    clos = glob.glob(item_dir + '/*.mhclo')
    if not clos: return
    clo_path = clos[0]
    clo = mh.load_mhclo(clo_path)
    nm = (clo.meta.get('name') or [os.path.basename(item_dir)])[0]
    ident = slug(os.path.basename(item_dir))
    if ident in catalog: return
    tags = clo.meta.get('tag', [])
    slot = classify(pack, nm, tags)
    dst = os.path.join(OUT, slot, ident); os.makedirs(dst, exist_ok=True)
    try:
        st = proxy.write_prx(clo, os.path.join(dst, ident + '.prx'))
    except Exception as e:
        print('SKIP', ident, e); shutil.rmtree(dst, ignore_errors=True); return
    mat = clo.material or (glob.glob(item_dir + '/*.mhmat') or [None])[0]
    if mat and not os.path.isabs(mat): mat = os.path.join(item_dir, mat)
    mi = proxy.material_info(mat, dst, ident, maxs=1024, gray=(slot in ('hair', 'brows')))
    thumb = glob.glob(item_dir + '/*.thumb')
    th = None
    if thumb:
        try: Image.open(thumb[0]).convert('RGBA').resize((128, 128)).save(OUT + f'/thumbs/{ident}.png'); proxy.write_import(OUT + f'/thumbs/{ident}.png'); th = f'thumbs/{ident}.png'
        except Exception: pass
    lic = (clo.meta.get('license') or [lic_default])[0]; auth = (clo.meta.get('author') or ['MakeHuman'])[0]
    g = 'u'; tl = ' '.join(tags).lower() + ' ' + nm.lower()
    if 'female' in tl or 'woman' in tl or 'women' in tl: g = 'f'
    elif re.search(r'\bmale\b|\bman\b|\bmen\b', tl): g = 'm'
    catalog[ident] = dict(id=ident, name=nm, slot=slot, pack=pack, tags=tags, gender=g, z=clo.meta.get('z_depth', 50), path=f'res://assets/wear/{slot}/{ident}/{ident}.prx', dir=f'res://assets/wear/{slot}/{ident}/', mat=mi, thumb=th, license=lic, author=auth, **st)
    print('OK', slot, ident, st['verts'], lic)

def run(root, pack, lic='CC0'):
    for d in sorted(glob.glob(root + '/*/')):
        try: convert_dir(d.rstrip('/'), pack, lic)
        except Exception as e: print('ERR', d, e); traceback.print_exc()
    json.dump(catalog, open(CAT, 'w'), indent=0)

if __name__ == '__main__':
    SYS = '/home/claude/ext/mhsys'
    if len(sys.argv) > 1:
        for a in sys.argv[1:]:
            pack = os.path.basename(a.rstrip('/')); lic = 'CC-BY' if 'ccby' in a or 'cc-by' in a else 'CC0'
            for sub in glob.glob(a + '/*/'):
                if glob.glob(sub + '/*.mhclo'): run(a, pack, lic); break
                else: run(sub.rstrip('/'), pack, lic)
    else:
        run(SYS + '/hair', 'hair_sys'); run(SYS + '/clothes', 'clothes_sys')
