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

def eye_makeup(G, A, S):
    """Eyeshadow and eyeliner drawn from the eye openings (dark areas of the skin texture near the liner
    field). In this UV layout the face lies on its side: brows toward -u, mouth toward +u, so the upper
    lash line is each opening's -u edge."""
    from scipy.ndimage import label
    sk = np.array(Image.open(OUT + '/skin_f.jpg').convert('L').resize((S, S))).astype(float)
    ys, xs = np.where(A > .3); x0, x1, y0, y1 = xs.min() - 20, xs.max() + 20, ys.min() - 40, ys.max() + 40
    lab, n = label(sk[y0:y1, x0:x1] < 110)
    comps = sorted(((lab == i).sum(), i) for i in range(1, n + 1))[-2:]
    yy, xx = np.mgrid[0:S, 0:S].astype(float); shadow = np.zeros((S, S)); liner = np.zeros((S, S))
    mid = np.mean([np.where(lab == i)[0].mean() for _, i in comps]) + y0   # between the eyes (nose)
    for _, i in comps:
        ey, ex = np.where(lab == i); ey = ey + y0; ex = ex + x0
        ya, yb = ey.min(), ey.max(); cy = (ya + yb) / 2; hy = (yb - ya) / 2
        rows = np.arange(ya, yb + 1); top = np.array([ex[ey == r].min() if (ey == r).any() else np.nan for r in rows])
        ok = ~np.isnan(top); rows = rows[ok]; top = top[ok]
        top = np.convolve(np.pad(top, 3, mode='edge'), np.ones(7) / 7, mode='valid')   # smooth the pixel-stepped edge
        topmap = np.full(S, np.nan); topmap[rows] = top
        outer = ya if ya < mid else yb; sgn = -1 if outer == ya else 1
        # liner: thin band along the upper lash line, thicker toward the outer corner, plus a short wing
        for r, t in zip(rows, top):
            k = (r - cy) / hy * sgn                 # -1 inner corner .. +1 outer corner
            w = 1.2 + 1.6 * np.clip((k + .3) / 1.3, 0, 1)
            band = np.clip(1 - np.abs(xx[r] - (t + 1.0 - w * .35)) / w, 0, 1)
            liner[r] = np.maximum(liner[r], band * np.clip((k + 1.05) * 3, 0, 1))
        for j in range(1, 7):                       # wing: out past the corner and up toward the brow
            r = int(outer + sgn * j); t = top[0 if outer == ya else -1] + 1.0 - j * .9; w = 2.4 - j * .3
            liner[r] = np.maximum(liner[r], np.clip(1 - np.abs(xx[r] - t) / w, 0, 1))
        # shadow: from the lash line up toward the brow, across the whole lid
        tmean = top.mean(); ex_ = tmean - 2.5; rx = 6.5; ry = hy * 1.2 + 3
        d = ((xx - ex_) / rx) ** 2 + ((yy - cy - sgn * 2) / ry) ** 2
        edge = np.where(np.isnan(topmap), tmean, topmap)[:, None]      # follow the lash line row by row
        e = np.clip((1.3 - d) / .8, 0, 1) ** 1.3 * np.clip((edge + 3.0 - xx) / 2.5, 0, 1)
        shadow = np.maximum(shadow, e)
    return gaussian_filter(shadow, 2.5), gaussian_filter(liner, .6)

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
    # the lid/liner fields come out faint after interpolation + blur: rescale so full makeup reads clearly
    Gc = np.clip(Gc / max(np.percentile(Gc[Gc > .02], 98), 1e-3), 0, 1) ** .7
    A = np.clip(A / max(np.percentile(A[A > .02], 95), 1e-3), 0, 1) ** .6
    Gc, A = eye_makeup(Gc, A, S)
    img = np.stack([R, Gc, Bc, A], 2)
    out = OUT + '/makeup_mask.png'; Image.fromarray((img * 255).astype(np.uint8), 'RGBA').save(out); proxy.write_import(out)
    # data texture: alpha is the liner channel, not transparency. Lossless, and no alpha-border fix
    # (which would overwrite RGB wherever alpha is 0, i.e. almost the whole mask)
    t = open(out + '.import').read().replace('compress/mode=1', 'compress/mode=0').replace('fix_alpha_border=true', 'fix_alpha_border=false')
    open(out + '.import', 'w').write(t)
    for k, ch in zip('RGBA', [R, Gc, Bc, A]): pass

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
    if sys.argv[1:] == ['makeup']: makeup_mask(); sys.exit()
    skin_detail(SYS + '/skins/young_caucasian_female/young_lightskinned_female_diffuse.png', 'f')
    for g, src in [('m', 'young_caucasian_male'), ('f_old', 'old_caucasian_female'), ('m_old', 'old_caucasian_male')]:
        fs = glob.glob(SYS + f'/skins/{src}/*diffuse*.png') or glob.glob(SYS + f'/skins/{src}/*.png')
        if fs: skin_detail(fs[0], g)
    makeup_mask(); pores(); eyes(); brows()
