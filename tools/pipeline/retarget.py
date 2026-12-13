# Retarget CMU BVH mocap onto the game_engine rig (identity rest rotations) -> Godot Animation .tres
import numpy as np, os, sys, json, re
from scipy.spatial.transform import Rotation as Rot, Slerp
import mh
CMU = '/home/claude/ext/cmu'
OUT = '/home/claude/ls/assets/anims'
os.makedirs(OUT, exist_ok=True)

class Joint:
    def __init__(s, name, parent): s.name = name; s.parent = parent; s.offset = np.zeros(3); s.channels = []; s.children = []; s.end = None

def parse_bvh(path):
    toks = open(path).read().split(); i = 0; joints = []; stack = []
    while toks[i] != 'MOTION':
        t = toks[i]
        if t in ('ROOT', 'JOINT'):
            j = Joint(toks[i + 1], stack[-1] if stack else None); joints.append(j)
            if j.parent: j.parent.children.append(j)
            i += 2; assert toks[i] == '{'; stack.append(j); i += 1; continue
        if t == 'End':
            # End Site { OFFSET x y z }
            i += 2; assert toks[i] == '{'; assert toks[i + 1] == 'OFFSET'
            stack[-1].end = np.array([float(x) for x in toks[i + 2:i + 5]]); i += 6; continue
        if t == 'OFFSET': stack[-1].offset = np.array([float(x) for x in toks[i + 1:i + 4]]); i += 4; continue
        if t == 'CHANNELS':
            n = int(toks[i + 1]); stack[-1].channels = toks[i + 2:i + 2 + n]; i += 2 + n; continue
        if t == '}': stack.pop(); i += 1; continue
        i += 1
    nf = int(toks[i + 2]); ft = float(toks[i + 5]); data = np.array(toks[i + 6:], float).reshape(nf, -1)
    return joints, data, ft

def fk(joints, data):
    """returns world rotations (F,J,3,3) and positions (F,J,3)"""
    F = len(data); J = len(joints); R = np.zeros((F, J, 3, 3)); P = np.zeros((F, J, 3)); col = 0
    idx = {j.name: k for k, j in enumerate(joints)}
    local_R = np.zeros((F, J, 3, 3)); local_T = np.zeros((F, J, 3))
    for k, j in enumerate(joints):
        rot = np.tile(np.eye(3), (F, 1, 1)); tr = np.tile(j.offset, (F, 1))
        order = ''; angs = []
        for c in j.channels:
            v = data[:, col]; col += 1
            if c.endswith('position'): tr[:, 'XYZ'.index(c[0])] = v
            else: order += c[0]; angs.append(v)
        if order: rot = Rot.from_euler(order, np.stack(angs, 1), degrees=True).as_matrix()
        local_R[:, k] = rot; local_T[:, k] = tr
    for k, j in enumerate(joints):
        if j.parent is None: R[:, k] = local_R[:, k]; P[:, k] = local_T[:, k]
        else:
            p = idx[j.parent.name]; R[:, k] = R[:, p] @ local_R[:, k]; P[:, k] = P[:, p] + np.einsum('fij,fj->fi', R[:, p], local_T[:, k])
    return R, P, idx

def rest_positions(joints):
    idx = {j.name: k for k, j in enumerate(joints)}; P = np.zeros((len(joints), 3))
    for k, j in enumerate(joints):
        P[k] = j.offset + (P[idx[j.parent.name]] if j.parent else 0)
    return P, idx

MAP = {  # target bone: (source bone, source child for direction)
    'pelvis': ('Hips', 'LowerBack'), 'spine_01': ('LowerBack', 'Spine'), 'spine_02': ('Spine', 'Spine1'), 'spine_03': ('Spine1', 'Neck'),
    'neck_01': ('Neck', 'Head'), 'head': ('Head', None),
    'clavicle_l': ('LeftShoulder', 'LeftArm'), 'upperarm_l': ('LeftArm', 'LeftForeArm'), 'lowerarm_l': ('LeftForeArm', 'LeftHand'), 'hand_l': ('LeftHand', 'LeftFingerBase'),
    'clavicle_r': ('RightShoulder', 'RightArm'), 'upperarm_r': ('RightArm', 'RightForeArm'), 'lowerarm_r': ('RightForeArm', 'RightHand'), 'hand_r': ('RightHand', 'RightFingerBase'),
    'thigh_l': ('LeftUpLeg', 'LeftLeg'), 'calf_l': ('LeftLeg', 'LeftFoot'), 'foot_l': ('LeftFoot', 'LeftToeBase'), 'ball_l': ('LeftToeBase', None),
    'thigh_r': ('RightUpLeg', 'RightLeg'), 'calf_r': ('RightLeg', 'RightFoot'), 'foot_r': ('RightFoot', 'RightToeBase'), 'ball_r': ('RightToeBase', None),
}

