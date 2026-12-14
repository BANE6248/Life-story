# Static, painterly title backdrop from a game render.
#   1. render:  cd game && RES=2316x1080 tests/gshot.sh tbg.png bgshot yaw=150 wait=10
#   2. style:   python3 tools/pipeline/title_bg.py game/tests/tbg.png
# Writes game/assets/ui/title_bg.jpg (+ .import). The title screen shows it instead of a live 3D scene.
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'game', 'assets', 'ui', 'title_bg.jpg')

def kuwahara(img, r):
    """Kuwahara filter: each pixel takes the mean colour of the least-varied of its four (r+1)^2 corner
    quadrants -> flat, painted-looking strokes that keep edges."""
    lum = img @ np.array([.299, .587, .114])
    k = r + 1; h = r // 2
    mean = np.stack([uniform_filter(img[..., c], k) for c in range(3)], -1)
    ml = uniform_filter(lum, k); var = uniform_filter(lum * lum, k) - ml * ml
    best = bestv = None
    for oy in (-h, h):
        for ox in (-h, h):
            # value of the window centred at p + (oy, ox):  np.roll(a, s)[p] == a[p - s]
            mv = np.roll(var, (-oy, -ox), (0, 1)); mm = np.roll(mean, (-oy, -ox), (0, 1))
            if best is None: best = mm.copy(); bestv = mv.copy()
            else:
                sel = mv < bestv; best[sel] = mm[sel]; bestv[sel] = mv[sel]
    return best

def main(src):
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
    H, W = im.shape[:2]
    p = kuwahara(im, 6)
    p = kuwahara(p, 3)                                   # second, finer pass smooths stroke edges
    # pastel grade: lift shadows, soften contrast, warm pink cast, a touch less saturation
    lum = p @ np.array([.299, .587, .114])
    p = p * .82 + .14
    p = p * .9 + lum[..., None] * .1
    p = p * np.array([1.04, .97, 1.0]) + np.array([.02, 0, .015])
    # soft light bloom from the brightest areas
    glow = gaussian_filter(np.clip(lum - .6, 0, 1), 18)[..., None]
    p = p + glow * np.array([.35, .28, .25])
    # vignette and fine paper grain
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - W * .58) / W) ** 2 + ((yy - H * .5) / H) ** 2)
    p = p * (1 - np.clip(d - .35, 0, 1)[..., None] * .55)
    rng = np.random.default_rng(7)
    grain = gaussian_filter(rng.standard_normal((H, W)), .7)[..., None] * .012
    p = np.clip(p + grain, 0, 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray((p * 255).astype(np.uint8)).save(OUT, quality=88, optimize=True)
    open(OUT + '.import', 'w').write('''[remap]

importer="texture"
type="CompressedTexture2D"

[deps]

source_file="res://assets/ui/title_bg.jpg"

[params]

compress/mode=1
compress/lossy_quality=0.85
mipmaps/generate=false
detect_3d/compress_to=0
''')
    print('wrote', os.path.normpath(OUT), os.path.getsize(OUT) // 1024, 'KB')

if __name__ == '__main__':
    main(sys.argv[1])
