"""Mobile triangle budget for Poly Haven props: re-simplify every GLB under game/assets/props in place.

Usage: python3 tools/pipeline/slim_props.py [--dry] [names...]
Needs gltfpack (npm i -g gltfpack). Budgets are triangles per model, as instanced in the file.
"""
import glob, json, os, struct, subprocess, sys, tempfile

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'assets', 'props')
TREES = ('tree',)
FOLIAGE = ('flower', 'plant', 'shrub', 'dandelion', 'periwinkle', 'grass', 'fern', 'botany', 'calathea', 'pachira', 'gnome')
SMALL = ('kettle', 'cake', 'bowl', 'vase', 'candle', 'clock', 'cup', 'mug', 'book', 'bottle', 'tea_set', 'chess', 'laptop',
         'console', 'lamp', 'bust', 'statue', 'basket', 'mirror', 'hydrant', 'trash', 'suitcase', 'light', 'chandelier')


def budget(name):
    n = name.lower()
    if any(k in n for k in TREES): return 16000
    if any(k in n for k in FOLIAGE): return 4000
    if any(k in n for k in SMALL): return 4000
    return 7000   # furniture


def tris(p):
    b = open(p, 'rb').read(); l = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + l])
    per = []
    for m in j.get('meshes', []):
        c = 0
        for pr in m['primitives']:
            a = pr.get('indices')
            c += (j['accessors'][a]['count'] if a is not None else j['accessors'][pr['attributes']['POSITION']]['count']) // 3
        per.append(c)
    return sum(per[nd['mesh']] for nd in j.get('nodes', []) if 'mesh' in nd)


def main():
    dry = '--dry' in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith('--')]
    for p in sorted(glob.glob(os.path.join(ROOT, '**', '*.glb'), recursive=True)):
        name = os.path.basename(p)[:-4]
        if only and name not in only: continue
        t = tris(p); b = budget(name)
        if t <= b * 1.1: continue
        r = b / t
        if dry: print(f'{name} {t} -> {b} (r={r:.3f})'); continue
        fd, tmp = tempfile.mkstemp(suffix='.glb'); os.close(fd)
        # -noq keeps plain float attributes (Godot reads quantized ones, but its LOD generator prefers floats)
        cmd = ['gltfpack', '-i', p, '-o', tmp, '-noq', '-kn', '-km', '-si', f'{r:.4f}']
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            print('FAIL', name, res.stderr.strip()[:200]); os.remove(tmp); continue
        t2 = tris(tmp)
        os.replace(tmp, p)
        print(f'{name} {t} -> {t2}', flush=True)


if __name__ == '__main__':
    main()
