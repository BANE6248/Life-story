# MakeHuman data access: base mesh, targets, macro modifiers, rig joints, weights.
import numpy as np, os, json, functools, re
MH = '/home/claude/ext/mh/makehuman/data'
RIGS = '/home/claude/ext/mpfb2/src/mpfb/data/rigs/standard'

class Obj:
    pass

@functools.lru_cache(None)
def base():
    o = Obj(); V = []; VT = []; F = []; FT = []; FG = []; grp = None; groups = {}
    for line in open(MH + '/3dobjs/base.obj'):
        if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '): VT.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('g '): grp = line.split()[1]
        elif line.startswith('f '):
            p = line.split()[1:]; vi = []; ti = []
            for q in p:
                s = q.split('/'); vi.append(int(s[0]) - 1); ti.append(int(s[1]) - 1 if len(s) > 1 and s[1] else -1)
            F.append(vi); FT.append(ti); FG.append(grp); groups.setdefault(grp, set()).update(vi)
    o.v = np.array(V, np.float64); o.vt = np.array(VT, np.float64); o.f = F; o.ft = FT; o.fg = FG
    o.groups = {k: np.array(sorted(s)) for k, s in groups.items()}
    return o

@functools.lru_cache(None)
def target(rel):
    p = MH + '/targets/' + rel + ('' if rel.endswith('.target') else '.target')
    idx = []; d = []
    for line in open(p):
        if not line.strip() or line[0] == '#': continue
        s = line.split(); idx.append(int(s[0])); d.append([float(s[1]), float(s[2]), float(s[3])])
    return np.array(idx, np.int64), np.array(d, np.float64).reshape(-1, 3)

def has_target(rel): return os.path.exists(MH + '/targets/' + rel + '.target')

def apply(v, rel, w):
    if abs(w) < 1e-6: return
    i, d = target(rel); v[i] += d * w

def macro_factors(g, age, mus, wt):
    gender = {'female': 1 - g, 'male': g}
    if age < .5:
        young = max(0., (age - .1875) * 3.2); baby = max(0., 1 - age * 5.333); child = max(0., min(1., 5.333 * age) - young); old = 0.
    else:
        old = max(0., (age - .5) * 2); young = 1 - old; baby = child = 0.
    agef = {'baby': baby, 'child': child, 'young': young, 'old': old}
    musf = {'minmuscle': max(0., 1 - mus * 2), 'maxmuscle': max(0., (mus - .5) * 2)}; musf['averagemuscle'] = 1 - musf['minmuscle'] - musf['maxmuscle']
    wtf = {'minweight': max(0., 1 - wt * 2), 'maxweight': max(0., (wt - .5) * 2)}; wtf['averageweight'] = 1 - wtf['minweight'] - wtf['maxweight']
    return gender, agef, musf, wtf

def shape(g=0., age=.5, mus=.5, wt=.5, height=.5, prop=.5, cup=.5, firm=.5, race=(1/3, 1/3, 1/3), extra=None):
    """Full body vertex positions (MH units, decimeters) for the given macro settings + extra {target: weight}."""
    v = base().v.copy()
    gender, agef, musf, wtf = macro_factors(g, age, mus, wt)
    for gk, gw in gender.items():
        if gw < 1e-6: continue
        for ak, aw in agef.items():
            if aw < 1e-6: continue
            for mk, mw in musf.items():
                if mw < 1e-6: continue
                for wk, ww in wtf.items():
                    if ww < 1e-6: continue
                    f = gw * aw * mw * ww
                    apply(v, f'macrodetails/universal-{gk}-{ak}-{mk}-{wk}', f)
                    hmin, hmax = max(0., 1 - height * 2), max(0., height * 2 - 1)
                    if hmin: apply(v, f'macrodetails/height/{gk}-{ak}-{mk}-{wk}-minheight', f * hmin)
                    if hmax: apply(v, f'macrodetails/height/{gk}-{ak}-{mk}-{wk}-maxheight', f * hmax)
                    pu, pi = max(0., 1 - prop * 2), max(0., prop * 2 - 1)
                    if pu: apply(v, f'macrodetails/proportions/{gk}-{ak}-{mk}-{wk}-uncommonproportions', f * pu)
                    if pi: apply(v, f'macrodetails/proportions/{gk}-{ak}-{mk}-{wk}-idealproportions', f * pi)
                    cmin, cmax = max(0., 1 - cup * 2), max(0., cup * 2 - 1); fmin, fmax = max(0., 1 - firm * 2), max(0., firm * 2 - 1)
                    cups = {'mincup': cmin, 'maxcup': cmax, 'averagecup': 1 - cmin - cmax}; firms = {'minfirmness': fmin, 'maxfirmness': fmax, 'averagefirmness': 1 - fmin - fmax}
                    for ck, cw in cups.items():
                        for fk, fw in firms.items():
                            if ck == 'averagecup' and fk == 'averagefirmness': continue
                            if cw * fw < 1e-6: continue
                            rel = f'breast/{gk}-{ak}-{mk}-{wk}-{ck}-{fk}'
                            if has_target(rel): apply(v, rel, f * cw * fw)
        for ri, rk in enumerate(('african', 'asian', 'caucasian')):
            for ak, aw in agef.items():
                if aw * gw * race[ri] > 1e-6: apply(v, f'macrodetails/{rk}-{gk}-{ak}', gw * aw * race[ri])
    if extra:
        for rel, w in extra.items():
            if isinstance(rel, tuple):  # (decr, incr) pair with signed weight
                apply(v, rel[0] if w < 0 else rel[1], abs(w))
            else: apply(v, rel, w)
    return v

def age_value(years):
    return (years - 1) / 48 if years < 25 else .5 + (years - 25) / 130

