# Prepare wearables for the APK (run from the repo root after convert/curate_wear):
#  - clothing/hair textures import as lossy WebP (small APK; only worn items are loaded at runtime),
#    normal/AO maps capped at 512 px
#  - wearables that are not in game/data/wardrobe.json are excluded from the Android export
import json, glob, os, re
import proxy

GAME = 'game'
cat = json.load(open(f'{GAME}/assets/wear/catalog.json'))
ward = json.load(open(f'{GAME}/data/wardrobe.json'))

n = 0
for imp in glob.glob(f'{GAME}/assets/wear/**/*.import', recursive=True):
    src = imp[:-len('.import')]
    if not src.endswith(('.png', '.jpg')) or '/thumbs/' in src: continue
    base = os.path.basename(src)
    proxy.write_import(src, normal=bool(re.search(r'_n\.(png|jpg)$', base)), small=bool(re.search(r'_(n|ao)\.(png|jpg)$', base)))
    n += 1
print('texture imports rewritten:', n)

unused = sorted(k for k in cat if k not in ward)
filt = ','.join(f"{cat[k]['dir'].replace('res://', '')}*" for k in unused)
p = f'{GAME}/export_presets.cfg'; s = open(p).read()
s = re.sub(r'^exclude_filter=".*"$', f'exclude_filter="{filt}"', s, count=1, flags=re.M)
open(p, 'w').write(s)
print('wearables excluded from APK:', len(unused), 'kept:', len(ward))
