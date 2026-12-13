# Build body glb (skeleton + skinned body with morphs + eyes/brows/lashes/teeth/tongue) and runtime fit data.
import numpy as np, json, struct, os, sys
import mh, glb as G
SYS = '/home/claude/ext/mhsys'
OUT = '/home/claude/ls/assets/chars'
os.makedirs(OUT, exist_ok=True)
SCALE = .1

def tgt2(a, b=None):  # left/right pair helper
    d = {a: 1.}
    if b: d[b] = 1.
    return d

FACE = [
    ('headWide', {'head/head-scale-horiz-incr': 1}), ('headLong', {'head/head-scale-vert-incr': 1}), ('headRound', {'head/head-round': 1}), ('headSquare', {'head/head-square': 1}),
    ('headHeart', {'head/head-invertedtriangular': 1}), ('jaw', {'chin/chin-width-incr': 1}), ('chin', {'chin/chin-prominent-incr': 1}), ('chinHeight', {'chin/chin-height-incr': 1}),
    ('cheekbones', tgt2('cheek/l-cheek-bones-incr', 'cheek/r-cheek-bones-incr')), ('cheeks', tgt2('cheek/l-cheek-volume-incr', 'cheek/r-cheek-volume-incr')),
    ('noseWide', {'nose/nose-scale-horiz-incr': 1}), ('noseLong', {'nose/nose-scale-vert-incr': 1}), ('noseTip', {'nose/nose-point-width-incr': 1}), ('noseUp', {'nose/nose-point-up': 1}),
    ('noseHump', {'nose/nose-hump-incr': 1}), ('noseNarrow', {'nose/nose-nostrils-width-decr': 1, 'nose/nose-width1-decr': 1}),
    ('lips', {'mouth/mouth-upperlip-volume-incr': 1, 'mouth/mouth-lowerlip-volume-incr': 1}), ('lipUpper', {'mouth/mouth-upperlip-height-incr': 1}), ('mouthWide', {'mouth/mouth-scale-horiz-incr': 1}),
    ('cupidsbow', {'mouth/mouth-cupidsbow-incr': 1}), ('mouthUp', {'mouth/mouth-angles-up': 1}),
    ('eyesBig', tgt2('eyes/l-eye-scale-incr', 'eyes/r-eye-scale-incr')), ('eyeTilt', tgt2('eyes/l-eye-eyefold-angle-up', 'eyes/r-eye-eyefold-angle-up')),
    ('eyesApart', tgt2('eyes/l-eye-trans-out', 'eyes/r-eye-trans-out')), ('eyesOpen', tgt2('eyes/l-eye-height2-incr', 'eyes/r-eye-height2-incr')), ('epicanthus', tgt2('eyes/l-eye-epicanthus-in', 'eyes/r-eye-epicanthus-in')),
    ('browHigh', {'eyebrows/eyebrows-trans-up': 1}), ('browAngle', {'eyebrows/eyebrows-angle-up': 1}),
    ('earsBig', tgt2('ears/l-ear-scale-incr', 'ears/r-ear-scale-incr')), ('earsPointed', tgt2('ears/l-ear-shape-pointed', 'ears/r-ear-shape-pointed')),
    ('foreheadHigh', {'forehead/forehead-scale-vert-incr': 1}), ('neckThick', {'neck/neck-scale-horiz-incr': 1, 'neck/neck-scale-depth-incr': 1}),
]
EU = 'expression/units/caucasian/'
EXPR = [
    ('blink', tgt2(EU + 'eye-left-closure', EU + 'eye-right-closure')), ('blinkL', {EU + 'eye-left-closure': 1}), ('blinkR', {EU + 'eye-right-closure': 1}),
    ('smile', {EU + 'mouth-corner-puller': 1}), ('frown', {EU + 'mouth-depression': 1}), ('open', {EU + 'mouth-open': 1}), ('pucker', {EU + 'mouth-pursing': 1}),
    ('browsUp', tgt2(EU + 'eyebrows-left-up', EU + 'eyebrows-right-up')), ('browsDown', tgt2(EU + 'eyebrows-left-down', EU + 'eyebrows-right-down')),
    ('browsSad', tgt2(EU + 'eyebrows-left-inner-up', EU + 'eyebrows-right-inner-up')), ('squint', tgt2(EU + 'eye-left-slit', EU + 'eye-right-slit')),
    ('sneer', tgt2(EU + 'nose-left-elevation', EU + 'nose-right-elevation')), ('wide', tgt2(EU + 'eye-left-opened-up', EU + 'eye-right-opened-up')),
    ('lipsPart', {EU + 'mouth-parling': 1}), ('mouthStretch', {EU + 'mouth-retraction': 1}),
]
BODY = [('fat', dict(wt=1.)), ('thin', dict(wt=0.)), ('muscle', dict(mus=1.)), ('lean', dict(mus=0.)), ('bust', dict(cup=1.)), ('bustSmall', dict(cup=0.)), ('firm', dict(firm=1.)),
        ('hips', {'hip/hip-scale-horiz-incr': 1}), ('butt', {'buttocks/buttocks-volume-incr': 1}), ('belly', {'stomach/stomach-pregnant-incr': 1}), ('tummy', {'stomach/stomach-tone-decr': 1}),
        ('shoulders', {'torso/torso-scale-horiz-incr': 1}), ('vshape', {'torso/torso-vshape-incr': 1}), ('legsLong', {'macro': dict(prop=1.)}), ('tall', dict(height=1.)), ('short', dict(height=0.))]

