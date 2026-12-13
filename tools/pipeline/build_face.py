# Skin detail textures, makeup masks, pore normal map, eye/brow/lash textures.
import sys
import numpy as np, os, glob
from PIL import Image, ImageFilter
from scipy.interpolate import griddata
from scipy.ndimage import gaussian_filter
import mh, proxy
SYS = '/home/claude/ext/mhsys'
OUT = '/home/claude/ls/assets/chars'
os.makedirs(OUT + '/eyes', exist_ok=True); os.makedirs(OUT + '/brows', exist_ok=True); os.makedirs(OUT + '/lashes', exist_ok=True)

def skin_detail(src, name, size=2048):
    im = Image.open(src).convert('RGB')
    if max(im.size) > size: im = im.resize((size, size), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255.
    # mean colour over skin pixels (ignore near-black background)
    m = a[(a.sum(2) > .3)].mean(0)
    d = np.clip(a / m * .5, 0, 1)
    out = OUT + f'/skin_{name}.jpg'; Image.fromarray((d * 255).astype(np.uint8)).save(out, quality=92); proxy.write_import(out)
    print('skin', name, m)

def uv_field(vals, size=1024, blur=6):
    B = mh.base(); pts = []; vv = []
    for fi, g in enumerate(B.fg):
        if g != 'body': continue
        for vi, ti in zip(B.f[fi], B.ft[fi]): pts.append(B.vt[ti]); vv.append(vals[vi])
    pts = np.array(pts); vv = np.array(vv)
    sel = vv > 1e-4
    # include zero points only nearby to bound interpolation (sample sparsely)
    zs = np.where(~sel)[0][::3]; P = np.concatenate([pts[sel], pts[zs]]); V = np.concatenate([vv[sel], vv[zs]])
    gx, gy = np.meshgrid((np.arange(size) + .5) / size, 1 - (np.arange(size) + .5) / size)
    f = griddata(P, V, (gx, gy), method='linear', fill_value=0)
    if blur: f = gaussian_filter(f, blur)
    return np.clip(f, 0, 1)

def tmag(rels):
    n = len(mh.base().v); m = np.zeros(n)
    for r in rels:
        i, d = mh.target(r); m[i] += np.linalg.norm(d, axis=1)
    return m

def norm(m, p=99.5):
    v = np.percentile(m[m > 0], p) if (m > 0).any() else 1; return np.clip(m / v, 0, 1)

def makeup_mask():
    EU = 'expression/units/caucasian/'
    lips = norm(tmag(['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr']), 90) ** .6
    B = mh.base(); v = B.v
    # restrict lips to the red lip area: near mouth line, inside lip contour
    lid = norm(tmag([EU + 'eye-left-closure', EU + 'eye-right-closure']), 97)
    brow = norm(tmag([EU + 'eyebrows-left-up', EU + 'eyebrows-right-up']), 97)
    shadow = np.clip(lid * 1.4 - brow * .6, 0, 1) ** .8
    cheek = norm(tmag(['cheek/l-cheek-volume-incr', 'cheek/r-cheek-volume-incr']), 95) ** 1.3
    liner = np.clip((lid - .55) * 2.5, 0, 1)
    S = 1024
    R = uv_field(lips, S, 2.5); R = np.clip((R - .35) * 2.6, 0, 1)
    Gc = uv_field(shadow, S, 5); Bc = uv_field(cheek, S, 10); A = uv_field(liner, S, 1.5)
    img = np.stack([R, Gc, Bc, A], 2)
    out = OUT + '/makeup_mask.png'; Image.fromarray((img * 255).astype(np.uint8), 'RGBA').save(out); proxy.write_import(out)
    for k, ch in zip('RGBA', [R, Gc, Bc, A]): Image.fromarray((ch * 255).astype(np.uint8)).save(f'/home/claude/pipe/dbg_mask_{k}.png')

def pores():
    S = 512; rng = np.random.default_rng(3)
    h = gaussian_filter(rng.standard_normal((S, S)), 1.0, mode='wrap') * .6 + gaussian_filter(rng.standard_normal((S, S)), 3, mode='wrap') * 1.5
    pts = rng.integers(0, S, (9000, 2)); hh = np.zeros((S, S)); hh[pts[:, 0], pts[:, 1]] = -1; h += gaussian_filter(hh, .9, mode='wrap') * 6
    gy, gx = np.gradient(h); n = np.stack([-gx * 2, -gy * 2, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    out = OUT + '/pores_n.png'; Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(out); proxy.write_import(out, normal=True)

def eye_fix(im, nm):
    # MakeHuman eye textures have pinkish, veined whites and a red-brown 'brown' iris: whiten the sclera,
    # and pull brown irises toward a natural warm brown.
    a = np.asarray(im).astype(np.float32) / 255; rgb = a[..., :3]
    hsv = np.asarray(Image.fromarray((rgb * 255).astype(np.uint8)).convert('HSV')).astype(np.float32) / 255
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    sclera = (v > .5) & (s < .4)
    s = np.where(sclera, s * .3, s); v = np.where(sclera, np.minimum(1, v * 1.06), v)
    if nm.startswith('brown'):
        iris = (~sclera) & (s > .25) & ((h < .08) | (h > .95))
        h = np.where(iris, (h + .045) % 1.0, h); s = np.where(iris, s * .85, s)
    out = np.asarray(Image.fromarray((np.stack([h, s, v], -1) * 255).astype(np.uint8), 'HSV').convert('RGB')).astype(np.float32) / 255
    return Image.fromarray((np.concatenate([out, a[..., 3:]], -1) * 255).astype(np.uint8), 'RGBA')

def eyes():
    for f in glob.glob(SYS + '/eyes/materials/*_eye.png'):
        nm = os.path.basename(f).replace('_eye.png', ''); im = eye_fix(Image.open(f).convert('RGBA'), nm); im.save(OUT + f'/eyes/{nm}.png'); proxy.write_import(OUT + f'/eyes/{nm}.png')

def brows():
    for d in sorted(glob.glob(SYS + '/eyebrows/eyebrow*')):
        nm = os.path.basename(d); proxy.conv_tex(d + f'/{nm}.png', OUT + f'/brows/{nm}', 512, gray=True)
    for d in sorted(glob.glob(SYS + '/eyelashes/eyelashes*')):
        nm = os.path.basename(d); proxy.conv_tex(d + f'/{nm}.png', OUT + f'/lashes/{nm}', 512)

if __name__ == '__main__':
    if sys.argv[1:] == ['eyes']: eyes(); sys.exit()
    skin_detail(SYS + '/skins/young_caucasian_female/young_lightskinned_female_diffuse.png', 'f')
    for g, src in [('m', 'young_caucasian_male'), ('f_old', 'old_caucasian_female'), ('m_old', 'old_caucasian_male')]:
        fs = glob.glob(SYS + f'/skins/{src}/*diffuse*.png') or glob.glob(SYS + f'/skins/{src}/*.png')
        if fs: skin_detail(fs[0], g)
    makeup_mask(); pores(); eyes(); brows()
