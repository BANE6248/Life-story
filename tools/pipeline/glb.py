# Minimal glTF 2.0 binary writer: skinned meshes, morph targets, materials with textures.
import json, struct, numpy as np, os

class GLB:
    def __init__(self):
        self.j = {'asset': {'version': '2.0', 'generator': 'lifestory-pipe'}, 'scenes': [{'nodes': []}], 'scene': 0, 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'buffers': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'skins': []}
        self.bin = bytearray()

    def _view(self, data, target=None):
        while len(self.bin) % 4: self.bin.append(0)
        off = len(self.bin); self.bin += data
        bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: bv['target'] = target
        self.j['bufferViews'].append(bv); return len(self.j['bufferViews']) - 1

    def acc(self, arr, kind, target=None, minmax=False, norm=False):
        arr = np.ascontiguousarray(arr)
        ct = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint32'): 5125, np.dtype('uint8'): 5121}[arr.dtype]
        n = arr.shape[0]
        a = {'bufferView': self._view(arr.tobytes(), target), 'componentType': ct, 'count': n, 'type': kind}
        if norm: a['normalized'] = True
        if minmax:
            a['min'] = [float(x) for x in np.atleast_1d(arr.min(0))]; a['max'] = [float(x) for x in np.atleast_1d(arr.max(0))]
        self.j['accessors'].append(a); return len(self.j['accessors']) - 1

    def image(self, path, mime=None):
        data = open(path, 'rb').read(); mime = mime or ('image/png' if path.lower().endswith('.png') else 'image/jpeg')
        self.j['images'].append({'bufferView': self._view(data), 'mimeType': mime, 'name': os.path.splitext(os.path.basename(path))[0]})
        self.j['textures'].append({'sampler': 0, 'source': len(self.j['images']) - 1}); return len(self.j['textures']) - 1

    def material(self, name, color=(1, 1, 1, 1), tex=None, normal=None, rough=.6, metal=0., alpha=None, cutoff=.5, double=False, orm=None):
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': list(color), 'roughnessFactor': rough, 'metallicFactor': metal}, 'doubleSided': double}
        if tex is not None: m['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex}
        if orm is not None: m['pbrMetallicRoughness']['metallicRoughnessTexture'] = {'index': orm}
        if normal is not None: m['normalTexture'] = {'index': normal}
        if alpha == 'MASK': m['alphaMode'] = 'MASK'; m['alphaCutoff'] = cutoff
        elif alpha == 'BLEND': m['alphaMode'] = 'BLEND'
        self.j['materials'].append(m); return len(self.j['materials']) - 1

    def node(self, name, t=(0, 0, 0), r=None, children=None, mesh=None, skin=None, root=False):
        n = {'name': name}
        if any(abs(x) > 0 for x in t): n['translation'] = [float(x) for x in t]
        if r is not None: n['rotation'] = [float(x) for x in r]
        if children: n['children'] = children
        if mesh is not None: n['mesh'] = mesh
        if skin is not None: n['skin'] = skin
        self.j['nodes'].append(n); i = len(self.j['nodes']) - 1
        if root: self.j['scenes'][0]['nodes'].append(i)
        return i

    def skeleton(self, names, parents, heads, root_parent=None):
        """bones with identity rest rotation; heads in world space. returns (skin index, joint node ids)"""
        ids = []
        for i, nm in enumerate(names):
            p = parents[i]; t = heads[i] - (heads[p] if p >= 0 else 0)
            ids.append(self.node(nm, t))
        for i, p in enumerate(parents):
            if p >= 0: self.j['nodes'][ids[p]].setdefault('children', []).append(ids[i])
        roots = [ids[i] for i, p in enumerate(parents) if p < 0]
        ibm = np.zeros((len(names), 16), np.float32)
        for i in range(len(names)):
            m = np.eye(4, dtype=np.float32); m[:3, 3] = -heads[i]; ibm[i] = m.T.reshape(-1)
        skin = {'joints': ids, 'inverseBindMatrices': self.acc(ibm, 'MAT4'), 'skeleton': roots[0], 'name': 'skin'}
        self.j['skins'].append(skin)
        return len(self.j['skins']) - 1, ids, roots

    def mesh(self, name, prims, morph_names=None):
        """prims: list of dict(pos, nor, uv, idx, joints, weights, mat, morphs=[(dpos, dnor)], tan, color)"""
        P = []
        for p in prims:
            at = {'POSITION': self.acc(p['pos'].astype(np.float32), 'VEC3', 34962, minmax=True)}
            if p.get('nor') is not None: at['NORMAL'] = self.acc(p['nor'].astype(np.float32), 'VEC3', 34962)
            if p.get('tan') is not None: at['TANGENT'] = self.acc(p['tan'].astype(np.float32), 'VEC4', 34962)
            if p.get('uv') is not None: at['TEXCOORD_0'] = self.acc(p['uv'].astype(np.float32), 'VEC2', 34962)
            if p.get('uv2') is not None: at['TEXCOORD_1'] = self.acc(p['uv2'].astype(np.float32), 'VEC2', 34962)
            if p.get('color') is not None: at['COLOR_0'] = self.acc(p['color'].astype(np.float32), 'VEC4', 34962)
            if p.get('joints') is not None:
                at['JOINTS_0'] = self.acc(p['joints'].astype(np.uint16), 'VEC4', 34962); at['WEIGHTS_0'] = self.acc(p['weights'].astype(np.float32), 'VEC4', 34962)
            idx = p['idx'].astype(np.uint32).reshape(-1)
            prim = {'attributes': at, 'indices': self.acc(idx, 'SCALAR', 34963), 'mode': 4}
            if p.get('mat') is not None: prim['material'] = p['mat']
            if p.get('morphs'):
                tg = []
                for dp, dn in p['morphs']:
                    t = {'POSITION': self.acc(dp.astype(np.float32), 'VEC3', 34962, minmax=True)}
                    if dn is not None: t['NORMAL'] = self.acc(dn.astype(np.float32), 'VEC3', 34962)
                    tg.append(t)
                prim['targets'] = tg
            P.append(prim)
        m = {'name': name, 'primitives': P}
        if morph_names:
            m['extras'] = {'targetNames': morph_names}; m['weights'] = [0.0] * len(morph_names)
        self.j['meshes'].append(m); return len(self.j['meshes']) - 1

    def save(self, path):
        for k in ['textures', 'images', 'skins', 'materials']:
            if not self.j[k]: del self.j[k]
        if 'textures' not in self.j: self.j.pop('samplers', None)
        while len(self.bin) % 4: self.bin.append(0)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        js = json.dumps(self.j, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin)
        open(path, 'wb').write(out)

def normals(pos, tris):
    n = np.zeros_like(pos); a, b, c = pos[tris[:, 0]], pos[tris[:, 1]], pos[tris[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3): np.add.at(n, tris[:, k], fn)
    l = np.linalg.norm(n, axis=1, keepdims=True); l[l == 0] = 1; return n / l

def tangents(pos, nor, uv, tris):
    t1 = np.zeros_like(pos); t2 = np.zeros_like(pos)
    a, b, c = tris[:, 0], tris[:, 1], tris[:, 2]
    e1 = pos[b] - pos[a]; e2 = pos[c] - pos[a]; d1 = uv[b] - uv[a]; d2 = uv[c] - uv[a]
    r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; r[np.abs(r) < 1e-12] = 1e-12; r = 1 / r
    sd = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * r[:, None]; td = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) * r[:, None]
    for k in (a, b, c): np.add.at(t1, k, sd); np.add.at(t2, k, td)
    t = t1 - nor * (nor * t1).sum(1, keepdims=True); l = np.linalg.norm(t, axis=1, keepdims=True); l[l == 0] = 1; t /= l
    w = np.where((np.cross(nor, t) * t2).sum(1) < 0, -1., 1.)
    return np.concatenate([t, w[:, None]], 1)