# ---------- rig ----------
@functools.lru_cache(None)
def rig():
    r = json.load(open(RIGS + '/rig.game_engine.json'))
    w = json.load(open(RIGS + '/weights.game_engine.json'))['weights']
    return r, w

BONE_ORDER = None
def bones_sorted():
    r, _ = rig(); out = []; seen = set()
    def add(b):
        if b in seen: return
        p = r[b]['parent']
        if p: add(p)
        seen.add(b); out.append(b)
    for b in sorted(r): add(b)
    return out

def joint_pos(v, spec):
    if spec['strategy'] == 'CUBE': return v[base().groups[spec['cube_name']]].mean(0)
    if spec['strategy'] == 'MEAN': return v[spec['vertex_indices']].mean(0)
    if spec['strategy'] == 'VERTEX': return v[spec['vertex_index']]
    raise Exception(spec)

def joints(v):
    r, _ = rig(); out = {}
    for b, d in r.items(): out[b] = (joint_pos(v, d['head']), joint_pos(v, d['tail']))
    return out

def weights_matrix(bones):
    """dense (nverts, nbones) weight matrix"""
    _, w = rig(); n = len(base().v); M = np.zeros((n, len(bones)), np.float32); bi = {b: i for i, b in enumerate(bones)}
    for b, lst in w.items():
        for vi, ww in lst: M[vi, bi[b]] += ww
    s = M.sum(1, keepdims=True); s[s == 0] = 1; return M / s

def top4(M):
    idx = np.argsort(-M, 1)[:, :4]; wt = np.take_along_axis(M, idx, 1); s = wt.sum(1, keepdims=True); s[s == 0] = 1
    return idx.astype(np.uint16), (wt / s).astype(np.float32)

# ---------- proxies (.mhclo) ----------
def load_mhclo(path):
    d = os.path.dirname(path); o = Obj(); o.refs = []; o.weights = []; o.offsets = []; o.scale = {}; o.delete = []; o.meta = {}; o.obj = None; o.material = None
    mode = None; z_depth = None
    for line in open(path, encoding='utf-8', errors='ignore'):
        s = line.strip()
        if not s or s.startswith('#'):
            if s.startswith('#') and ':' in s: pass
            continue
        t = s.split()
        key = t[0]
        if key.lower() in ('x_scale', 'y_scale', 'z_scale'): key = key.lower()
        if key == 'verts': mode = 'verts'; continue
        if key == 'delete_verts': mode = 'del'; continue
        if mode == 'verts' and (re.match(r'^-?\d', key)):
            nums = t
            if len(nums) == 1: o.refs.append([int(nums[0])] * 3); o.weights.append([1., 0., 0.]); o.offsets.append([0., 0., 0.])
            else: o.refs.append([int(x) for x in nums[0:3]]); o.weights.append([float(x) for x in nums[3:6]]); o.offsets.append([float(x) for x in nums[6:9]])
            continue
        if mode == 'del' and re.match(r'^\d', key):
            toks = ' '.join(t).replace('-', ' - ').split(); k = 0
            while k < len(toks):
                if k + 2 < len(toks) and toks[k + 1] == '-': o.delete.extend(range(int(toks[k]), int(toks[k + 2]) + 1)); k += 3
                elif toks[k] == '-': k += 1
                else: o.delete.append(int(toks[k])); k += 1
            continue
        if key == 'obj_file': o.obj = os.path.join(d, t[1])
        elif key == 'material': o.material = os.path.join(d, t[1])
        elif key in ('x_scale', 'y_scale', 'z_scale'): o.scale[key[0]] = (int(t[1]), int(t[2]), float(t[3]))
        elif key == 'z_depth': o.meta['z_depth'] = int(t[1])
        elif key in ('name', 'uuid', 'author', 'license', 'tag'): o.meta.setdefault(key, []).append(' '.join(t[1:]))
    o.refs = np.array(o.refs, np.int64); o.weights = np.array(o.weights, np.float64); o.offsets = np.array(o.offsets, np.float64)
    if o.obj is None:
        cand = [f for f in os.listdir(d) if f.endswith('.obj')]; o.obj = os.path.join(d, cand[0]) if cand else None
    return o

def load_proxy_obj(path):
    V = []; VT = []; F = []; FT = []
    for line in open(path, encoding='utf-8', errors='ignore'):
        if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '): VT.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('f '):
            vi = []; ti = []
            for q in line.split()[1:]:
                s = q.split('/'); vi.append(int(s[0]) - 1); ti.append(int(s[1]) - 1 if len(s) > 1 and s[1] else -1)
            F.append(vi); FT.append(ti)
    return np.array(V), np.array(VT) if VT else np.zeros((0, 2)), F, FT

def fit_proxy(p, v, ref_v=None):
    """positions of proxy verts on body v (MH units). Offsets scaled by body scale refs like MakeHuman."""
    if ref_v is None: ref_v = base().v
    sc = np.ones(3)
    for ax, k in (('x', 0), ('y', 1), ('z', 2)):
        if ax in p.scale:
            a, b, dist = p.scale[ax]; sc[k] = abs(v[a][k] - v[b][k]) / dist if dist else 1
    pos = (v[p.refs] * p.weights[:, :, None]).sum(1) + p.offsets * sc
    return pos

def parse_mhmat(path):
    m = {}
    if not path or not os.path.exists(path): return m
    d = os.path.dirname(path)
    for line in open(path, encoding='utf-8', errors='ignore'):
        t = line.strip().split(None, 1)
        if len(t) < 2 or t[0].startswith('#'): continue
        k, val = t
        if k.endswith('Texture'): val = os.path.normpath(os.path.join(d, val)) if not os.path.isabs(val) else val
        m[k] = val
    return m