GROUPS = {
    'adult': dict(age=.5, morphs=['male', 'teen', 'elder', 'african', 'asian', 'caucasian'], body=True, face=True, expr=True),
    'child': dict(age=mh.age_value(8), morphs=['male', 'african', 'asian', 'caucasian'], body=['fat', 'thin', 'muscle', 'lean', 'belly', 'tall', 'short'], face=True, expr=True),
    'baby': dict(age=0., morphs=['male', 'african', 'asian', 'caucasian'], body=['fat', 'thin'], face=False, expr=['blink', 'smile', 'frown', 'open', 'browsSad', 'browsUp']),
}

def build(grp):
    cfg = GROUPS[grp]; age = cfg['age']; B = mh.base()
    base = mh.shape(g=0., age=age)
    morphs = []  # (name, positions)
    for m in cfg['morphs']:
        if m == 'male': morphs.append((m, mh.shape(g=1., age=age)))
        elif m == 'teen': morphs.append((m, mh.shape(g=0., age=mh.age_value(15))))
        elif m == 'elder': morphs.append((m, mh.shape(g=0., age=mh.age_value(78))))
        elif m in ('african', 'asian', 'caucasian'):
            r = {'african': (1, 0, 0), 'asian': (0, 1, 0), 'caucasian': (0, 0, 1)}[m]; morphs.append((m, mh.shape(g=0., age=age, race=r)))
    bl = BODY if cfg['body'] is True else [b for b in BODY if b[0] in cfg['body']]
    male_base = mh.shape(g=1., age=age)
    for name, spec in bl:
        if grp != 'adult' and name in ('bust', 'bustSmall', 'firm'): continue
        if 'macro' in spec: spec = spec['macro']
        if all(k in ('wt', 'mus', 'cup', 'firm', 'height', 'prop') for k in spec):
            morphs.append((name, mh.shape(g=0., age=age, **spec)))
            if name not in ('bust', 'bustSmall', 'firm'): morphs.append((name + '_m', base + (mh.shape(g=1., age=age, **spec) - male_base)))
        else: morphs.append((name, mh.shape(g=0., age=age, extra=spec)))
    if cfg['face']:
        for name, spec in FACE: morphs.append((name, mh.shape(g=0., age=age, extra=spec)))
    el = EXPR if cfg['expr'] is True else [e for e in EXPR if e[0] in cfg['expr']]
    for name, spec in el: morphs.append((name, base + (mh.shape(g=0., age=.5, extra=spec) - mh.shape(g=0., age=.5)) * (1 if age >= .5 else .8)))
    names = [m[0] for m in morphs]; print(grp, len(names), 'morphs')
    J0 = mh.joints(base); ground = J0['Root'][0].copy()
    def W(v): return (v - ground) * SCALE  # MH -> meters, feet at 0
    # ---- skeleton (+ eye bones) ----
    bones = mh.bones_sorted(); r, _ = mh.rig()
    parents = [bones.index(r[b]['parent']) if r[b]['parent'] else -1 for b in bones]
    def heads_of(v):
        j = mh.joints(v); h = [W(j[b][0]) for b in bones]
        h.append(W(v[B.groups['joint-l-eye']].mean(0))); h.append(W(v[B.groups['joint-r-eye']].mean(0))); return np.array(h)
    bnames = bones + ['eye_l', 'eye_r']; bparents = parents + [bones.index('head')] * 2
    H0 = heads_of(base)
    jd = {n: (heads_of(p) - H0) for n, p in morphs}
    # ---- body mesh (split by uv) ----
    WM = mh.weights_matrix(bones); WM = np.concatenate([WM, np.zeros((len(WM), 2), np.float32)], 1)
    bf = [i for i, g in enumerate(B.fg) if g == 'body']
    key = {}; vmap = []; uvs = []; tris = []
    for fi in bf:
        f = B.f[fi]; ft = B.ft[fi]; ids = []
        for vi, ti in zip(f, ft):
            k = (vi, ti)
            if k not in key: key[k] = len(vmap); vmap.append(vi); uvs.append(B.vt[ti])
            ids.append(key[k])
        tris.append([ids[0], ids[1], ids[2]]); tris.append([ids[0], ids[2], ids[3]])
    vmap = np.array(vmap); tris = np.array(tris, np.uint32); uv = np.array(uvs); uv[:, 1] = 1 - uv[:, 1]
    pos0 = W(base)[vmap]; nor0 = G.normals(pos0, tris); tan0 = G.tangents(pos0, nor0, uv, tris)
    ji, jw = mh.top4(WM[vmap])
    uv2 = np.stack([(vmap % 128 + .5) / 128, (vmap // 128 + .5) / 128], 1)
    with_n = set(['male', 'teen', 'elder', 'child'] + [b[0] for b in BODY] + [b[0] + '_m' for b in BODY])
    mor = []
    for n, p in morphs:
        dp = (W(p)[vmap] - pos0)
        dn = (G.normals(W(p)[vmap], tris) - nor0) if n in with_n else None
        mor.append((dp, dn))
    g = G.GLB()
    skin, jids, roots = g.skeleton(bnames, bparents, H0)
    skin_tex = g.image(SYS + '/skins/young_caucasian_female/young_lightskinned_female_diffuse.png')
    m_skin = g.material('skin', tex=skin_tex, rough=.55)
    meshes = []
    bm = g.mesh('Body', [dict(pos=pos0, nor=nor0, tan=tan0, uv=uv, uv2=uv2, idx=tris, joints=ji, weights=jw, mat=m_skin, morphs=mor)], names)
    meshes.append(g.node('Body', mesh=bm, skin=skin))
    # ---- proxies: eyes, brows, lashes, teeth, tongue ----
    def proxy(path, nm, mat, bone_fn=None, morph_filter=None):
        p = mh.load_mhclo(path); V, VT, F, FT = mh.load_proxy_obj(p.obj)
        P0 = W(mh.fit_proxy(p, base))
        key = {}; pm = []; puv = []; tr = []
        for f, ft in zip(F, FT):
            ids = []
            for vi, ti in zip(f, ft):
                k = (vi, ti)
                if k not in key: key[k] = len(pm); pm.append(vi); puv.append(VT[ti] if ti >= 0 and len(VT) else [0, 0])
                ids.append(key[k])
            for a in range(1, len(ids) - 1): tr.append([ids[0], ids[a], ids[a + 1]])
        pm = np.array(pm); tr = np.array(tr, np.uint32); puv = np.array(puv, float); puv[:, 1] = 1 - puv[:, 1]
        pos = P0[pm]; nor = G.normals(pos, tr)
        if bone_fn: jj, ww = bone_fn(pos)
        else:
            wv = (WM[p.refs] * p.weights[:, :, None]).sum(1); jj, ww = mh.top4(wv[pm])
        pmor = []; pn = []
        for n, mp in morphs:
            if morph_filter and not morph_filter(n): continue
            d = (W(mh.fit_proxy(p, mp)) - P0)[pm]
            pmor.append((d, None)); pn.append(n)
        prim = dict(pos=pos, nor=nor, uv=puv, idx=tr, joints=jj, weights=ww, mat=mat, morphs=pmor)
        mi = g.mesh(nm, [prim], pn)
        meshes.append(g.node(nm, mesh=mi, skin=skin))
        return p
    el_, er_ = bnames.index('eye_l'), bnames.index('eye_r'); hd = bnames.index('head')
    def eye_bones(pos):
        n = len(pos); jj = np.zeros((n, 4), np.uint16); ww = np.zeros((n, 4), np.float32); jj[:, 0] = np.where(pos[:, 0] > 0, el_, er_); ww[:, 0] = 1; return jj, ww
    def head_bone(pos):
        n = len(pos); jj = np.zeros((n, 4), np.uint16); ww = np.zeros((n, 4), np.float32); jj[:, 0] = hd; ww[:, 0] = 1; return jj, ww
    eye_tex = g.image(SYS + '/eyes/materials/brown_eye.png')
    m_eye = g.material('eye', tex=eye_tex, rough=.15, alpha='MASK', cutoff=.5)
    proxy(SYS + '/eyes/high-poly/high-poly.mhclo', 'Eyes', m_eye, eye_bones, morph_filter=lambda n: False)
    if grp != 'baby':
        bt = g.image(SYS + '/eyebrows/eyebrow001/eyebrow001.png'); m_b = g.material('brows', tex=bt, alpha='MASK', cutoff=.3, double=True, rough=.9)
        proxy(SYS + '/eyebrows/eyebrow001/eyebrow001.mhclo', 'Brows', m_b)
    lt = g.image(SYS + '/eyelashes/eyelashes01/eyelashes01.png'); m_l = g.material('lashes', tex=lt, alpha='MASK', cutoff=.3, double=True, rough=.9)
    proxy(SYS + '/eyelashes/eyelashes01/eyelashes01.mhclo', 'Lashes', m_l)
    tt = g.image(SYS + '/teeth/teeth_base/teeth.png'); m_t = g.material('teeth', tex=tt, rough=.25)
    proxy(SYS + '/teeth/teeth_base/teeth_base.mhclo', 'Teeth', m_t, head_bone, morph_filter=lambda n: n in ('open', 'lipsPart', 'mouthStretch', 'smile', 'pucker'))
    tg = g.image(SYS + '/tongue/tongue01/tongue01_diffuse.png'); m_g = g.material('tongue', tex=tg, rough=.4)
    proxy(SYS + '/tongue/tongue01/tongue01.mhclo', 'Tongue', m_g, head_bone, morph_filter=lambda n: n in ('open', 'pucker'))
    arm = g.node('Armature', children=roots + meshes, root=True)
    g.save(f'{OUT}/body_{grp}.glb')
    # ---- runtime fit data ----
    allpos = W(base).astype(np.float32)
    info = {'bones': bnames, 'parents': bparents, 'heads': H0.round(6).tolist(), 'morphs': names, 'joint_deltas': {n: jd[n].round(6).tolist() for n in names}, 'nverts': len(allpos), 'rigid': ['Eyes', 'Teeth', 'Tongue'], 'body_verts': len(B.groups['body'])}
    blob = bytearray(); blob += struct.pack('<4sII', b'LSFT', len(allpos), len(names)); blob += allpos.tobytes()
    for n, p in morphs:
        d = (W(p) - W(base)).astype(np.float32); nz = np.where(np.abs(d).max(1) > 2e-6)[0].astype(np.uint32)
        blob += struct.pack('<I', len(nz)); blob += nz.tobytes(); blob += d[nz].tobytes()
    # body weights (top4) for fitting proxies at runtime
    ji_all, jw_all = mh.top4(WM); blob += ji_all.astype(np.uint16).tobytes(); blob += jw_all.astype(np.float32).tobytes()
    open(f'{OUT}/body_{grp}.fit', 'wb').write(bytes(blob))
    json.dump(info, open(f'{OUT}/body_{grp}.json', 'w'))
    print('wrote', grp, os.path.getsize(f'{OUT}/body_{grp}.glb') // 1024, 'KB glb', len(blob) // 1024, 'KB fit')

if __name__ == '__main__':
    for grp in (sys.argv[1:] or ['adult', 'child', 'baby']): build(grp)