def minarc(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = np.dot(a, b)
    if c < -0.9999: return Rot.from_rotvec(np.array([0, 1, 0]) * np.pi).as_matrix()
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + vx + vx @ vx / (1 + c)

_T = None
def target_rig():
    global _T
    if _T is None:
        v = mh.shape(g=0., age=.5); j = mh.joints(v); ground = j['Root'][0]
        bones = mh.bones_sorted(); r, _ = mh.rig()
        heads = {b: (j[b][0] - ground) * .1 for b in bones}; tails = {b: (j[b][1] - ground) * .1 for b in bones}
        parents = {b: r[b]['parent'] for b in bones}
        _T = (bones, heads, tails, parents)
    return _T

def finger_curl(bones, heads, tails, curl=.35):
    """relaxed hand: local rotations for finger bones (identity rest frames)"""
    out = {}
    for b in bones:
        m = re.match(r'(index|middle|ring|pinky|thumb)_0(\d)_(l|r)', b)
        if not m: continue
        f, seg, side = m.group(1), int(m.group(2)), m.group(3)
        d = tails[b] - heads[b]; d /= np.linalg.norm(d)
        hand = 'hand_' + side; hd = tails[hand] - heads[hand]; hd /= np.linalg.norm(hd)
        # curl toward the palm: palm faces roughly toward body (-x for left hand) and forward
        palm = np.array([-1. if side == 'l' else 1., 0, .35]); palm -= hd * np.dot(palm, hd); palm /= np.linalg.norm(palm)
        axis = np.cross(d, palm); axis /= np.linalg.norm(axis)
        a = curl * (1.3 if seg > 1 else .8) * (.55 if f == 'thumb' else 1)
        out[b] = Rot.from_rotvec(axis * a).as_matrix()
    return out

def retarget(bvh, start=None, end=None, fps=30, loop=False, inplace=True, face=True, yaw_lock=True, name=None, speed=1.0, root_y_offset=0.0, smooth=0):
    joints, data, ft = parse_bvh(bvh)
    if start is not None or end is not None:
        a = int((start or 0) / ft); b = int(end / ft) if end else len(data); data = data[a:b]
    Rw, Pw, idx = fk(joints, data)
    rest, _ = rest_positions(joints)
    bones, heads, tails, parents = target_rig()
    # source -> target scale (leg length)
    s_leg = np.linalg.norm(rest[idx['LeftLeg']] - rest[idx['LeftUpLeg']]) + np.linalg.norm(rest[idx['LeftFoot']] - rest[idx['LeftLeg']])
    t_leg = np.linalg.norm(heads['calf_l'] - heads['thigh_l']) + np.linalg.norm(heads['foot_l'] - heads['calf_l'])
    sc = t_leg / s_leg
    # facing normalisation: rotate the whole clip about Y so the hips face +Z on average
    F = len(data)
    hipsR = Rw[:, idx['Hips']]
    fwd = hipsR[:, :, 2]; yaw = np.arctan2(fwd[:, 0], fwd[:, 2])
    y0 = np.angle(np.exp(1j * yaw).mean()) if face else 0.
    if yaw_lock == 'start': y0 = yaw[0]
    Ry = Rot.from_rotvec([0, -y0, 0]).as_matrix()
    Rw = np.einsum('ij,fkjl->fkil', Ry, Rw); Pw = np.einsum('ij,fkj->fki', Ry, Pw)
    # alignment rotations
    A = {}
    for tb, (sb, sc_) in MAP.items():
        td = tails[tb] - heads[tb]
        sd = None
        if sc_:
            c = joints[idx[sc_]]
            while True:
                sd = rest[idx[c.name]] - rest[idx[sb]]
                if np.linalg.norm(sd) > 1e-4 or not c.children: break
                c = c.children[0]
            if np.linalg.norm(sd) < 1e-4 and c.end is not None: sd = rest[idx[c.name]] + c.end - rest[idx[sb]]
        else:
            j = joints[idx[sb]]; sd = j.end if j.end is not None else td
        if np.linalg.norm(sd) < 1e-6 or np.linalg.norm(td) < 1e-6: A[tb] = np.eye(3); continue
        A[tb] = minarc(td, sd)
    G = {}
    for tb in MAP: sb = MAP[tb][0]; G[tb] = Rw[:, idx[sb]] @ A[tb]
    curl = finger_curl(bones, heads, tails)
    L = {}
    for tb in bones:
        if tb in G:
            p = parents[tb]
            while p and p not in G: p = parents[p]
            L[tb] = (np.einsum('fji,fjk->fik', G[p], G[tb]) if p else G[tb])
        elif tb in curl: L[tb] = np.tile(curl[tb], (F, 1, 1))
    # root translation
    hp = Pw[:, idx['Hips']] * sc
    ground = (Pw[:, [idx['LeftToeBase'], idx['RightToeBase'], idx['LeftFoot'], idx['RightFoot']], 1] * sc).min()
    pel = hp.copy(); pel[:, 1] -= ground
    if inplace:
        if loop:
            n = len(pel); t = np.linspace(0, 1, n)
            for k in (0, 2): pel[:, k] -= pel[0, k] + (pel[-1, k] - pel[0, k]) * t
        else:
            for k in (0, 2): pel[:, k] -= pel[0, k]
    rest_pel = heads['pelvis'] - heads['Root']
    pel_off = pel - np.array([0, 0, 0]) - np.array([rest_pel[0], 0, rest_pel[2]])
    pel_off[:, 1] += root_y_offset
    # resample to fps
    T = (len(data) - 1) * ft / speed; n = max(2, int(round(T * fps)) + 1); ts = np.linspace(0, T, n); src_t = np.arange(len(data)) * ft / speed
    out = {}
    for b, m in L.items():
        q = Rot.from_matrix(m)
        if np.allclose(m[0], m[-1]) and np.allclose(m[0], m[len(m) // 2]): out[b] = Rot.from_matrix(m[:1]).as_quat()[[0] * n]; continue
        out[b] = Slerp(src_t, q)(ts).as_quat()
    pos = np.stack([np.interp(ts, src_t, pel_off[:, k]) for k in range(3)], 1)
    if loop:  # blend the ends for seamless loops
        k = min(6, n // 4)
        for b in out:
            for i in range(k):
                w = (k - i) / (k + 1) * .5
                q0 = Rot.from_quat(out[b][i]); q1 = Rot.from_quat(out[b][n - 1 - i])
                mid = Slerp([0, 1], Rot.concatenate([q0, q1]))([.5])[0]
                out[b][i] = Slerp([0, 1], Rot.concatenate([q0, mid]))([w * 2])[0].as_quat(); out[b][n - 1 - i] = Slerp([0, 1], Rot.concatenate([q1, mid]))([w * 2])[0].as_quat()
        pos[-1] = pos[0]
    return dict(name=name or os.path.basename(bvh)[:-4], length=float(T), fps=fps, loop=loop, rot=out, pos=pos + np.array([rest_pel[0], rest_pel[1] * 0, rest_pel[2]]) + np.array([0, 0, 0]), rest_pel=rest_pel)

def save_tres(clip, path=None):
    n = len(clip['pos']); ts = np.linspace(0, clip['length'], n); lines = []
    k = 0
    def track(kind, bone, keys):
        nonlocal k
        lines.append(f'tracks/{k}/type = "{kind}"\ntracks/{k}/imported = false\ntracks/{k}/enabled = true\ntracks/{k}/path = NodePath("Skeleton3D:{bone}")\ntracks/{k}/interp = 1\ntracks/{k}/loop_wrap = true\ntracks/{k}/keys = PackedFloat32Array({keys})')
        k += 1
    pos = clip['pos']
    keys = ', '.join(f'{t:.4f}, 1, {p[0]:.5f}, {p[1]:.5f}, {p[2]:.5f}' for t, p in zip(ts, pos)); track('position_3d', 'pelvis', keys)
    for b, q in clip['rot'].items():
        if len(q) and np.allclose(q, q[0], atol=1e-5):
            keys = f'0.0, 1, {q[0][0]:.5f}, {q[0][1]:.5f}, {q[0][2]:.5f}, {q[0][3]:.5f}'
        else: keys = ', '.join(f'{t:.4f}, 1, {r[0]:.5f}, {r[1]:.5f}, {r[2]:.5f}, {r[3]:.5f}' for t, r in zip(ts, q))
        track('rotation_3d', b, keys)
    txt = f'[gd_resource type="Animation" format=3]\n\n[resource]\nresource_name = "{clip["name"]}"\nlength = {clip["length"]:.4f}\nloop_mode = {1 if clip["loop"] else 0}\nstep = {1 / clip["fps"]:.4f}\n' + '\n'.join(lines) + '\n'
    open(path or f'{OUT}/{clip["name"]}.tres', 'w').write(txt)

def bvh_path(code):
    s, n = code.split('_'); p = f'{CMU}/data/{int(s):03d}/{code}.bvh'
    if not os.path.exists(p): os.system(f'cd {CMU} && git checkout HEAD -- data/{int(s):03d}/{code}.bvh >/dev/null 2>&1')
    return p
