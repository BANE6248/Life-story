# Build the animation library from CMU mocap (retargeted) + a few authored static poses.
import numpy as np, sys, os, json
from scipy.spatial.transform import Rotation as Rot
import retarget as R

# name: (cmu clip, start s, end s, mode)  mode: 'loop' auto-loop search, 'cycle' locomotion cycle, 'once', 'hold:<t>' static frame, 'rev' reversed
SPECS = {
    'idle': ('137_28', 0.5, None, 'loop'), 'idle2': ('137_23', 0.5, None, 'loop'), 'bored': ('86_09', 2, 10, 'loop'), 'look': ('86_11', 2, 10, 'loop'),
    'walk': ('35_01', 0.5, None, 'cycle'), 'walk2': ('81_03', 0.5, None, 'cycle'), 'run': ('09_01', 0.2, None, 'cycle'), 'jog': ('16_35', 0.5, None, 'cycle'),
    'talk': ('18_08', 1.0, 14.0, 'loop'), 'talk2': ('19_08', 1.0, 14.0, 'loop'), 'angry': ('18_10', 1.0, 10.0, 'loop'),
    'laugh': ('79_70', 0.5, None, 'loop'), 'happy': ('79_69', 0.5, None, 'loop'), 'sad': ('79_71', 0.5, None, 'loop'), 'cry': ('79_72', 0.5, None, 'loop'),
    'scared': ('79_73', 0.5, None, 'loop'), 'upset': ('79_74', 0.5, None, 'loop'), 'cheer': ('80_43', 0.5, None, 'loop'),
    'wave': ('13_26', 2.0, 8.0, 'loop'), 'drink': ('79_38', 0.5, None, 'loop'), 'coffee': ('79_41', 0.5, None, 'loop'),
    'eat': ('79_12', 0.5, None, 'loop'), 'eat2': ('80_24', 0.5, None, 'loop'), 'phone': ('79_36', 0.5, None, 'loop'), 'dial': ('79_37', 0.5, None, 'loop'),
    'type': ('79_85', 0.5, None, 'loop'), 'piano': ('79_19', 0.5, None, 'loop'), 'violin': ('79_17', 0.5, None, 'loop'), 'drums': ('79_18', 0.5, None, 'loop'),
    'tv': ('79_75', 0.5, None, 'loop'), 'paint': ('79_43', 0.5, None, 'loop'), 'sweep': ('79_55', 0.5, None, 'loop'), 'vacuum': ('79_77', 0.5, None, 'loop'),
    'clean': ('79_44', 0.5, None, 'loop'), 'mop': ('14_13', 0.5, None, 'loop'), 'wash': ('79_90', 0.5, None, 'loop'),
    'cook': ('79_10', 0.5, None, 'loop'), 'counter': ('79_09', 0.5, None, 'loop'), 'mix': ('79_13', 0.5, None, 'loop'),
    'brush_teeth': ('79_81', 0.5, None, 'loop'), 'mirror': ('79_84', 0.5, None, 'loop'), 'shave': ('79_83', 0.5, None, 'loop'),
    'jumping_jacks': ('13_29', 1.0, 9.0, 'loop'), 'lift': ('79_93', 0.5, None, 'loop'), 'flex': ('79_94', 0.5, None, 'loop'), 'punch': ('79_08', 0.5, None, 'loop'),
    'fight': ('80_10', 0.5, None, 'loop'), 'stretch': ('42_01', 1.0, None, 'loop'), 'yoga': ('12_04', 1.0, None, 'loop'),
    'dance': ('60_01', 2.0, 20.0, 'loop'), 'dance2': ('55_02', 1.0, None, 'loop'), 'dance3': ('05_02', 1.0, None, 'loop'), 'dance4': ('60_05', 2.0, 20.0, 'loop'),
    'moonwalk': ('90_32', 0.5, None, 'loop'), 'garden': ('79_27', 0.5, None, 'loop'), 'plant': ('79_26', 0.5, None, 'loop'), 'rake': ('79_87', 0.5, None, 'loop'),
    'dig': ('79_04', 0.5, None, 'loop'), 'fish': ('79_34', 0.5, None, 'loop'), 'chalkboard': ('79_31', 0.5, None, 'loop'), 'sew': ('79_05', 0.5, None, 'loop'),
    'hold_baby': ('79_89', 0.5, None, 'loop'), 'push_swing': ('79_30', 0.5, None, 'loop'), 'handshake': ('79_06', 0.5, None, 'once'),
    'swim': ('79_02', 0.5, None, 'loop'), 'chop_wood': ('79_01', 0.5, None, 'loop'), 'bow': ('111_02', 0.0, None, 'once'), 'curtsey': ('111_04', 0.0, None, 'once'),
    'crawl': ('111_03', 0.5, None, 'loop'), 'sneak': ('77_34', 0.5, None, 'loop'), 'yawn': ('56_02', 0.0, None, 'once'), 'pickup': ('69_70', 0.0, None, 'once'),
    'stand_up': ('111_09', 0.0, None, 'once'), 'sit_down': ('111_09', 0.0, None, 'rev'), 'get_up_floor': ('111_06', 0.0, None, 'once'), 'lay_down': ('111_12', 0.0, None, 'once'),
    'sit': ('111_09', 0.0, None, 'hold:0.2'), 'sit_idle': ('86_15', 0.5, None, 'loop'), 'think': ('13_04', 1.0, None, 'loop'), 'lie': ('111_12', 0.0, None, 'hold:-0.3'),
}

