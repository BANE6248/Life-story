# Convert MakeHuman .mhclo proxies (clothes, hair, shoes...) to the game's .prx format + textures.
import numpy as np, struct, os, json, re
from PIL import Image, ImageFile
ImageFile.LOAD_TRUNCATED_IMAGES = True  # some community PNGs have bad CRCs in metadata chunks (iCCP); pixels are fine
import mh

SCALE = .1
IMPORT_TMPL = """[remap]

importer="texture"
type="CompressedTexture2D"

[params]

compress/mode=1
compress/lossy_quality={q}
compress/high_quality=false
compress/normal_map={nm}
mipmaps/generate=true
mipmaps/limit=-1
process/fix_alpha_border=true
process/size_limit={lim}
detect_3d/compress_to=0
"""

# lossy WebP keeps the APK small (~50 MB for the whole wardrobe); only worn items are loaded at runtime
def write_import(path, normal=False, small=False, q=0.8, small_px=512):
    open(path + '.import', 'w').write(IMPORT_TMPL.format(nm=1 if normal else 0, lim=small_px if small else 0, q=q))

def conv_tex(src, dst_noext, maxs=1024, normal=False, keep_alpha=None, gray=False):
    if not src or not os.path.exists(src): return None
    im = Image.open(src)
    has_a = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    if keep_alpha is False: has_a = False
    im = im.convert('RGBA' if has_a else 'RGB')
    if has_a:
        a = np.asarray(im)[:, :, 3]
        if a.min() > 250: has_a = False; im = im.convert('RGB')
    s = max(im.size)
    if s > maxs: im = im.resize((im.size[0] * maxs // s, im.size[1] * maxs // s), Image.LANCZOS)
    if gray and not normal:
        rgb = im.convert('RGB'); L = np.asarray(rgb.convert('L')).astype(np.float32); m = max(30., L.mean()); L = np.clip(L * (200. / m), 0, 255).astype(np.uint8)
        g = Image.fromarray(L).convert('RGB')
        if has_a: g.putalpha(im.split()[3])
        im = g
    ext = '.png' if has_a or normal else '.jpg'
    out = dst_noext + ext
    if ext == '.jpg': im.save(out, quality=90)
    else: im.save(out)
    write_import(out, normal); return os.path.basename(out), has_a

def split_mesh(V, VT, F, FT):
    key = {}; pm = []; uv = []; tr = []
    for f, ft in zip(F, FT):
        ids = []
        for vi, ti in zip(f, ft):
            k = (vi, ti)
            if k not in key: key[k] = len(pm); pm.append(vi); uv.append(VT[ti] if ti >= 0 and len(VT) else [0, 0])
            ids.append(key[k])
        for a in range(1, len(ids) - 1): tr.append([ids[0], ids[a], ids[a + 1]])
    uv = np.array(uv, np.float32).reshape(-1, 2); uv[:, 1] = 1 - uv[:, 1]
    return np.array(pm, np.int32), uv, np.array(tr, np.int32)

_WM = None
def body_weights():
    global _WM
    if _WM is None:
        b = mh.bones_sorted(); W = mh.weights_matrix(b); _WM = np.concatenate([W, np.zeros((len(W), 2), np.float32)], 1)
    return _WM

def write_prx(clo, out_path, rigid_bone=None):
    """clo: loaded mhclo. Returns dict with stats."""
    V, VT, F, FT = mh.load_proxy_obj(clo.obj)
    if len(V) != len(clo.refs): raise Exception(f'vert count mismatch {len(V)} vs {len(clo.refs)} for {clo.obj}')
    pm, uv, tr = split_mesh(V, VT, F, FT)
    W = body_weights()
    wv = (W[clo.refs] * clo.weights[:, :, None]).sum(1)
    if rigid_bone is not None: wv = np.zeros_like(wv); wv[:, rigid_bone] = 1
    ji, jw = mh.top4(wv)
    n = len(clo.refs); blob = bytearray()
    blob += struct.pack('<4sIIII', b'LSPX', 1, len(pm), len(tr), n)
    blob += clo.refs.astype(np.int32).tobytes(); blob += clo.weights.astype(np.float32).tobytes(); blob += (clo.offsets * SCALE).astype(np.float32).tobytes()
    for ax in 'xyz':
        if ax in clo.scale: a, b, d = clo.scale[ax]; blob += struct.pack('<iif', a, b, d * SCALE)
        else: blob += struct.pack('<iif', -1, -1, 0.)
    blob += pm.tobytes(); blob += uv.astype(np.float32).tobytes(); blob += tr.astype(np.int32).tobytes()
    blob += ji.astype(np.uint16).tobytes(); blob += jw.astype(np.float32).tobytes()
    dl = np.array(sorted(set(clo.delete)), np.int32); blob += struct.pack('<I', len(dl)); blob += dl.tobytes()
    open(out_path, 'wb').write(bytes(blob))
    return {'verts': len(pm), 'tris': len(tr), 'deletes': len(dl)}

def material_info(mhmat_path, out_dir, ident, maxs=1024, gray=False):
    m = mh.parse_mhmat(mhmat_path); info = {}
    def rel(k):
        v = m.get(k)
        if not v: return None
        if not os.path.exists(v):
            alt = os.path.join(os.path.dirname(mhmat_path), os.path.basename(v))
            v = alt if os.path.exists(alt) else None
        return v
    d = rel('diffuseTexture')
    if d:
        r = conv_tex(d, os.path.join(out_dir, ident + '_d'), maxs, gray=gray)
        if r: info['diffuse'], info['alpha'] = r
    nm = rel('normalmapTexture')
    if nm:
        r = conv_tex(nm, os.path.join(out_dir, ident + '_n'), min(maxs, 1024), normal=True)
        if r: info['normal'] = r[0]
    ao = rel('aomapTexture')
    if ao:
        r = conv_tex(ao, os.path.join(out_dir, ident + '_ao'), 512, keep_alpha=False)
        if r: info['ao'] = r[0]
    if m.get('diffuseColor'): info['color'] = [float(x) for x in m['diffuseColor'].split()[:3]]
    info['cull'] = m.get('backfaceCull', 'True') == 'True'
    info['transparent'] = m.get('transparent', 'False') == 'True'
    return info
