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
    proxy.write_import(src, normal=bool(re.search(r'_n\.(png|jpg)$', base)), small=bool(re.search(r'_(n|ao)\.(png|jpg)$', base)), q=0.65, small_px=256)  # keeps the APK under the 400 MiB upload limit
    n += 1
print('texture imports rewritten:', n)

unused = sorted(k for k in cat if k not in ward)
filt = ','.join(['tests/*'] + [f"{cat[k]['dir'].replace('res://', '')}*" for k in unused] + [f'assets/wear/thumbs/{k}.png' for k in unused])  # test screenshots never ship
p = f'{GAME}/export_presets.cfg'; s = open(p).read()
s = re.sub(r'^exclude_filter=".*"$', f'exclude_filter="{filt}"', s, count=1, flags=re.M)
open(p, 'w').write(s)
print('wearables excluded from APK:', len(unused), 'kept:', len(ward))

# furniture, floor/wall and character textures: lossy WebP as well (they were lossless / ETC2 and made
# up ~375 MB of the APK). Floors/walls capped at 1024 px. Only textures on screen are in memory.
def lossy(imp, limit=0, q=0.8):
    s = open(imp).read()
    if 'importer="texture"' not in s: return False
    s2 = re.sub(r'^compress/mode=\d+$', 'compress/mode=1', s, flags=re.M)
    s2 = re.sub(r'^compress/lossy_quality=.*$', f'compress/lossy_quality={q}', s2, flags=re.M)
    if 'compress/lossy_quality=' not in s2: s2 = s2.replace('compress/mode=1', f'compress/mode=1\ncompress/lossy_quality={q}')
    s2 = re.sub(r'^detect_3d/compress_to=\d+$', 'detect_3d/compress_to=0', s2, flags=re.M)  # don't flip back to VRAM on 3D use
    if limit: s2 = re.sub(r'^process/size_limit=\d+$', f'process/size_limit={limit}', s2, flags=re.M)
    if s2 != s: open(imp, 'w').write(s2); return True
    return False
m = 0
for folder, limit in (('props', 0), ('tex', 1024), ('chars', 0)):
    for imp in glob.glob(f'{GAME}/assets/{folder}/**/*.import', recursive=True):
        if imp.endswith(('.png.import', '.jpg.import')) and 'makeup_mask' not in imp: m += lossy(imp, limit)
print('other texture imports switched to lossy:', m)