# Standing clips that must keep facing forward (CAS, portraits, idling in the world):
# their body turn is re-centred on 0 and damped to a gentle sway.
FACE_FWD = {'idle': .2, 'idle2': .2, 'bored': .3, 'look': .4, 'talk': .5, 'talk2': .5, 'angry': .5}

def face_forward(c, keep):
    q = Rot.from_quat(c['rot']['pelvis']); f = q.apply([0, 0, 1]); yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
    tgt = (yaw - np.angle(np.exp(1j * yaw).mean())) * keep
    corr = Rot.from_rotvec(np.outer(tgt - yaw, [0, 1, 0]))
    c['rot']['pelvis'] = (corr * q).as_quat()
    d = c['pos'] - c['rest_pel']; d[:, 1] = 0; c['pos'] = c['pos'] - d + corr.apply(d)
    # turn the head and neck back toward the camera too (twist about the bone's up axis)
    for b in ('neck_01', 'head'):
        if b not in c['rot']: continue
        q = c['rot'][b] * np.sign(c['rot'][b][:, 3:4] + 1e-9)
        tw = 2 * np.arctan2(q[:, 1], q[:, 3])
        t = (tw - np.angle(np.exp(1j * tw).mean())) * keep
        c['rot'][b] = (Rot.from_rotvec(np.outer(t - tw, [0, 1, 0])) * Rot.from_quat(q)).as_quat()
    return c

def pose_feat(c):
    keys = sorted(c['rot']); Q = np.stack([c['rot'][k] for k in keys], 1)  # n,B,4
    Q = Q * np.sign(Q[:, :, 3:4] + 1e-9); return Q.reshape(len(Q), -1)

def best_loop(c, minlen=2.0, maxlen=8.0):
    F = pose_feat(c); n = len(F); fps = c['fps']; V = np.vstack([F[1:] - F[:-1], F[-1:] - F[-2:-1]])
    best = None
    for i in range(0, n):
        for j in range(i + int(minlen * fps), min(n, i + int(maxlen * fps))):
            d = np.linalg.norm(F[i] - F[j]) + 3 * np.linalg.norm(V[i] - V[j]) - .02 * (j - i) / fps
            if best is None or d < best[0]: best = (d, i, j)
    return best

def cut(c, i, j, loop):
    out = dict(c); out['rot'] = {k: v[i:j + 1].copy() for k, v in c['rot'].items()}; out['pos'] = c['pos'][i:j + 1].copy(); out['length'] = (j - i) / c['fps']; out['loop'] = loop
    if loop:  # remove drift and blend seam
        n = j - i + 1; t = np.linspace(0, 1, n)[:, None]
        for k in (0, 2): out['pos'][:, k] -= (out['pos'][-1, k] - out['pos'][0, k]) * t[:, 0]
        out['pos'][:, 1] += (out['pos'][0, 1] - out['pos'][-1, 1]) * t[:, 0]
        for b, q in out['rot'].items():
            q = q * np.sign((q * q[0]).sum(1, keepdims=True) + 1e-9)
            err = Rot.from_quat(q[0]) * Rot.from_quat(q[-1]).inv()  # rotation taking last -> first
            rv = err.as_rotvec()
            out['rot'][b] = (Rot.from_rotvec(rv[None, :] * t) * Rot.from_quat(q)).as_quat()
    return out

def build(name, spec):
    code, a, b, mode = spec
    path = R.bvh_path(code)
    if not os.path.exists(path): print('MISSING', code); return
    c = R.retarget(path, start=a, end=b, name=name, loop=False, inplace=True)
    n = len(c['pos'])
    if mode == 'cycle':
        bl = best_loop(c, 0.8, 1.6); _, i, j = bl; c = cut(c, i, j, True)
    elif mode == 'loop':
        bl = best_loop(c, 2.5 if n / c['fps'] > 4 else 1.2, min(10., n / c['fps'] - .2)); _, i, j = bl; c = cut(c, i, j, True)
    elif mode.startswith('hold'):
        t = float(mode.split(':')[1]); k = int(t * c['fps']) if t >= 0 else n + int(t * c['fps'])
        c = cut(c, k, k + 1, True); c['length'] = 1.0
    elif mode == 'rev':
        c['rot'] = {k: v[::-1].copy() for k, v in c['rot'].items()}; c['pos'] = c['pos'][::-1].copy()
    if mode != 'cycle' and mode not in ('loop',) and not mode.startswith('hold'):
        c['pos'][:, 0] -= c['pos'][0, 0] - c['rest_pel'][0]; c['pos'][:, 2] -= c['pos'][0, 2] - c['rest_pel'][2]
    if name in FACE_FWD: c = face_forward(c, FACE_FWD[name])
    if mode in ('loop', 'cycle') or mode.startswith('hold'):  # keep the body centred on the sim's spot
        for k in (0, 2): c['pos'][:, k] -= c['pos'][:, k].mean() - c['rest_pel'][k]
    R.save_tres(c)
    print(f'{name:14s} {code:7s} {c["length"]:.2f}s loop={c["loop"]}')

if __name__ == '__main__':
    names = sys.argv[1:] or list(SPECS)
    for n in names:
        try: build(n, SPECS[n])
        except Exception as e: print('ERR', n, e)
