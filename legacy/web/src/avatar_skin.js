// ===================== REALISTIC SKINNED AVATAR (overrides stylized builder) =====================
'use strict';
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'thL', 'knL', 'anL', 'thR', 'knR', 'anR'];
const BI = {}; BONES.forEach((b, i) => BI[b] = i);
const BPARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', shL: 'chest', elL: 'shL', wrL: 'elL', shR: 'chest', elR: 'shR', wrR: 'elR', thL: 'hips', knL: 'thL', anL: 'knL', thR: 'hips', knR: 'thR', anR: 'knR' };
const shX = P => P.shoulder * .97 + .012;
function boneOffsets(P) {
  const sx = shX(P);
  return { hips: [0, .91, 0], spine: [0, 0, 0], chest: [0, .33, 0], neck: [0, .225, 0], head: [0, .19, .012],
    shL: [sx, .135, -.005], elL: [0, -.27, 0], wrL: [0, -.24, 0], shR: [-sx, .135, -.005], elR: [0, -.27, 0], wrR: [0, -.24, 0],
    thL: [.083, -.03, 0], knL: [0, -.42, 0], anL: [0, -.42, 0], thR: [-.083, -.03, 0], knR: [0, -.42, 0], anR: [0, -.42, 0] };
}
const HEAD_REST = [0, 1.655, .012];
const g2 = (a, b, sa, sb) => Math.exp(-(a / sa) * (a / sa) - (b / sb) * (b / sb));
function nw(m) { const arr = Object.entries(m).filter(e => e[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); let s = 0; for (const e of arr) s += e[1]; const idx = [0, 0, 0, 0], wt = [0, 0, 0, 0]; arr.forEach((e, i) => { idx[i] = BI[e[0]]; wt[i] = e[1] / s; }); if (!arr.length) wt[0] = 1; return [idx, wt]; }
// ---------- skinned geometry builder ----------
class SB {
  constructor() { this.p = []; this.uv = []; this.si = []; this.sw = []; this.ix = []; this.seams = []; this.col = null; }
  get n() { return this.p.length / 3; }
  vert(p, uv, w, col) { this.p.push(p[0], p[1], p[2]); this.uv.push(uv[0], uv[1]); this.si.push(...w[0]); this.sw.push(...w[1]); if (col) { (this.col = this.col || []).push(col[0], col[1], col[2]); } return this.n - 1; }
  grid(nu, nv, f, opt = {}) {
    const base = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const r = f(i / nu, j / nv); this.vert(r.p, r.uv || [i / nu, j / nv], r.w, r.c); }
    let flip = !!opt.flip;
    if (!opt.noAuto) { let cx = 0, cy = 0, cz = 0; const cnt = (nu + 1) * (nv + 1); for (let k = base; k < base + cnt; k++) { cx += this.p[k * 3]; cy += this.p[k * 3 + 1]; cz += this.p[k * 3 + 2]; } cx /= cnt; cy /= cnt; cz /= cnt; let dot = 0;
      for (const [qi, qj] of [[nu >> 1, nv >> 1], [nu >> 2, nv >> 1], [(3 * nu) >> 2, nv >> 1], [nu >> 1, nv >> 2], [nu >> 1, (3 * nv) >> 2]]) { const a = base + qj * (nu + 1) + qi, b = a + 1, c = a + nu + 1; const P = k => [this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]]; const A = P(a), Bv = P(b), Cv = P(c); const e1 = [Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]], e2 = [Cv[0] - A[0], Cv[1] - A[1], Cv[2] - A[2]]; const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; dot += n[0] * (A[0] - cx) + n[1] * (A[1] - cy) + n[2] * (A[2] - cz); }
      if (dot < 0) flip = !flip; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) this.ix.push(a, c, b, b, c, d); else this.ix.push(a, b, c, b, d, c); }
    if (opt.wrap !== false) for (let j = 0; j <= nv; j++) this.seams.push([base + j * (nu + 1), base + j * (nu + 1) + nu]);
  }
  addGeo(geo, m4, w) { const pos = geo.attributes.position, uv = geo.attributes.uv; const base = this.n; const v = new V3(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (m4) v.applyMatrix4(m4); this.vert([v.x, v.y, v.z], uv ? [uv.getX(i), uv.getY(i)] : [0, 0], typeof w === 'function' ? w(v) : w); } if (geo.index) for (let i = 0; i < geo.index.count; i++) this.ix.push(base + geo.index.getX(i)); else for (let i = 0; i < pos.count; i++) this.ix.push(base + i); }
  build(skinned = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (skinned) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); }
    if (this.col) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.ix); g.computeVertexNormals();
    const nr = g.attributes.normal; for (const [a, b] of this.seams) { const x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b); const l = Math.hypot(x, y, z) || 1; nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); }
    g.computeBoundingSphere(); return g;
  }
}
// ---------- weights ----------
function torsoW(P, x, y) {
  const yr = y - .91, m = {};
  const s = sstep(.03, .15, yr), c = sstep(.27, .37, yr), n = sstep(.5, .575, yr), hd = sstep(.63, .69, yr);
  m.hips = 1 - s; m.spine = s * (1 - c); m.chest = c * (1 - n); m.neck = n * (1 - hd); m.head = hd;
  const side = x >= 0 ? 'L' : 'R';
  const lg = sstep(.045, -.07, yr) * sstep(.012, .07, Math.abs(x)) * .72;
  if (lg > 0) { for (const k in m) m[k] *= 1 - lg; m['th' + side] = (m['th' + side] || 0) + lg; }
  const ar = sstep(P.shoulder * .62, P.shoulder * 1.05, Math.abs(x)) * sstep(.37, .47, yr) * (1 - sstep(.555, .6, yr)) * .55;
  if (ar > 0) { for (const k in m) m[k] *= 1 - ar; m['sh' + side] = (m['sh' + side] || 0) + ar; }
  return nw(m);
}
function armW(side, y) { const L = side > 0 ? 'L' : 'R'; const t1 = sstep(1.445, 1.335, y), t2 = sstep(1.14, 1.07, y), t3 = sstep(.892, .852, y); const m = { chest: 1 - t1 }; m['sh' + L] = t1 * (1 - t2); m['el' + L] = t1 * t2 * (1 - t3); m['wr' + L] = t1 * t2 * t3; return nw(m); }
function legW(side, y) { const L = side > 0 ? 'L' : 'R'; const t1 = sstep(.99, .855, y), t2 = sstep(.505, .415, y), t3 = sstep(.095, .05, y); const m = { hips: 1 - t1 }; m['th' + L] = t1 * (1 - t2); m['kn' + L] = t1 * t2 * (1 - t3); m['an' + L] = t1 * t2 * t3; return nw(m); }
function footW(side, y) { const L = side > 0 ? 'L' : 'R'; const k = sstep(.06, .1, y) * .35; const m = {}; m['an' + L] = 1 - k; m['kn' + L] = k; return nw(m); }
function skirtW(P, x, y, top) { const yr = y - .91; const wl = sstep(top - .06, top - .32, yr) * .7; const l = sstep(-.035, .035, x); const m = torsoW(P, 0, y); const base = {}; m[0].forEach((bi, i) => { if (m[1][i]) base[BONES[bi]] = m[1][i] * (1 - wl); }); base.thL = (base.thL || 0) + wl * l; base.thR = (base.thR || 0) + wl * (1 - l); return nw(base); }
const HEADW = nw({ head: 1 });
// ---------- body surface functions (body-local, rest pose) ----------
function extKeys(P) { if (!P.keys2) { P.keys2 = [[-.095, .004], ...P.keys.slice(0, -1), [.565, .046], [.62, .0455], [.7, .044]]; P.dkeys2 = [...P.dkeys, [.7, .95]]; } }
function torsoPt(P, th, yr, off, o = {}) {
  extKeys(P);
  const c = Math.cos(th), s = Math.sin(th); let r = curve(P.keys2, yr) + off; const d = curve(P.dkeys2, yr);
  if (o.flare && yr < o.flareY) r += (o.flareY - yr) * o.flare;
  const at = Math.abs(Math.atan2(s, c)), bt = Math.PI - at; const k = o.cloth ? .35 : 1;
  const bw = o.smooth ? .55 : .34, by = .352 - Math.max(0, P.bust - .055) * .6;
  const bust = P.bust ? P.bust * 1.25 * Math.exp(-(((yr - by) / (.05 + P.bust * .35)) ** 2)) * Math.exp(-(((at - .43) / bw) ** 2)) : 0;
  const glu = P.glute * .55 * Math.exp(-((yr / .075) ** 2)) * Math.exp(-(((bt - .5) / .4) ** 2));
  const bel = P.belly ? P.belly * Math.exp(-(((yr - .16) / .09) ** 2)) * Math.max(0, c) ** 2 : 0;
  const clav = .0045 * k * g2(yr - .515, at - .62, .013, .3);
  const blade = .005 * k * g2(yr - .42, bt - .55, .05, .25);
  const spineG = .004 * k * Math.exp(-((bt / .1) ** 2)) * sstep(.05, .15, yr) * (1 - sstep(.45, .52, yr));
  const pec = P.fem ? 0 : .011 * Math.max(0, P.mus - .15) * g2(yr - .4, at - .45, .05, .4) * k;
  const abs = (P.fem ? .5 : 1) * .0022 * k * Math.max(0, P.mus - .35) * Math.exp(-(((yr - .21) / .1) ** 2)) * Math.exp(-((at / .35) ** 2)) * (.5 + .5 * Math.cos(yr * 75));
  const navel = -.004 * k * g2(yr - .15, at, .008, .05) * (o.cloth ? 0 : 1);
  const front = bust + bel * .9 + clav + pec + abs + navel, back = glu + blade - spineG;
  const x = (r + (bust + glu) * .45) * s;
  const z = r * c * d + (c > 0 ? front : -back);
  return [x, .91 + yr, z];
}
const LEGR = [[.03, .031], [.07, .033], [.13, .039], [.22, .049], [.31, .056], [.38, .054], [.45, .05], [.5, .054], [.6, .066], [.7, .077], [.8, .087], [.88, .093], [.94, .092], [1.0, .075]];
const LEGX = [[.03, .073], [.46, .074], [.85, .086], [1.0, .07]];
function legPt(P, side, th, y, off, o = {}) {
  const c = Math.cos(th), s = Math.sin(th);
  let r = curve(LEGR, y) * (y > .55 ? P.leg : lerp(P.limb, P.leg, .5)) + off;
  const k = o.cloth ? .3 : 1;
  const calf = .009 * Math.exp(-(((y - .33) / .065) ** 2)) * Math.max(0, -c) ** 1.4 * (1 + P.mus) * k;
  const knee = .005 * Math.exp(-(((y - .47) / .025) ** 2)) * Math.max(0, c) ** 2 * k;
  const quad = .006 * Math.exp(-(((y - .7) / .1) ** 2)) * Math.max(0, c) ** 2 * k;
  const inner = -.008 * sstep(.6, .86, y) * Math.max(0, -s * side) ** 2;
  if (o.flare) r += Math.max(0, .42 - y) * o.flare; if (o.wide) r += o.wide * sstep(.95, .75, y);
  if (o.cuff) r -= o.cuff * sstep(.1, .04, y);
  const R = r + calf + knee + quad + inner;
  return [side * curve(LEGX, y) + R * s, y, R * c * .95 + (o.cloth ? 0 : .003 * Math.max(0, c))];
}
const ARMR = [[.86, .0245], [.9, .027], [.98, .032], [1.05, .036], [1.105, .034], [1.14, .036], [1.2, .041], [1.3, .045], [1.36, .049], [1.4, .046], [1.425, .035], [1.447, .01]];
function armPt(P, side, th, y, off, o = {}) {
  const c = Math.cos(th), s = Math.sin(th);
  let r = curve(ARMR, y) * (y > 1.12 ? P.arm : P.limb) + off; const k = o.cloth ? .3 : 1;
  const bic = .006 * Math.exp(-(((y - 1.22) / .05) ** 2)) * Math.max(0, c) ** 2 * (P.mus + .3) * k;
  const tri = .004 * Math.exp(-(((y - 1.26) / .07) ** 2)) * Math.max(0, -c) ** 2 * k;
  const fa = .004 * Math.exp(-(((y - 1.03) / .05) ** 2)) * Math.max(0, s * side) ** 2 * k;
  const flat = y < .96 ? lerp(.74, 1, sstep(.86, .96, y)) : 1;
  if (o.bell) r += Math.max(0, 1.02 - y) * o.bell; if (o.puff) r += o.puff * Math.exp(-(((y - 1.35) / .045) ** 2));
  const R = r + bic + tri + fa;
  const cz = -.005 + (1.1 - Math.min(y, 1.1)) * .03;
  return [side * shX(P) + R * s * flat, y, cz + R * c];
}
function footPt(P, side, th, s, off, o = {}) {
  const z = -.05 + s * .235 * (o.long || 1);
  const hw = curve([[0, .006], [.05, .026], [.2, .031], [.5, .04], [.75, .041], [.9, .031], [1, .006]], s) + off;
  const h = curve([[0, .012], [.05, .04], [.2, .074], [.42, .058], [.68, .034], [.9, .024], [1, .008]], s) + off * 1.3;
  const c = Math.cos(th), sn = Math.sin(th);
  const y = Math.max(-off * .3, h * (.5 + .5 * c));
  return [side * (.08 + s * .008) + hw * sn, y + (o.lift || 0), z];
}
// ---------- materials ----------
function noiseNormalTex(key, scale, amp) {
  return gcache('nn' + key, () => {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); const h = new Float32Array(N * N);
    const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(key.length * 131 + 7);
    for (let k = 0; k < scale; k++) { const cx = R() * N, cy = R() * N, rr = 1 + R() * 2.5, a = (R() - .5) * 2; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const px = (Math.floor(cx + dx) + N) % N, py = (Math.floor(cy + dy) + N) % N; h[py * N + px] += a * Math.exp(-(dx * dx + dy * dy) / (rr * rr)); } }
    const img = x.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const hx = h[j * N + (i + 1) % N] - h[j * N + (i - 1 + N) % N], hy = h[((j + 1) % N) * N + i] - h[((j - 1 + N) % N) * N + i]; let nx = -hx * amp, ny = -hy * amp, nz = 1; const l = Math.hypot(nx, ny, nz); const o = (j * N + i) * 4; img.data[o] = (nx / l * .5 + .5) * 255; img.data[o + 1] = (ny / l * .5 + .5) * 255; img.data[o + 2] = (nz / l * .5 + .5) * 255; img.data[o + 3] = 255; }
    x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  });
}
function bodySkinMat(skin) {
  return gcache('bskin' + skin, () => { const m = new THREE.MeshPhysicalMaterial({ color: skin, roughness: .52, metalness: 0, sheen: .5, sheenRoughness: .55, sheenColor: new THREE.Color(skin).lerp(new THREE.Color('#ff5a4a'), .45), normalMap: noiseNormalTex('pores', 2600, 2.2), normalScale: new THREE.Vector2(.18, .18), clearcoat: .06, clearcoatRoughness: .5 }); m.normalMap.repeat.set(10, 10); m.emissive = new THREE.Color(skin).multiplyScalar(.035); return m; });
}
// ---------- skeleton ----------
function makeSkeleton(P, parent) {
  const off = boneOffsets(P), bones = {}, list = [];
  for (const b of BONES) { const bone = new THREE.Bone(); bone.name = b; bone.position.set(...off[b]); bones[b] = bone; list.push(bone); }
  for (const b of BONES) if (BPARENT[b]) bones[BPARENT[b]].add(bones[b]);
  parent.add(bones.hips); parent.updateMatrixWorld(true);
  return { bones, skel: new THREE.Skeleton(list) };
}
function skinned(geo, mat, sk, parent) { const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); parent.updateMatrixWorld(true); m.bind(sk); return m; }
// ---------- BODY ----------
function bodyGeometry(P) {
  const key = 'body2_' + [P.hip, P.waist, P.chest, P.shoulder, P.bust, P.glute, P.belly, P.leg, P.arm, P.limb, P.mus, P.fem].map(v => (+v).toFixed(3)).join('_');
  return gcache(key, () => {
    const b = new SB();
    // torso
    b.grid(64, 90, (u, v) => { const th = (u - .5) * Math.PI * 2, yr = lerp(-.095, .7, v); const p = torsoPt(P, th, yr, 0); return { p, uv: [u, p[1] * 2], w: torsoW(P, p[0], p[1]) }; });
    for (const side of [1, -1]) {
      b.grid(30, 80, (u, v) => { const th = (u - .5) * Math.PI * 2, y = lerp(1.0, .028, v); const p = legPt(P, side, th, y, 0); return { p, uv: [u, y * 2], w: legW(side, y) }; });
      b.grid(26, 66, (u, v) => { const th = (u - .5) * Math.PI * 2, y = lerp(1.448, .852, v); const p = armPt(P, side, th, y, 0); return { p, uv: [u, y * 2], w: armW(side, y) }; });
      b.grid(22, 30, (u, v) => { const th = (u - .5) * Math.PI * 2; const p = footPt(P, side, th, v, 0); return { p, uv: [u, v], w: footW(side, p[1]) }; });
      handInto(b, P, side);
    }
    return b.build();
  });
}
function tubeInto(b, pts, radii, w, nu = 10, flat = 1) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))); const N = Math.max(6, pts.length * 4); const fr = cv.computeFrenetFrames(N, false);
  b.grid(nu, N, (u, v) => { const i = Math.round(v * N); const P = cv.getPointAt(v); const r = curve(radii.map((rr, k) => [k / (radii.length - 1), rr]), v) * (v > .97 ? Math.sqrt(Math.max(0, (1 - v) / .03)) : 1); const th = u * Math.PI * 2; const nn = fr.normals[i], bb = fr.binormals[i]; return { p: [P.x + (nn.x * Math.cos(th) * flat + bb.x * Math.sin(th)) * r, P.y + (nn.y * Math.cos(th) * flat + bb.y * Math.sin(th)) * r, P.z + (nn.z * Math.cos(th) * flat + bb.z * Math.sin(th)) * r], uv: [u, v], w }; });
}
function handInto(b, P, side) {
  const L = side > 0 ? 'L' : 'R'; const w = nw({ ['wr' + L]: 1 }); const sx = side * shX(P), wy = .865, wz = -.005 + .022;
  const k = P.fem ? .93 : 1.04;
  // palm (flattened capsule-ish loft)
  b.grid(18, 10, (u, v) => { const th = u * Math.PI * 2; const y = wy - .008 - v * .085 * k; const hw = (.012 + .009 * Math.sin(Math.min(1, v * 1.2) * Math.PI * .5)) * k * (v > .92 ? .7 : 1); const ht = .011 * k * (1 - v * .25); return { p: [sx + Math.cos(th) * ht - side * .003, y, wz + Math.sin(th) * (hw + .014 * k) + .002], uv: [u, v], w }; });
  // fingers
  const fz = [-.019, -.0065, .0065, .019].map(z => z * k), fl = [.056, .068, .074, .07].map(l => l * k);
  for (let f = 0; f < 4; f++) { const z0 = wz + fz[f] + .002, y0 = wy - .086 * k, l = fl[f]; const curl = .25 + f * .04; tubeInto(b, [[sx - side * .002, y0 + .006, z0], [sx - side * .004, y0 - l * .45, z0 + .002], [sx - side * (.006 + curl * .02), y0 - l * .85, z0 + .003], [sx - side * (.01 + curl * .03), y0 - l, z0 + .003]], [.0085 * k, .0078 * k, .0068 * k, .006 * k], w, 8, 1); }
  // thumb
  tubeInto(b, [[sx - side * .004, wy - .02, wz + .02 * k], [sx - side * .01, wy - .045, wz + .032 * k], [sx - side * .013, wy - .07, wz + .036 * k]], [.0105 * k, .0085 * k, .007 * k], w, 8);
}
// ---------- HEAD ----------
const HPROF = [[-.119, .004, .05, 0], [-.114, .018, .064, .004], [-.106, .038, .072, .016], [-.094, .05, .077, .035], [-.078, .06, .08, .055], [-.06, .066, .083, .074], [-.04, .068, .086, .088], [-.015, .071, .088, .097], [.01, .073, .09, .102], [.035, .0745, .089, .103], [.06, .073, .084, .099], [.085, .066, .074, .088], [.105, .052, .056, .07], [.118, .03, .03, .04], [.124, .004, .004, .004]];
const HPW = HPROF.map(k => [k[0], k[1]]), HPF = HPROF.map(k => [k[0], k[2]]), HPB = HPROF.map(k => [k[0], k[3]]);
function HS(y, th, extra = 0) {
  const s = Math.sin(th), c = Math.cos(th); const W = curve(HPW, y) + extra; const front = c > 0; const D = (front ? curve(HPF, y) : curve(HPB, y)) + extra;
  const e = front ? 2.45 : 2.1; const sx = Math.sign(s) * Math.pow(Math.abs(s), 2 / e), cz = Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
  return new V3(W * sx, y, D * cz - .006);
}
const FACE = { eyeY: .008, eyeTh: .385 };
function headMapTh(s) { return Math.PI * Math.sign(s) * Math.pow(Math.abs(s), 1.6); }
function headInvTh(th) { return Math.sign(th) * Math.pow(Math.abs(th) / Math.PI, 1 / 1.6); }
function headDisp(th, y, L, mo) {
  const a = Math.abs(th), fem = L.gender === 'f'; const front = Math.max(0, Math.cos(th));
  const nose = L.nose ?? 1, lips = L.lips ?? 1, mw = L.mouthW ?? 1, es = L.eyeSize ?? 1;
  let d = 0; const ey = FACE.eyeY;
  // eye socket + lid crease + brow ridge
  d -= .0095 * es * g2(a - FACE.eyeTh, y - ey, .16 * es, .017 * es) * front;
  d -= .0035 * g2(a - FACE.eyeTh - .05, y - ey - .016, .2, .007) * front;
  d += (fem ? .0025 : .005) * g2(a - .36, y - ey - .028, .34, .01) * front;
  d -= .002 * g2(a - .17, y - ey, .06, .02);
  // nose: bridge, tip, wings, nostrils
  const np = .019 * nose * sstep(ey + .018, -.03, y) * (1 - sstep(-.036, -.046, y)); const nwid = lerp(.045, .085, sstep(ey, -.04, y)) * (fem ? .9 : 1.05);
  d += np * Math.exp(-((th / nwid) ** 2));
  d += .0065 * nose * g2(a - .1, y + .039, .04, .009) + .006 * nose * g2(th, y + .034, .05, .011);
  d -= .0022 * g2(a - .055, y + .0445, .025, .0045);
  // philtrum + lips
  d += .0012 * g2(a - .028, y + .053, .015, .007) - .0008 * g2(th, y + .053, .012, .007);
  d += .0062 * lips * g2(th, y + .0605, .2 * mw, .0058) + .008 * lips * g2(th, y + .0745, .17 * mw, .0075);
  d -= .0045 * g2(th, y + .067, .22 * mw, .0022);
  d -= .0016 * g2(a - .23 * mw, y + .068, .03, .01);
  d -= .0022 * g2(th, y + .086, .2, .006);
  // chin, cheeks, temples, jaw
  d += .006 * g2(th, y + .103, .28, .013);
  d += .006 * g2(a - .62, y + .004, .24, .028) + .007 * Math.max(0, (L.fat ?? 40) / 100 - .3) * g2(a - .6, y + .05, .35, .035);
  d -= .0016 * g2(a - .5, y + .045, .12, .02);
  d -= .0022 * g2(a - 1.05, y - .035, .2, .035);
  if (!fem) d += .004 * g2(a - .85, y + .085, .3, .025);
  if (mo === 'open') { const below = sstep(-.0665, -.0735, y) * Math.exp(-((th / .8) ** 2)) * (1 - sstep(-.11, -.125, y) * 0); return [d, -.012 * below, -.004 * below]; }
  if (mo === 'smile') { const cr = g2(a - .22 * mw, y + .068, .1, .014); return [d - .0012 * cr + .0025 * g2(a - .6, y + .03, .2, .025), .005 * cr + .003 * g2(a - .55, y + .02, .25, .03), -.002 * cr]; }
  if (mo === 'frown') { const cr = g2(a - .22 * mw, y + .068, .1, .014); return [d - .0015 * g2(a - .1, y - .035, .12, .01), -.004 * cr, 0]; }
  return [d, 0, 0];
}
function headPos(th, y, L, mo) {
  const [d, dy, dz] = headDisp(th, y, L, mo); const p = HS(y, th, 0);
  const jaw = (L.jaw ?? 1) - 1; const jw = 1 + jaw * sstep(-.03, -.09, y) * Math.abs(Math.sin(th)) + (L.gender === 'f' ? 0 : .04 * sstep(-.03, -.08, y));
  const n = new V3(Math.sin(th), 0, Math.cos(th)); return [p.x * jw + n.x * d, p.y + dy, p.z + n.z * d + dz];
}
function headGeometry(L) {
  const key = 'head2_' + ['nose', 'lips', 'mouthW', 'eyeSize', 'jaw', 'fat'].map(k => (+(L[k] ?? 1)).toFixed(2)).join('_') + L.gender;
  return gcache(key, () => {
    const NU = 110, NV = 96; const b = new SB();
    const yOf = v => lerp(-.119, .124, v);
    b.grid(NU, NV, (u, v) => { const th = headMapTh(u * 2 - 1), y = yOf(v); const p = headPos(th, y, L); const w = y < -.09 && Math.abs(th) > 1.4 ? nw({ head: .8, neck: .2 }) : HEADW; return { p: [p[0], p[1], p[2]], uv: [u, v], w }; });
    const g = b.build(true);
    // morph targets (relative)
    const mk = mo => { const arr = new Float32Array((NU + 1) * (NV + 1) * 3); let k = 0; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const th = headMapTh(i / NU * 2 - 1), y = yOf(j / NV); const a = headPos(th, y, L), c = headPos(th, y, L, mo); arr[k++] = c[0] - a[0]; arr[k++] = c[1] - a[1]; arr[k++] = c[2] - a[2]; } return new THREE.Float32BufferAttribute(arr, 3); };
    g.morphAttributes.position = [mk('open'), mk('smile'), mk('frown')]; g.morphTargetsRelative = true;
    return g;
  });
}
// face texture: skin + makeup painted in head UV space
function faceTexture(L) {
  const key = 'face_' + JSON.stringify([L.skin, L.lip, L.lipAmt, L.gloss, L.shadow, L.shadowAmt, L.blush, L.blushAmt, L.freckles, L.facial, L.brow, L.browThick, L.browH, (L.hair || {}).c1, L.gender, L.lashes, L.mouthW, L.liner]);
  return gcache(key, () => {
    const W = 768, H = 768; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const P2 = (th, y) => [(headInvTh(th) + 1) / 2 * W, (1 - (y + .119) / .243) * H];
    const fem = L.gender === 'f', skin = new THREE.Color(L.skin);
    x.fillStyle = L.skin; x.fillRect(0, 0, W, H);
    const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(9);
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${R() < .5 ? '120,60,50' : '255,235,225'},${.02 + R() * .03})`; x.beginPath(); x.arc(R() * W, R() * H, 1 + R() * 3, 0, 7); x.fill(); }
    const blob = (th, y, rx, ry, col, a) => { const [cx, cy] = P2(th, y); const g = x.createRadialGradient(cx, cy, 0, cx, cy, rx); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); x.save(); x.translate(cx, cy); x.scale(1, ry / rx); x.translate(-cx, -cy); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rx, 0, 7); x.fill(); x.restore(); };
    const rgba = (hex) => { const k = new THREE.Color(hex); return `rgba(${k.r * 255 | 0},${k.g * 255 | 0},${k.b * 255 | 0},A)`; };
    // natural flush: cheeks, nose, ears, eyelid crease shadow, under-eye
    for (const s of [1, -1]) { blob(s * .55, -.03, 46, 34, 'rgba(210,90,90,A)', .1); blob(s * FACE.eyeTh, FACE.eyeY + .016, 30, 12, 'rgba(90,50,50,A)', .14); blob(s * FACE.eyeTh, FACE.eyeY - .017, 26, 9, 'rgba(80,50,70,A)', .1); }
    blob(0, -.03, 22, 18, 'rgba(220,100,100,A)', .1); blob(0, -.11, 60, 30, 'rgba(60,30,20,A)', .05);
    if (L.blush && L.blushAmt > 0) for (const s of [1, -1]) blob(s * .56, -.028, 56, 38, rgba(L.blush), .38 * L.blushAmt);
    if (L.shadow && L.shadowAmt > 0) for (const s of [1, -1]) { blob(s * FACE.eyeTh, FACE.eyeY + .012, 40, 18, rgba(L.shadow), .75 * L.shadowAmt); blob(s * (FACE.eyeTh + .07), FACE.eyeY + .01, 26, 12, rgba(L.shadow), .5 * L.shadowAmt); }
    // brows: hair strokes
    const bc = L.brow || mixHex((L.hair && L.hair.c1) || '#3a2618', '#000', .3); const bt = L.browThick ?? 1;
    x.strokeStyle = bc; x.lineCap = 'round';
    for (const s of [1, -1]) for (let i = 0; i < 140; i++) { const t = R(); const th = s * lerp(.15, .56, t); const y = .036 + (L.browH || 0) + .008 * Math.sin(t * Math.PI * .9 + .2) - (fem ? 0 : .002) + (R() - .5) * .007 * bt * (1 - t * .5); const [px, py] = P2(th, y); x.globalAlpha = .35 + R() * .45; x.lineWidth = .8 + R() * 1.2 * bt; x.beginPath(); x.moveTo(px, py); const ang = s * (t < .3 ? -1.1 : -.25); x.lineTo(px + Math.cos(ang) * 6 * s, py + Math.sin(ang) * 6 - 1); x.stroke(); }
    x.globalAlpha = 1;
    // lips
    const lipC = L.lip ? mixHex(L.skin, L.lip, clamp(L.lipAmt ?? .7, 0, 1) * .95) : mixHex(L.skin, '#b8585a', fem ? .42 : .25);
    const mw = (L.mouthW ?? 1);
    const pts = [[-.215 * mw, -.0645], [-.12 * mw, -.058], [-.05, -.0528], [0, -.0555], [.05, -.0528], [.12 * mw, -.058], [.215 * mw, -.0645], [.13 * mw, -.0735], [0, -.0795], [-.13 * mw, -.0735]];
    const pp = pts.map(p => P2(p[0], p[1]));
    x.fillStyle = lipC; x.beginPath(); x.moveTo(...pp[0]); for (let i = 1; i <= 6; i++) x.lineTo(...pp[i]); x.quadraticCurveTo(...P2(.15 * mw, -.078), ...pp[8]); x.quadraticCurveTo(...P2(-.15 * mw, -.078), ...pp[0]); x.fill();
    x.strokeStyle = mixHex(lipC, '#000', .35); x.lineWidth = 2.2; x.beginPath(); x.moveTo(...pp[0]); x.quadraticCurveTo(...P2(0, -.0662), ...pp[6]); x.stroke();
    if (L.gloss || L.lip) { blob(0, -.072, 18, 6, 'rgba(255,255,255,A)', L.gloss ? .55 : .18); blob(0, -.058, 14, 4, 'rgba(255,255,255,A)', L.gloss ? .3 : .08); }
    // eyeliner + lash line
    if (fem && (L.lashes ?? 1) > .6) { x.strokeStyle = 'rgba(20,14,16,.85)'; x.lineWidth = 2.6; for (const s of [1, -1]) { x.beginPath(); for (let k = 0; k <= 10; k++) { const t = k / 10; const th = s * lerp(FACE.eyeTh - .14, FACE.eyeTh + .15, t); const y = FACE.eyeY + .0095 * Math.sin(t * Math.PI) + .0035; const [px, py] = P2(th, y); k ? x.lineTo(px, py) : x.moveTo(px, py); } const [ex, ey] = P2(s * (FACE.eyeTh + .175), FACE.eyeY + .009); x.lineTo(ex, ey); x.stroke(); } }
    if (L.freckles) { x.fillStyle = 'rgba(140,80,50,.45)'; for (let i = 0; i < 90; i++) { const th = (R() - .5) * 1.3, y = -.01 - R() * .045; const [px, py] = P2(th, y); x.beginPath(); x.arc(px, py, .8 + R() * 1.6, 0, 7); x.fill(); } }
    if (!fem && L.facial && L.facial !== 'none') {
      const hc = (L.hair && L.hair.c1) || '#2a1a10'; const dens = L.facial === 'stubble' ? 900 : 2600;
      for (let i = 0; i < dens; i++) { const th = (R() - .5) * 2.6; const y = -.135 + R() * .085; const inBeard = L.facial === 'beard' || L.facial === 'stubble' ? (y < -.06 || Math.abs(th) > .65) && y < -.025 + (Math.abs(th) > 1 ? .02 : 0) : L.facial === 'goatee' ? Math.abs(th) < .3 && (y < -.08 || (y < -.048 && y > -.056)) : L.facial === 'mustache' ? Math.abs(th) < .25 && y < -.045 && y > -.056 : false; if (!inBeard) continue; const [px, py] = P2(th, y); x.strokeStyle = hc; x.globalAlpha = L.facial === 'stubble' ? .25 : .6; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .5) * 3, py + 3); x.stroke(); }
      x.globalAlpha = 1;
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  });
}
function headMat(L) { return gcache('hmat' + faceTexture(L).uuid, () => { const sk = bodySkinMat(L.skin); const m = sk.clone(); m.map = faceTexture(L); m.color.set('#ffffff'); m.normalMap = sk.normalMap; m.normalScale = new THREE.Vector2(.12, .12); m.emissive = new THREE.Color(L.skin).multiplyScalar(.03); return m; }); }
// ---------- EYES ----------
function irisTex(col) {
  return gcache('iris' + col, () => {
    const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const sc = x.createLinearGradient(0, 0, 0, H); sc.addColorStop(0, '#f6f3ee'); sc.addColorStop(.55, '#f0e8e4'); sc.addColorStop(1, '#e8c8c0'); x.fillStyle = sc; x.fillRect(0, 0, W, H);
    const ir = H * .2, pu = H * .075; const base = new THREE.Color(col);
    for (let i = 0; i < W; i++) { const k = .7 + Math.random() * .5; const cc = base.clone().multiplyScalar(k); x.fillStyle = '#' + cc.getHexString(); x.fillRect(i, pu, 1, ir - pu); }
    const g = x.createLinearGradient(0, pu, 0, ir); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(.35, 'rgba(255,240,200,.18)'); g.addColorStop(.8, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,10,.75)'); x.fillStyle = g; x.fillRect(0, pu, W, ir - pu);
    x.fillStyle = '#050405'; x.fillRect(0, 0, W, pu);
    x.strokeStyle = 'rgba(190,60,60,.25)'; for (let i = 0; i < 14; i++) { x.lineWidth = .6; x.beginPath(); const sx = Math.random() * W; x.moveTo(sx, H); x.lineTo(sx + (Math.random() - .5) * 20, H * .55); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
function lashTex() { return gcache('lashtex', () => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#0c0808'; x.lineCap = 'round'; for (let i = 0; i < 120; i++) { const px = 4 + Math.random() * 248; x.globalAlpha = .6 + Math.random() * .4; x.lineWidth = 1 + Math.random() * 1.3; x.beginPath(); x.moveTo(px, 64); x.quadraticCurveTo(px + 4, 30, px + 10 + Math.random() * 8, 4 + Math.random() * 20); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }); }
function buildEyes(J, L, headBone) {
  const fem = L.gender === 'f'; const es = L.eyeSize ?? 1; const r = .0121 * es;
  const eyeM = gcache('eyeM' + L.eye, () => new THREE.MeshStandardMaterial({ map: irisTex(L.eye || '#5a3a1a'), roughness: .3 }));
  const corneaM = gcache('cornea', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .03, metalness: 0, transparent: true, opacity: .14, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.2, depthWrite: false }));
  const lidC = L.shadow && L.shadowAmt > 0 ? mixHex(L.skin, L.shadow, .35 * L.shadowAmt) : mixHex(L.skin, '#8a5050', .1);
  const lidM = gcache('lid' + lidC, () => new THREE.MeshPhysicalMaterial({ color: lidC, roughness: .5, sheen: .4, sheenColor: new THREE.Color(lidC).lerp(new THREE.Color('#ff6050'), .4) }));
  const lashM = gcache('lashM', () => new THREE.MeshStandardMaterial({ map: lashTex(), transparent: true, alphaTest: .25, side: THREE.DoubleSide, roughness: .8, depthWrite: true }));
  const eyeball = gcache('eyeG' + r.toFixed(5), () => { const g = new THREE.SphereGeometry(r, 28, 18); g.rotateX(Math.PI / 2); return g; });
  const cornea = gcache('corG' + r.toFixed(5), () => { const g = new THREE.SphereGeometry(r * 1.025, 24, 12, 0, Math.PI * 2, 0, Math.PI * .32); g.rotateX(Math.PI / 2); return g; });
  const lidG = gcache('lidG' + r.toFixed(5), () => new THREE.SphereGeometry(r * 1.09, 26, 10, 0, Math.PI * 2, 0, Math.PI * .37));
  const lidLow = gcache('lidL' + r.toFixed(5), () => new THREE.SphereGeometry(r * 1.07, 26, 8, 0, Math.PI * 2, Math.PI * .62, Math.PI * .38));
  const lashG = gcache('lashG' + r.toFixed(5) + (fem ? 1 : 0) + (L.lashes ?? 1), () => { const len = (fem ? .0065 : .0035) * (L.lashes ?? 1) + .0015; const A = Math.PI * .37, R0 = r * 1.09; const pos = [], uv = [], ix = []; const N = 14; for (let i = 0; i <= N; i++) { const t = i / N, ph = lerp(-1.25, 1.25, t); const base = new V3(R0 * Math.sin(A) * Math.sin(ph), R0 * Math.cos(A), R0 * Math.sin(A) * Math.cos(ph)); const out = base.clone().normalize().multiplyScalar(.55).add(new V3(0, .75, .25)).normalize(); const l = len * (.55 + .45 * Math.sin(t * Math.PI)) * (t > .5 ? 1.15 : 1); const tip = base.clone().addScaledVector(out, l); pos.push(base.x, base.y, base.z, tip.x, tip.y, tip.z); uv.push(t, 0, t, 1); if (i < N) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; });
  J.eyes = []; J.lids = []; J.eyeballs = [];
  for (const s of [1, -1]) {
    const th = s * FACE.eyeTh; const spv = HS(FACE.eyeY, th, 0); const sp = [spv.x, spv.y, spv.z - .0035];
    const n = new V3(Math.sin(th), 0, Math.cos(th));
    const eg = new THREE.Group(); eg.position.set(sp[0] - n.x * (r * 1.02), sp[1], sp[2] - n.z * (r * 1.02) + .0015); eg.rotation.y = th * .45; headBone.add(eg);
    const ball = new THREE.Group(); eg.add(ball); const em = new THREE.Mesh(eyeball, eyeM); ball.add(em); ball.add(new THREE.Mesh(cornea, corneaM));
    const up = new THREE.Group(); eg.add(up); const lm = new THREE.Mesh(lidG, lidM); up.add(lm); const lash = new THREE.Mesh(lashG, lashM); up.add(lash);
    const lo = new THREE.Group(); eg.add(lo); lo.add(new THREE.Mesh(lidLow, lidM));
    up.userData.open = -.42; up.rotation.x = -.42; lo.userData.open = 0;
    J.eyes.push(eg); J.lids.push(up, lo); J.eyeballs.push(ball);
    for (const m of [em, lm]) m.castShadow = false;
  }
  // mouth interior + teeth
  const mp = headPos(0, -.067, L);
  const mouth = new THREE.Mesh(gcache('mouthIn', () => new THREE.SphereGeometry(.02, 16, 10)), gcache('mouthM', () => new THREE.MeshStandardMaterial({ color: '#3a1218', roughness: .8 }))); mouth.scale.set(1.15, .55, .5); mouth.position.set(0, mp[1] - .003, mp[2] - .014); headBone.add(mouth);
  const teeth = new THREE.Mesh(gcache('teethG', () => new THREE.TorusGeometry(.018, .0035, 6, 18, Math.PI * .8)), gcache('teethM', () => new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: .25 }))); teeth.rotation.set(Math.PI / 2, 0, Math.PI * .1); teeth.position.set(0, mp[1] + .001, mp[2] - .021); teeth.scale.set(1, 1, .6); headBone.add(teeth);
  // ears
  const earM = bodySkinMat(L.skin);
  for (const s of [1, -1]) { const ep = HS(-.006, s * Math.PI / 2, -.003); const g = new THREE.Group(); g.position.set(ep.x, ep.y, ep.z - .004); g.rotation.y = s * .25; headBone.add(g);
    const outer = new THREE.Mesh(gcache('earO', () => { const gg = new THREE.SphereGeometry(.024, 16, 12); gg.scale(.32, 1, .62); return gg; }), earM); g.add(outer);
    const rim = new THREE.Mesh(gcache('earR', () => new THREE.TorusGeometry(.016, .0035, 6, 16, Math.PI * 1.4)), earM); rim.rotation.set(0, s * Math.PI / 2, Math.PI * .65); rim.position.set(s * .004, .004, 0); rim.scale.set(1, 1.35, 1); g.add(rim); }
}
// ---------- HAIR (strand cards + guide sheets) ----------
function strandTex(kind) {
  return gcache('strand2' + kind, () => {
    const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.clearRect(0, 0, W, H);
    const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(kind === 'curl' ? 77 : kind === 'hl' ? 55 : 31);
    if (kind === 'cap') { x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, W, H); }
    const n = kind === 'cap' ? 1100 : 900;
    for (let i = 0; i < n; i++) {
      const edge = Math.min(1, Math.min(i / n, 1) * 3);
      const px = kind === 'cap' ? R() * W : W * (.5 + (R() - .5) * (.25 + .75 * Math.sqrt(R()))), len = kind === 'cap' ? H : H * (.55 + R() * .45);
      let v = 130 + R() * 125 | 0; if (kind === 'hl' && R() < .12) v = 255;
      const a = kind === 'cap' ? .85 : .5 + R() * .5;
      x.strokeStyle = `rgba(${v},${v},${v},${a})`; x.lineWidth = .8 + R() * (kind === 'cap' ? 2.2 : 1.8);
      x.beginPath(); x.moveTo(px, -2); const wob = kind === 'curl' ? 10 : 2, ph = R() * 6; for (let y = 0; y <= len; y += 12) x.lineTo(px + Math.sin(y * (kind === 'curl' ? .05 : .012) + ph) * wob, y); x.stroke();
    }
    if (kind !== 'cap') { // soften the side edges + taper tips
      x.globalCompositeOperation = 'destination-out';
      const g = x.createLinearGradient(0, H * .55, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.95)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const gs = x.createLinearGradient(0, 0, W, 0); gs.addColorStop(0, 'rgba(0,0,0,.7)'); gs.addColorStop(.2, 'rgba(0,0,0,0)'); gs.addColorStop(.8, 'rgba(0,0,0,0)'); gs.addColorStop(1, 'rgba(0,0,0,.7)'); x.fillStyle = gs; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-over';
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  });
}
function hairCardMat(kind) { return gcache('hcard2' + kind, () => { const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, map: strandTex(kind), alphaTest: .38, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .5, metalness: 0, envMapIntensity: .55, anisotropy: .5, anisotropyRotation: Math.PI / 2 }); return m; }); }
function hairCapMat() { return gcache('hcap2', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, map: strandTex('cap'), roughness: .6, envMapIntensity: .45, anisotropy: .4, anisotropyRotation: Math.PI / 2 })); }
// hairline (head-local y) by |theta|
const HAIRLINE = [[0, .074], [.45, .071], [.8, .055], [1.15, .035], [1.38, .004], [1.55, .008], [1.8, -.018], [2.2, -.06], [2.6, -.085], [3.15, -.094]];
const hlY = a => curve(HAIRLINE, a);
function scalpN(p) { return new V3(p.x * 1.15, (p.y - .005) * .95, (p.z + .006) * .95).normalize(); }
function scalpPt(th, y, h) { const p = HS(clamp(y, -.118, .1235), th, 0); return p.clone().addScaledVector(scalpN(p), h); }
// body proxy in head-local space (neck, shoulders, back, chest)
function collide(q, h, pref) {
  if (q.y > -.122) { const th = Math.atan2(q.x, q.z + .006); const s = HS(clamp(q.y, -.118, .1235), th, 0); const cz = -.006; const dq = Math.hypot(q.x, q.z - cz), ds = Math.hypot(s.x, s.z - cz) + h; if (q.y < .118 && dq < ds) { const k = ds / Math.max(1e-4, dq); q.x *= k; q.z = cz + (q.z - cz) * k; }
    if (q.y >= .1) { const c0 = new V3(0, .0, -.008); const top = .124 + h; const d = q.clone().sub(c0); const rr = Math.hypot(d.x / .62, d.y, d.z / .8); if (rr < top) { const k = top / Math.max(rr, 1e-4); q.copy(c0).add(d.multiplyScalar(k)); } } }
  if (q.y < .055 && q.y > -.2 && q.z > -.01 && Math.abs(q.x) < .082 + h * .5) q.x = Math.sign(q.x || 1) * (.082 + h * .5); // keep off the face
  if (q.y < -.07) {
    const t = sstep(-.2, -.265, q.y); const ax = lerp(.058, .185, t) + h, az = lerp(.058, .1, sstep(-.2, -.32, q.y)) + h, cz = lerp(-.008, -.018, t);
    const e = (q.x / ax) ** 2 + ((q.z - cz) / az) ** 2;
    if (e < 1) { if (t > .3 && Math.abs(q.x) < ax * .97) { const side = pref || (q.z >= cz ? 1 : -1); q.z = cz + side * az * Math.sqrt(Math.max(0, 1 - (q.x / ax) ** 2)); } else { const k = 1 / Math.sqrt(Math.max(e, 1e-4)); q.x *= k; q.z = cz + (q.z - cz) * k; } }
    if (q.y > -.3 && q.y < -.21 && Math.abs(q.x) < ax && t > 0 && t < 1) { /* rides over the shoulder slope */ }
  }
  return q;
}
function strand(root, dir0, o) {
  const pts = [root.clone()]; let p = root.clone(), dir = dir0.clone().normalize();
  const N = o.seg || 12, ds = o.len / N; const h = o.h;
  for (let i = 1; i <= N; i++) {
    if (o.tie) { const to = o.tie.clone().sub(p); if (to.length() < ds * .8) { pts.push(o.tie.clone()); break; } dir.lerp(to.normalize(), .35 + i * .08).normalize(); }
    else { const k = o.stiff ?? .6; dir.multiplyScalar(k).addScaledVector(new V3(0, -1, 0), (1 - k) * (o.grav ?? 1)); if (o.up) dir.y += o.up; if (o.out) dir.add(scalpN(p).multiplyScalar(o.out)); dir.normalize(); }
    if (o.jit) dir.add(new V3((Math.random() - .5) * o.jit, (Math.random() - .5) * o.jit * .4, (Math.random() - .5) * o.jit)).normalize();
    const q = p.clone().addScaledVector(dir, ds); if (!o.noCol) collide(q, (o.tie ? .003 : h) * (i < 2 ? .5 : 1), o.pref);
    if (o.hem !== undefined && q.y < o.hem) { const f = (p.y - o.hem) / Math.max(1e-5, p.y - q.y); q.lerpVectors(p, q, clamp(f, 0, 1)); pts.push(q); break; }
    dir = q.clone().sub(p).normalize(); p = q; pts.push(q.clone());
  }
  return pts;
}
function resample(pts, M) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = L[L.length - 1] || 1e-5, out = []; let k = 0; for (let j = 0; j < M; j++) { const d = T * j / (M - 1); while (k < L.length - 2 && L[k + 1] < d) k++; const f = (d - L[k]) / Math.max(1e-6, L[k + 1] - L[k]); out.push(pts[k].clone().lerp(pts[Math.min(k + 1, pts.length - 1)], clamp(f, 0, 1))); } return out; }
function shapePts(pts, o) { // waves / curls along the strand
  if (!o.wave && !o.curl) return pts; let dist = 0;
  return pts.map((p, i) => { if (i) dist += p.distanceTo(pts[i - 1]); const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const t = b.clone().sub(a).normalize(); const out = p.y > -.12 ? scalpN(p) : new V3(p.x, 0, p.z + .01).normalize(); const side = new V3().crossVectors(t, out).normalize(); const q = p.clone(); const fade = sstep(.03, .1, dist);
    if (o.wave) { const w = Math.sin(dist * o.wave.f + o.ph); q.addScaledVector(side, w * o.wave.a * fade).addScaledVector(out, Math.abs(w) * o.wave.a * .5 * fade); }
    if (o.curl) { const ang = dist * o.curl.f + o.ph; q.addScaledVector(side, Math.cos(ang) * o.curl.r * fade).addScaledVector(out, (1 + Math.sin(ang)) * o.curl.r * .7 * fade); }
    return q; });
}
function cardFrom(b, pts, w0, col, u0, o = {}) {
  pts = shapePts(pts, o); const N = pts.length - 1; if (N < 1) return; const base = b.n;
  for (let i = 0; i <= N; i++) { const t = i / N; const p = pts[i]; const a = pts[Math.max(0, i - 1)], bb = pts[Math.min(N, i + 1)]; const tan = bb.clone().sub(a).normalize(); const out = p.y > -.12 ? scalpN(p) : new V3(p.x, 0, p.z + .01).normalize(); const side = new V3().crossVectors(tan, out).normalize(); if (o.twist) side.applyAxisAngle(tan, o.twist * t);
    const w = w0 * (1 - .55 * t * t) * (t < .08 && o.taper !== false ? .55 + t * 5.6 : 1); const cc = col(p, t, o.shade || 1); const lift = out.clone().multiplyScalar(o.lift || 0);
    b.vert([p.x - side.x * w / 2 + lift.x, p.y - side.y * w / 2 + lift.y, p.z - side.z * w / 2 + lift.z], [u0, t * (o.vr || 1)], HEADW, cc); b.vert([p.x + side.x * w / 2 + lift.x, p.y + side.y * w / 2 + lift.y, p.z + side.z * w / 2 + lift.z], [u0 + (o.ur || .35), t * (o.vr || 1)], HEADW, cc); }
  for (let i = 0; i < N; i++) { const a = base + i * 2; b.ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
}
function sheetFrom(b, guides, M, col, opt = {}) {
  const G = guides.map(g => shapePts(resample(g, M), Object.assign({}, opt, { ph: opt.phs ? opt.phs : 0 })));
  const K = G.length; b.grid(K - 1, M - 1, (u, v) => { const i = Math.round(u * (K - 1)), j = Math.round(v * (M - 1)); const p = G[i][j]; return { p: [p.x, p.y, p.z], uv: [u * (opt.urep || 12), v], w: HEADW, c: col(p, v, opt.shade || .85) }; }, { wrap: !!opt.closed, noAuto: true });
}
// style presets (head-local; ties given as [theta, y])
const HP = {
  pixie: { short: .06, flow: 'side', vol: .009, bangs: 'side' }, bob: { hem: -.1, vol: .014, part: .3 }, bob_bangs: { hem: -.095, vol: .014, bangs: 'blunt' }, french_bob: { hem: -.07, vol: .016, wave: { a: .006, f: 70 }, bangs: 'short' },
  lob: { hem: -.22, vol: .014, part: .35, wave: { a: .005, f: 45 }, front: .5 }, long: { hem: -.47, vol: .013, part: .1, front: .35 }, long_bangs: { hem: -.47, vol: .013, bangs: 'blunt', front: .3 }, long_curtain: { hem: -.44, vol: .015, bangs: 'curtain', layer: 1, front: .45 },
  long_waves: { hem: -.47, vol: .019, part: .4, wave: { a: .013, f: 34 }, front: .45 }, mermaid: { hem: -.68, vol: .02, wave: { a: .015, f: 30 }, part: .2, front: .5 }, beach: { hem: -.32, vol: .018, part: .45, wave: { a: .011, f: 40 }, layer: 1, front: .4 },
  hime: { hem: -.5, vol: .01, bangs: 'blunt', hime: 1 }, side_swept: { hem: -.46, vol: .015, part: .7, bangs: 'side', wave: { a: .007, f: 40 }, front: .5 }, shag: { hem: -.25, vol: .024, layer: 1, wave: { a: .009, f: 50 }, bangs: 'wispy', jit: .2 },
  wolf: { hem: -.17, vol: .026, layer: 1, jit: .3, bangs: 'wispy' }, high_pony: { tie: [Math.PI, .088], tail: .36, tailDir: [0, -.1, -1] }, pony_bangs: { tie: [Math.PI, .06], tail: .34, bangs: 'blunt' },
  low_pony: { tie: [Math.PI, -.045], tail: .3 }, side_pony: { tie: [2.0, -.035], tail: .32, tailDir: [.8, -.4, .1] }, bubble_pony: { tie: [Math.PI, .07], tail: .38, bubble: 1 },
  pigtails: { ties: [[1.85, -.03], [-1.85, -.03]], tail: .24 }, high_pigtails: { ties: [[1.55, .07], [-1.55, .07]], tail: .22, tailDir: [1, .2, -.4], bangs: 'short' },
  top_bun: { tie: [Math.PI, .118], bun: .048 }, messy_bun: { tie: [Math.PI, .098], bun: .046, flyaway: 1 }, low_bun: { tie: [Math.PI, -.045], bun: .045, bunSquash: 1 }, space_buns: { ties: [[.95, .1], [-.95, .1]], bun: .036 },
  updo: { tie: [Math.PI, .07], bun: .05, tendrils: 1 }, half_up: { hem: -.4, vol: .014, halfTie: [Math.PI, .07], wave: { a: .007, f: 40 }, front: .3 },
  braid: { tie: [Math.PI, -.03], braid: 1 }, twin_braids: { ties: [[1.9, -.03], [-1.9, -.03]], braids: 1 },
  crown_braid: { tie: [Math.PI, .07], crown: 1 }, box_braids: { tubes: { r: .0042, len: .5, n: 130 } }, locs: { tubes: { r: .0055, len: .42, n: 100 } }, afro: { afro: .175 }, afro_puff: { tie: [Math.PI, .11], puff: .09 },
  curly_long: { hem: -.36, vol: .03, curl: { r: .012, f: 115 }, front: .4 }, curly_bob: { hem: -.1, vol: .03, curl: { r: .011, f: 135 } }, curly_top: { short: .055, curl: { r: .008, f: 160 }, vol: .02, flow: 'up' },
  buzz: { capOnly: 1 }, crop: { short: .04, flow: 'fwd', vol: .006 }, quiff: { short: .06, flow: 'up', vol: .012 }, slick: { short: .075, flow: 'back', vol: .004 }, side_part: { short: .06, flow: 'side', part: .55, vol: .009 },
  messy_med: { hem: -.12, vol: .022, jit: .35, bangs: 'wispy' }, man_bun: { tie: [Math.PI, .085], bun: .038 }, mohawk: { mohawk: 1 }, bald: { bald: 1 },
};
const tiePos = (t, h = .008) => scalpPt(t[0], t[1], h);
function hairGeometry(style, c1, c2, ombre, fem) {
  const key = `hair3_${style}_${c1}_${ombre ? c2 : ''}`;
  return gcache(key, () => {
    const S = HP[style] || HP.long; if (S.bald) return null;
    const capB = new SB(), card = new SB(), curlB = new SB();
    const A = new THREE.Color(c1), Bc = new THREE.Color(ombre ? c2 : c1);
    const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(style.length * 97 + 3);
    const col = (q, t, shade = 1) => { const k = ombre ? sstep(-.05, -.4, q.y) : 0; const cc = A.clone().lerp(Bc, k); const br = (.72 + t * .32) * shade * (.92 + R() * .16); return [Math.min(1, cc.r * br), Math.min(1, cc.g * br), Math.min(1, cc.b * br)]; };
    const tied = !!(S.tie || S.ties);
    // scalp cap (opaque base)
    const capH = S.capOnly ? .0022 : S.short ? .003 + (S.vol || .006) * .45 : tied ? .0026 : .004;
    capB.grid(64, 22, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(hlY(Math.abs(th)) - .002, .1235, Math.pow(v, .75)); const p = scalpPt(th, y, capH * Math.min(1, .35 + v * 2.5)); return { p: [p.x, p.y, p.z], uv: [u * 4, v * 2.5], w: HEADW, c: col(p, .25, S.capOnly ? .8 : .75) }; }, { wrap: true });
    const part = S.part || 0;
    // direction of hair at a root, away from the part and back from the face
    const flowDir = (th, y, root, flow) => { const n0 = scalpN(root); const down = new V3(0, -1, 0).projectOnPlane(n0).normalize(); const eth = new V3(Math.cos(th), 0, -Math.sin(th)); const lat = eth.multiplyScalar(Math.sign(th - part) || 1); const back = new V3(0, 0, -1).projectOnPlane(n0).normalize(); const a = Math.abs(th);
      if (flow === 'fwd') return new V3(0, -.2, 1).projectOnPlane(n0).normalize();
      if (flow === 'back') return back.clone().addScaledVector(down, .25).normalize();
      if (flow === 'up') return new V3(0, .5, .5).projectOnPlane(n0).normalize().addScaledVector(back, .5).normalize();
      if (flow === 'side') return lat.clone().addScaledVector(down, .3).addScaledVector(back, .2).normalize();
      const frontness = sstep(1.15, .35, a) * sstep(.02, .07, y);
      return down.clone().multiplyScalar(1 - frontness * .8).addScaledVector(lat, .55 + frontness * .5).addScaledVector(back, frontness * 1.4).normalize(); };
    const sampleRoot = (opt) => { for (let k = 0; k < 30; k++) { const th = opt.thC !== undefined ? opt.thC + (R() - .5) * 2 * opt.thR : (R() - .5) * Math.PI * 2; const a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); if (opt.skipFront && a < .95 && R() < .7) continue; const y0 = hlY(a); const y = lerp(y0, .1235, Math.pow(R(), opt.topBias || 1.25)); return { th, a, y, root: scalpPt(th, y, .002) }; } return null; };
    const hemFn = (th, a) => { let hm = S.hem; if (S.layer) hm += .13 * sstep(2.3, .6, a) * (S.hem < -.2 ? 1 : .5); if (S.hime && a < 1.3 && a > .55) hm = -.105; if (S.hem > -.15) hm += -.012 * sstep(1.4, 2.8, a); return hm + (R() - .5) * (S.layer ? .03 : .012); };
    const longish = S.hem !== undefined;
    if (S.capOnly) { }
    else if (S.short) { // short cuts: thick cap + flat short cards
      for (let i = 0; i < 520; i++) { const r = sampleRoot({ topBias: 1 }); if (!r) continue; const len = S.short * (.6 + R() * .6) * (r.a > 1.6 ? .7 : 1); const pts = strand(r.root, flowDir(r.th, r.y, r.root, S.flow), { len, seg: 6, h: capH * .8 + R() * (S.vol || .006) * .6, stiff: .9, grav: .2, out: S.flow === 'up' ? .25 : 0, jit: .08 }); cardFrom(S.curl ? curlB : card, pts, .018 + R() * .008, col, R() * .6, { curl: S.curl, ph: R() * 6, lift: .001 }); } }
    else if (S.mohawk) { for (let i = 0; i < 150; i++) { const th = (R() < .5 ? 0 : Math.PI) + (R() - .5) * .3; const a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); const y = lerp(a < 1 ? .07 : -.07, .1235, R()); const root = scalpPt(th, y, .003); const pts = strand(root, scalpN(root).add(new V3(0, .2, -.3)), { len: .07 + R() * .03, seg: 5, h: .004, stiff: .95, grav: .05, noCol: true }); cardFrom(card, pts, .02, col, R() * .6, {}); } }
    else if (S.afro) afroInto(card, capB, S.afro, col, R);
    else if (S.tubes) tubesInto(capB, S, col, R, flowDir);
    else if (tied) {
      const ties = (S.ties || [S.tie]);
      for (const tdef of ties) { const T = tiePos(tdef, .004); const multi = ties.length > 1;
        // pulled strands from the scalp to the tie (cover the cap)
        for (let i = 0; i < (multi ? 260 : 420); i++) { const r = sampleRoot(multi ? { thC: Math.sign(tdef[0]) * Math.PI / 2, thR: Math.PI / 2 * 1.02, topBias: .9 } : { topBias: 1 }); if (!r) continue; const pts = strand(r.root, T.clone().sub(r.root).normalize(), { len: r.root.distanceTo(T) * 1.6 + .05, seg: 12, h: .0015 + R() * .0025, tie: T }); cardFrom(card, pts, .022 + R() * .01, col, R() * .6, { shade: .95 }); }
        if (S.tail) tailInto(card, T, tdef, S, col, R, capB);
        if (S.bun) bunInto(card, capB, T, S.bun, col, R, S);
        if (S.puff) afroInto(card, capB, S.puff, col, R, T);
        if (S.braid) { const pts = strand(T.clone(), new V3(0, -1, -.2), { len: .5, seg: 14, h: .02, stiff: .85, pref: -1 }); braidInto(capB, pts, .022, col); }
        if (S.braids) { const pts = strand(T.clone(), new V3(Math.sign(T.x) * .3, -1, .3), { len: .4, seg: 12, h: .02, stiff: .85, pref: 1 }); braidInto(capB, pts, .019, col); }
        if (S.crown) { const pts = []; for (let i = 0; i <= 40; i++) { const th = i / 40 * Math.PI * 2 - Math.PI; const a = Math.abs(th); pts.push(scalpPt(th, a < 1.2 ? .085 : lerp(.07, .02, sstep(1.2, 3.1, a)), .01)); } braidInto(capB, pts, .016, col); }
        tieInto(capB, T, col);
      }
      if (S.tendrils || S.flyaway) for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const root = scalpPt(s * (.85 + k * .05), .04 - k * .01, .003); cardFrom(card, strand(root, new V3(s * .2, -1, .25), { len: .13 + R() * .05, seg: 10, h: .006, stiff: .45 }), .012, col, R() * .6, { wave: { a: .006, f: 70 }, ph: R() * 6, shade: 1.05 }); }
    } else {
      const vol = S.vol || .012, M = Math.round(clamp(-S.hem * 32 + 10, 10, 30));
      // guide sheets (inner + outer) around the back and sides
      for (const [hk, sh] of [[.45, .7], [1, .88]]) { const guides = []; const K = 72; for (let i = 0; i < K; i++) { const u = i / (K - 1); const th = lerp(S.bangs ? -2.9 : -2.25, 0, 0) === 0 ? 0 : 0; const thh = lerp(.9, Math.PI * 2 - .9, u); const T = thh > Math.PI ? thh - Math.PI * 2 : thh; const a = Math.abs(T); const y = lerp(.112, .07, sstep(.9, 1.3, a) * sstep(2.6, 1.6, a)); const root = scalpPt(T, y, .002); const hem = S.hem + (S.layer ? .1 * sstep(2.3, .9, a) : 0) + (S.hime && a < 1.3 ? .4 : 0); const pts = strand(root, flowDir(T, y, root), { len: -hem + .2, seg: M, h: vol * hk, hem: S.hime && a < 1.25 ? -.105 : hem, stiff: .55, pref: (a < 1.75 && R() < (S.front || 0) * 1.4) ? 1 : -1 }); guides.push(pts); }
        sheetFrom(card, guides, M + 1, col, { wave: S.wave, curl: S.curl ? { r: S.curl.r * .5, f: S.curl.f } : null, shade: sh, urep: 14, ph: 0 }); }
      // strand cards
      const n = S.hem < -.3 ? 760 : 560;
      for (let i = 0; i < n; i++) { const r = sampleRoot({ skipFront: !!S.bangs }); if (!r) continue; const hem = hemFn(r.th, r.a); const pref = (r.a < 1.75 && R() < (S.front || 0)) ? 1 : -1; const pts = strand(r.root, flowDir(r.th, r.y, r.root), { len: -hem + .22, seg: S.hem < -.3 ? 20 : 13, h: .003 + R() * vol * 1.15, hem, stiff: .6, jit: S.jit, pref });
        cardFrom(S.curl ? curlB : card, pts, (S.hem < -.3 ? .032 : .026) * (.7 + R() * .6), col, R() * .6, { wave: S.wave, curl: S.curl, ph: (S.wave ? R() * .8 : R() * 6) + 0, lift: .0005 }); }
      if (S.halfTie) { const T = tiePos(S.halfTie, .012); for (let i = 0; i < 150; i++) { const r = sampleRoot({ topBias: .6 }); if (!r || r.y < .04) continue; const pts = strand(r.root, T.clone().sub(r.root).normalize(), { len: .4, seg: 10, h: .004 + vol * .9, tie: T }); cardFrom(card, pts, .024, col, R() * .6, {}); } bunInto(card, capB, T, .026, col, R, {}); }
    }
    if (S.bangs) bangsInto(card, S.bangs, col, R);
    return { cap: capB.build(true), cards: card.p.length ? card.build(true) : null, curls: curlB.p.length ? curlB.build(true) : null };
  });
}
function tailInto(b, T, tdef, S, col, R) {
  const n0 = scalpN(T); const d0 = S.tailDir ? new V3(S.tailDir[0] * Math.sign(tdef[0] || 1) * (tdef[0] < 0 && S.tailDir[0] ? 1 : 1), S.tailDir[1], S.tailDir[2]) : n0.clone().add(new V3(0, -.6, 0)); if (S.tailDir && tdef[0] < 0) d0.x = -Math.abs(d0.x); if (S.tailDir && tdef[0] > 0) d0.x = Math.abs(d0.x); d0.normalize();
  const core = strand(T.clone(), d0.clone(), { len: S.tail, seg: 16, h: .02, stiff: .82, pref: -1 });
  if (S.bubble) for (let k = 1; k < 4; k++) { const c = core[Math.round(k / 4 * (core.length - 1))]; if (c) tieInto(arguments[6] || b, c, col); }
  for (let i = 0; i < 150; i++) { const off = new V3((R() - .5), (R() - .5), (R() - .5)).normalize().multiplyScalar(.004 + R() * .012); const root = T.clone().add(off); const dir = d0.clone().add(new V3((R() - .5) * .35, (R() - .5) * .2, (R() - .5) * .35)).normalize();
    const pts = strand(root, dir, { len: S.tail * (.75 + R() * .35), seg: 16, h: .012 + R() * .012, stiff: .82, grav: 1, jit: .04, pref: -1 });
    if (S.bubble) for (let k = 1; k < pts.length; k++) { const c = core[Math.min(core.length - 1, k)]; const f = (k / (pts.length - 1)) * 4; const d = Math.min(f % 1, 1 - (f % 1)); const sq = 1 - .7 * Math.exp(-((d / .13) ** 2)) + .25 * Math.exp(-(((d - .5) / .2) ** 2)); pts[k].sub(c).multiplyScalar(sq).add(c); }
    cardFrom(b, pts, .028, col, R() * .6, { wave: S.wave, curl: S.curl, ph: R() * 6, twist: (R() - .5) * 2 });
  }
}
function bunInto(b, capB, T, r, col, R, S) {
  const n = scalpN(T).normalize(); const C = T.clone().addScaledVector(n, r * .62);
  const t1 = new V3().crossVectors(n, new V3(0, 1, 0)); if (t1.lengthSq() < 1e-3) t1.set(1, 0, 0); t1.normalize(); const t2 = new V3().crossVectors(n, t1).normalize();
  const sq = S && S.bunSquash ? .7 : 1;
  capB.grid(20, 12, (u, v) => { const ph = u * Math.PI * 2, tht = v * Math.PI; const p = C.clone().addScaledVector(t1, Math.sin(tht) * Math.cos(ph) * r * .86).addScaledVector(t2, Math.sin(tht) * Math.sin(ph) * r * .86 * sq).addScaledVector(n, Math.cos(tht) * r * .72); return { p: [p.x, p.y, p.z], uv: [u * 3, v * 2], w: HEADW, c: col(p, .45, .8) }; });
  for (let k = 0; k < 70; k++) { const ph0 = R() * Math.PI * 2, tilt = (R() - .5) * 2.6, rr = r * (.9 + R() * .2); const pts = []; for (let i = 0; i <= 16; i++) { const ph = ph0 + i / 16 * Math.PI * 1.5; const ax = new V3().addScaledVector(t1, Math.cos(ph)).addScaledVector(t2, Math.sin(ph) * sq); const lat = Math.sin(tilt) * .8; const p = C.clone().addScaledVector(ax, rr * Math.cos(lat)).addScaledVector(n, Math.sin(lat) * rr * .8); pts.push(p); } cardFrom(b, pts, .022, col, R() * .6, { taper: false }); }
}
function tieInto(capB, T, col) { const n = scalpN(T); const t1 = new V3().crossVectors(n, new V3(0, 1, 0)); if (t1.lengthSq() < 1e-3) t1.set(1, 0, 0); t1.normalize(); const t2 = new V3().crossVectors(n, t1).normalize(); capB.grid(16, 6, (u, v) => { const ph = u * Math.PI * 2, a = v * Math.PI * 2; const rr = .012 + .004 * Math.cos(a); const p = T.clone().addScaledVector(t1, Math.cos(ph) * rr).addScaledVector(t2, Math.sin(ph) * rr).addScaledVector(n, Math.sin(a) * .004 + .006); return { p: [p.x, p.y, p.z], uv: [u, v], w: HEADW, c: [.05, .05, .06] }; }); }
function braidInto(capB, path, r, col) { const cv = new THREE.CatmullRomCurve3(path.map(p => p.isVector3 ? p : new V3(...p))); const n = Math.round(cv.getLength() / (r * 1.25)); for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1); const P = cv.getPointAt(t); const tan = cv.getTangentAt(t); const side = new V3().crossVectors(tan, P.clone().setY(0).normalize()); if (side.lengthSq() < 1e-3) side.set(1, 0, 0); side.normalize(); const rr = r * (1 - t * .4); const C = P.clone().addScaledVector(side, (i % 2 ? 1 : -1) * rr * .4); const up = tan.clone(); const ax2 = new V3().crossVectors(up, side).normalize();
    capB.grid(12, 8, (u, v) => { const ph = u * Math.PI * 2, th = v * Math.PI; const tw = (i % 2 ? 1 : -1) * .5; const dirA = side.clone().applyAxisAngle(ax2, tw); const p = C.clone().addScaledVector(up, Math.cos(th) * rr * 1.25).addScaledVector(dirA, Math.sin(th) * Math.cos(ph) * rr).addScaledVector(ax2, Math.sin(th) * Math.sin(ph) * rr * .8); return { p: [p.x, p.y, p.z], uv: [u * 1.5 + (i % 2) * .3, v], w: HEADW, c: col(p, .5, .85 + .15 * Math.sin(th)) }; }, { wrap: false }); } }
function tubesInto(capB, S, col, R, flowDir) {
  const T = S.tubes;
  for (let i = 0; i < T.n; i++) { const th = (R() - .5) * Math.PI * 2; const a = Math.abs(th); const y = lerp(hlY(a) + .006, .118, Math.pow(R(), 1.2)); const root = scalpPt(th, y, .003); const pts = strand(root, flowDir(th, y, root), { len: T.len * (.85 + R() * .3), seg: 14, h: T.r + .004 + R() * .01, stiff: .55, pref: a < 1.7 && R() < .35 ? 1 : -1 }); const cv = new THREE.CatmullRomCurve3(pts); const N = 14; const fr = cv.computeFrenetFrames(N, false);
    capB.grid(6, N, (u, v) => { const j = Math.round(v * N); const P = cv.getPointAt(v); const ang = u * Math.PI * 2; const rr = T.r * (v > .96 ? .6 : 1) * (1 + .12 * Math.sin(v * 90 + ang * 2) * (S === HP.box_braids ? 1 : .4)); const nn = fr.normals[j], bb = fr.binormals[j]; return { p: [P.x + (nn.x * Math.cos(ang) + bb.x * Math.sin(ang)) * rr, P.y + (nn.y * Math.cos(ang) + bb.y * Math.sin(ang)) * rr, P.z + (nn.z * Math.cos(ang) + bb.z * Math.sin(ang)) * rr], uv: [u, v * 8], w: HEADW, c: col(P, v, .85) }; }, { noAuto: true, wrap: true }); }
}
function bangsInto(b, kind, col, R) {
  const n = kind === 'wispy' ? 40 : kind === 'short' ? 90 : 120;
  for (let i = 0; i < n; i++) {
    const t = R(); let th = lerp(-1.0, 1.0, t); const y = .078 + R() * .035; const root = scalpPt(th, y, .004); let dir = new V3(th * .25, -.35, 1).projectOnPlane(scalpN(root)).normalize();
    let hem = kind === 'short' ? .055 : .033 - Math.abs(th) * .01; let len = .13;
    if (kind === 'side') { dir.add(new V3(-1.4, -.2, 0)).normalize(); hem = .028 + t * .03; len = .16; }
    if (kind === 'curtain') { dir.add(new V3(Math.sign(th || 1) * 1.2, -.4, 0)).normalize(); hem = -.01 - (1 - Math.abs(th)) * .02; len = .17; }
    if (kind === 'wispy') hem = .03 + R() * .02;
    const pts = strand(root, dir, { len, seg: 10, h: .006 + R() * .006, hem, stiff: .75, grav: .7, jit: kind === 'wispy' ? .25 : .04 });
    cardFrom(b, pts, kind === 'wispy' ? .016 : .024, col, R() * .6, { shade: 1.02 });
  }
}
function afroInto(b, capB, r, col, R, T) {
  const C = T ? T.clone().add(scalpN(T).multiplyScalar(r * .62)) : new V3(0, .04, -.018);
  const sx = T ? 1 : 1.0, sy = T ? 1 : .9;
  for (const k of [.8, .89, .96]) capB.grid(36, 22, (u, v) => { const ph = u * Math.PI * 2, th = v * Math.PI; const nn = new V3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)); const bump = 1 + .035 * Math.sin(ph * 11 + th * 7) * Math.sin(th * 13 + ph * 3); const p = C.clone().add(new V3(nn.x * r * k * sx * bump, nn.y * r * k * sy * bump, nn.z * r * k * bump)); if (!T) { if (p.z > .02 && p.y < .07) p.z = Math.min(p.z, .02 + (p.y - .07) * -0); } return { p: [p.x, p.y, p.z], uv: [u * 5, v * 5], w: HEADW, c: col(p, .3 + k * .3, .8 + k * .2) }; });
  for (let i = 0; i < 360; i++) { const ph = R() * Math.PI * 2, th = Math.acos(1 - 2 * R()); const nn = new V3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)); if (!T && nn.z > .5 && nn.y < .45) continue; const root = C.clone().add(new V3(nn.x * r * .88 * sx, nn.y * r * .88 * sy, nn.z * r * .88)); const tng = new V3().crossVectors(nn, new V3(R() - .5, R() - .5, R() - .5)).normalize(); const pts = [0, 1, 2, 3].map(k => root.clone().addScaledVector(nn, r * .05 * k).addScaledVector(tng, Math.sin(k * 1.7) * .006)); cardFrom(b, pts, .03, col, R() * .6, { taper: false }); }
}
// transform head-local skinned hair geometry into body space and blend lower strands to the chest
function hairToBody(geo, J) {
  const g = geo.clone(); const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setXYZ(i, pos.getX(i) + HEAD_REST[0], y + HEAD_REST[1], pos.getZ(i) + HEAD_REST[2]); const k = sstep(-.11, -.27, y); if (k > 0) { si.setXYZW(i, BI.head, BI.neck, BI.chest, 0); sw.setXYZW(i, (1 - k), k * .35, k * .65, 0); } }
  g.computeBoundingSphere(); return g;
}
// ---------- CLOTHING (skinned shells) ----------
function weaveNormal() { return gcache('weaveN', () => { const t = noiseNormalTex('weave', 3200, 1.4); return t; }); }
const FAB_NOR = { denim: 'denim_fabric', denim2: 'denim_fabric', knit: 'knitted_fleece', velvet: 'velour_velvet', leather: 'fabric_leather_01', leather2: 'brown_leather', jacquard: 'quatrefoil_jacquard_fabric' };
function fabricMat(c1, c2 = '#ffffff', pat = 'solid', opts = {}) {
  const key = `fm2_${c1}_${c2}_${pat}_${opts.rep || 1}`;
  return gcache(key, () => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .82, metalness: 0, side: THREE.DoubleSide, sheen: .55, sheenRoughness: .7, sheenColor: new THREE.Color('#ffffff') });
    if (PHOTO_FAB[pat]) { m.map = photoGrayTex(PHOTO_FAB[pat]); m.color.set(c1); }
    else if (pat === 'solid') m.color.set(c1);
    else if (pat === 'satin') { m.color.set(c1); m.roughness = .32; m.sheen = 1; m.sheenRoughness = .25; m.sheenColor.set(c1).lerp(new THREE.Color('#ffffff'), .6); }
    else if (pat === 'metallic') { m.color.set(c1); m.roughness = .25; m.metalness = .85; m.sheen = 0; }
    else { m.map = patternTex(pat, c1, c2); if (pat === 'sequin') { m.metalness = .65; m.roughness = .28; m.sheen = 0; } }
    if (pat === 'velvet') { m.roughness = .95; m.sheen = 1; m.sheenRoughness = .3; m.sheenColor.set(c1).lerp(new THREE.Color('#ffffff'), .35); }
    if (pat === 'leather' || pat === 'leather2') { m.roughness = .42; m.clearcoat = .35; m.clearcoatRoughness = .4; m.sheen = .1; }
    if (m.map) { m.map = m.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(opts.rep || 3, opts.rep || 3); }
    const nm = FAB_NOR[pat] ? W3.norm(FAB_NOR[pat]) : weaveNormal(); if (nm) { m.normalMap = nm.clone ? nm : nm; m.normalScale = new THREE.Vector2(FAB_NOR[pat] ? .6 : .25, FAB_NOR[pat] ? .6 : .25); }
    if (pat === 'sequin') m.normalMap = noiseNormalTex('sequin', 4000, 3), m.normalScale = new THREE.Vector2(.6, .6);
    return m;
  });
}
function garmentGeo(key, fn) { return gcache('gar_' + key, () => { const b = new SB(); fn(b); return b.p.length ? b.build(true) : null; }); }
function pkey(P) { return [P.hip, P.waist, P.chest, P.shoulder, P.bust, P.glute, P.belly, P.leg, P.arm, P.limb, P.mus].map(v => (+v).toFixed(3)).join(','); }
function topInto(b, P, tp, sleeveOn = true) {
  if (tp.none) return;
  const fit = tp.fit === 'tight' ? .007 : tp.fit === 'loose' ? .022 : .013;
  const lenY = { bra: .3, crop: .235, waist: .165, hip: .03, tunic: -.05 }[tp.len || 'hip'] ?? .03;
  let y1 = .555, dipF = 0, dipB = 0, dipW = .8, dipP = 2;
  switch (tp.neck) { case 'v': dipF = .1 + (tp.dip || 0); dipW = .55; dipP = 1; break; case 'scoop': dipF = .075; dipW = 1.1; break; case 'square': y1 = .5; dipF = .065; dipW = 1.3; break; case 'tube': y1 = .43; break; case 'off': y1 = .45; break; case 'halter': dipB = .22; dipF = .05; dipW = .4; break; case 'turtle': y1 = .66; break; case 'collar': y1 = .565; break; }
  if (tp.low) y1 = tp.low + .04;
  const smooth = tp.fit !== 'tight' || tp.neck === 'crew' || tp.neck === 'turtle';
  b.grid(56, 40, (u, v) => { const th = (u - .5) * Math.PI * 2; const at = Math.abs(th); let top = y1; if (dipF) top -= dipF * Math.pow(Math.max(0, 1 - at / dipW), dipP); if (dipB) top -= dipB * Math.pow(Math.max(0, 1 - (Math.PI - at) / 1), 1.2); const yr = lerp(lenY, top, v); const p = torsoPt(P, th, yr, fit, { cloth: 1, smooth, flare: tp.fit === 'loose' ? .08 : 0, flareY: .2 }); return { p, uv: [u * 3, p[1] * 3], w: torsoW(P, p[0], p[1]) }; });
  if (!sleeveOn || tp.neck === 'tube') return;
  const sl = tp.sleeve || 'none'; if (sl === 'none') return;
  const yEnd = { cap: 1.36, short: 1.24, puff: 1.3, elbow: 1.09, long: .875, bell: .86 }[sl] || 1.24;
  const yTop = tp.neck === 'off' ? 1.4 : 1.452;
  for (const side of [1, -1]) b.grid(24, 26, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(yTop, yEnd, v); const p = armPt(P, side, th, y, fit * .8 + .004, { cloth: 1, bell: sl === 'bell' ? .14 : 0, puff: sl === 'puff' ? .03 : 0 }); return { p, uv: [u * 2, y * 3], w: armW(side, y) }; });
}
function pantsInto(b, P, pp) {
  const rise = pp.rise === 'high' ? .22 : .13; const off = pp.leg === 'tight' || pp.leg === 'skinny' ? .005 : .011;
  b.grid(56, 18, (u, v) => { const th = (u - .5) * Math.PI * 2; const yr = lerp(-.095, rise, v); const p = torsoPt(P, th, yr, Math.min(off, .006) + .002, { cloth: 1 }); return { p, uv: [u * 3, p[1] * 3], w: torsoW(P, p[0], p[1]) }; });
  if (pp.len === 'brief') return;
  const hemY = { hot: .8, short: .72, mid: .62, capri: .26, ankle: .1, full: .045 }[pp.len || 'full'] ?? .045;
  const wide = pp.leg === 'wide' ? .03 : pp.leg === 'straight' ? .01 : 0, flare = pp.leg === 'flare' ? .14 : 0, cuff = pp.leg === 'jogger' ? .012 : 0;
  for (const side of [1, -1]) b.grid(28, 50, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(.99, hemY, v); const p = legPt(P, side, th, y, off, { cloth: 1, wide, flare, cuff }); return { p, uv: [u * 2, y * 3], w: legW(side, y) }; });
}
function skirtInto(b, P, sp) {
  const top = (sp.from ?? .2) + .03, layers = sp.layers || 1;
  for (let l = 0; l < layers; l++) {
    const len = sp.len * (1 - l * .12) + (top - .2), fl = sp.flare * (1 + l * .15);
    b.grid(72, 34, (u, v) => {
      const th = (u - .5) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); const y = top - v * (len + .08);
      let r = Math.max(curve(P.keys2 || (extKeys(P), P.keys2), Math.max(y, -.07)) + .01, P.hip + .012 + (y < 0 ? .03 : 0));
      if (y < top) r = Math.max(r, lerp(curve(P.keys2, top) + .008, P.hip + .03, sstep(top, -.05, y)));
      r += Math.max(0, Math.min(.02, top) - y) * fl;
      if (sp.mermaid && y < -.5) r += (-.5 - y) * .9;
      if (sp.pleat) r += Math.abs(Math.sin(th * sp.pleat / 2)) * .012 * v;
      if (sp.wave) r += (Math.sin(th * sp.wave) * .6 + Math.sin(th * sp.wave * 2.3 + 1) * .4) * .014 * v * v;
      const d = y > 0 ? curve(P.dkeys2, y) : lerp(curve(P.dkeys2, 0), .86, sstep(0, -.25, y));
      const p = [r * s, .91 + y - l * .012, r * c * d + (P.belly && c > 0 && y > .05 ? P.belly * .7 * c : 0)];
      return { p, uv: [u * 3, y * 3], w: skirtW(P, p[0], p[1], top) };
    });
  }
}
function outerInto(b, P, op) {
  const off = op.kind === 'puffer' ? .045 : op.fluffy ? .04 : .027; const y0 = .2 - (op.len || 0) - .1, open = op.kind === 'puffer' ? 0 : .3;
  b.grid(48, 40, (u, v) => { const th = lerp(open, Math.PI * 2 - open, u) - Math.PI + Math.PI; const thh = th > Math.PI ? th - Math.PI * 2 : th; const yr = lerp(Math.max(y0, -.62), .53, v); let p; if (yr > -.02) { p = torsoPt(P, thh, yr, off + (op.kind === 'puffer' ? Math.abs(Math.sin(yr * 50)) * .01 : 0), { cloth: 1, smooth: 1 }); } else { const r = Math.max(P.hip + off, P.hip + off + (-yr) * .25); p = [r * Math.sin(thh), .91 + yr, r * Math.cos(thh) * .85]; } return { p, uv: [u * 3, p[1] * 3], w: yr < -.02 ? skirtW(P, p[0], p[1], .0) : torsoW(P, p[0], p[1]) }; }, { wrap: open === 0 });
  for (const side of [1, -1]) b.grid(24, 30, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(1.455, .88, v); const p = armPt(P, side, th, y, off * .75 + .01, { cloth: 1 }); return { p, uv: [u * 2, y * 3], w: armW(side, y) }; });
}
function socksInto(b, P, sp) {
  const top = sp.kind === 'tights' ? .99 : .04 + sp.h;
  for (const side of [1, -1]) { b.grid(26, 40, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(top, .03, v); const p = legPt(P, side, th, y, .0018, { cloth: 1 }); return { p, uv: [u * 3, y * 6], w: legW(side, y) }; }); b.grid(20, 22, (u, v) => { const th = (u - .5) * Math.PI * 2; const p = footPt(P, side, th, v, .0018); return { p, uv: [u * 3, v * 2], w: footW(side, p[1]) }; }); }
  if (sp.kind === 'tights') b.grid(48, 10, (u, v) => { const th = (u - .5) * Math.PI * 2; const yr = lerp(-.095, .12, v); const p = torsoPt(P, th, yr, .0018, { cloth: 1 }); return { p, uv: [u * 3, p[1] * 6], w: torsoW(P, p[0], p[1]) }; });
}
function shoesInto(b, sole, P, sp) {
  const heel = sp.heel || 0, plat = sp.platform || 0; const lift = heel ? Math.min(.04, heel * .3) : 0;
  for (const side of [1, -1]) {
    const L = side > 0 ? 'L' : 'R';
    if (sp.kind === 'sandal') { for (const zz of [.04, .1, .15]) b.grid(16, 2, (u, v) => { const th = (u - .5) * Math.PI * 1.6; const s = (zz + .05) / .235 + v * .03; const p = footPt(P, side, th, s, .003); return { p, uv: [u, v], w: footW(side, p[1]) }; }, { wrap: false }); }
    else b.grid(24, 30, (u, v) => { const th = (u - .5) * Math.PI * 2; let s = v; const off = sp.kind === 'sneaker' || sp.kind === 'boot' ? .007 : .004; const p = footPt(P, side, th, s, off, { long: sp.kind === 'heel' ? 1.04 : 1.03 }); if (sp.kind === 'heel' && p[1] > .03 && s > .25 && s < .8 && Math.cos(th) > .2) p[1] = Math.min(p[1], .035 + (1 - s) * .02); if ((sp.kind === 'flat' || sp.kind === 'slipper') && p[1] > .045 && s > .3) p[1] = .045; return { p, uv: [u * 2, v * 2], w: footW(side, p[1]) }; });
    // sole
    const so = (sp.sole || .012) + plat;
    sole.grid(22, 10, (u, v) => { const th = (u - .5) * Math.PI * 2; const s = v; const z = -.055 + s * .25; const hw = curve([[0, .02], [.08, .03], [.5, .043], [.8, .044], [1, .015]], s); const y = (Math.sin(th) > 0 ? 0 : -so) + .002; return { p: [side * (.08 + s * .008) + hw * Math.cos(th), y, z], uv: [u, v], w: nw({ ['an' + L]: 1 }) }; });
    if (sp.kind === 'boot') { const top = .04 + Math.min(sp.h, .95); b.grid(26, 36, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(top, .05, v); const p = legPt(P, side, th, y, .009, { cloth: 1, wide: .004 }); return { p, uv: [u * 2, y * 3], w: legW(side, y) }; }); }
    if (sp.high) b.grid(24, 8, (u, v) => { const th = (u - .5) * Math.PI * 2; const y = lerp(.04 + sp.high, .05, v); const p = legPt(P, side, th, y, .01, { cloth: 1 }); return { p, uv: [u * 2, y * 3], w: legW(side, y) }; });
  }
}
// ---------- BUILD ----------
AV.build = function (look, age, outfit) {
  const P = bodyParams(look, age);
  const ageScale = { baby: .3, child: .62, teen: .93, ya: 1, adult: 1, elder: .97 }[age] || 1;
  const H = (look.gender === 'f' ? 1.0 : 1.05) * (look.height ?? 1);
  const root = new THREE.Group(); root.name = 'avatar';
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(ageScale * H);
  const { bones, skel } = makeSkeleton(P, body);
  const J = Object.assign({ root, body, P, look, age, heel: 0, skirts: [], skel }, bones);
  J.torso = null;
  const skinM = bodySkinMat(look.skin);
  const bodyMesh = skinned(bodyGeometry(P), skinM, skel, body); J.bodyMesh = bodyMesh;
  const hg = headGeometry(look).clone(); const hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) hp.setXYZ(i, hp.getX(i) + HEAD_REST[0], hp.getY(i) + HEAD_REST[1], hp.getZ(i) + HEAD_REST[2]); hg.computeBoundingSphere();
  const headMesh = skinned(hg, headMat(look), skel, body); headMesh.morphTargetInfluences = [0, 0, 0]; J.headMesh = headMesh;
  J.face = new THREE.Group(); bones.head.add(J.face);
  buildEyes(J, look, bones.head);
  // hair
  const hair = look.hair || {}; const fem = look.gender === 'f';
  const hgeo = hairGeometry(hair.style || 'long', hair.c1 || '#3a2618', hair.c2, !!hair.ombre, fem);
  if (hgeo) { const cm = hairCapMat(); const capMesh = skinned(hairToBody(hgeo.cap, J), cm, skel, body); J.hairMesh = capMesh;
    if (hgeo.cards) { skinned(hairToBody(hgeo.cards, J), hairCardMat(hair.hl ? 'hl' : 'n'), skel, body); }
    if (hgeo.curls) skinned(hairToBody(hgeo.curls, J), hairCardMat('curl'), skel, body); }
  J.anim = { t: Math.random() * 10, blink: 2 + Math.random() * 3, cur: {} };
  if (outfit) dressAvatar2(J, outfit, look);
  // apply child/baby head scale after binding
  const hs = age === 'child' ? 1.2 : age === 'teen' ? 1.04 : age === 'baby' ? 1.5 : 1; bones.head.scale.setScalar(hs);
  root.userData.J = J;
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) { o.castShadow = o.castShadow !== false && !o.userData.noShadow; } });
  return root;
};
function dressAvatar2(J, outfit, look) {
  const P = J.P, skel = J.skel, body = J.body; const pk = pkey(P);
  const addSk = (geo, mat) => { if (!geo) return null; return skinned(geo, mat, skel, body); };
  const mat = (it, sel) => fabricMat(sel.c1 || it.c1 || '#3a5a9a', sel.c2 || '#ffffff', sel.pat || it.pat || 'solid');
  let top = null, bottom = null, full = null;
  if (outfit.full && CLOTH_BY[outfit.full.id]) full = CLOTH_BY[outfit.full.id];
  else { if (outfit.top && CLOTH_BY[outfit.top.id]) top = CLOTH_BY[outfit.top.id]; if (outfit.bottom && CLOTH_BY[outfit.bottom.id]) bottom = CLOTH_BY[outfit.bottom.id]; }
  const rig = [];
  if (outfit.socks && CLOTH_BY[outfit.socks.id]) { const it = CLOTH_BY[outfit.socks.id], sel = outfit.socks; const m = it.p.net ? fabricMat(sel.c1 || '#16161a', '#000', 'lace') : gcache('sock' + (sel.c1 || '#2a2226') + it.p.kind, () => new THREE.MeshPhysicalMaterial({ color: sel.c1 || '#2a2226', roughness: .6, sheen: .8, sheenRoughness: .4, sheenColor: new THREE.Color('#ffffff'), transparent: it.p.kind === 'tights', opacity: it.p.kind === 'tights' ? .62 : 1 })); addSk(garmentGeo('sock' + it.id + pk, b => socksInto(b, P, it.p)), m); }
  if (full) {
    const sel = outfit.full, m = mat(full, sel);
    addSk(garmentGeo('full_top' + full.id + pk, b => topInto(b, P, Object.assign({ len: full.p.skirt ? 'waist' : 'hip' }, full.p.top))), m);
    if (full.p.skirt) addSk(garmentGeo('full_sk' + full.id + pk, b => skirtInto(b, P, full.p.skirt)), m);
    if (full.p.pants) addSk(garmentGeo('full_pa' + full.id + pk, b => pantsInto(b, P, full.p.pants)), m);
    if (full.p.blazer) addSk(garmentGeo('blz' + pk, b => outerInto(b, P, { kind: 'blazer', len: .1 })), mat(full, sel));
    rigTop(J, full.p.top, sel, full, m);
  } else {
    if (top) { const m = mat(top, outfit.top); addSk(garmentGeo('top' + top.id + pk, b => topInto(b, P, top.p)), m); rigTop(J, top.p, outfit.top, top, m); }
    if (bottom) { const m = mat(bottom, outfit.bottom); addSk(garmentGeo('bot' + bottom.id + pk, b => bottom.p.kind === 'skirt' ? skirtInto(b, P, bottom.p) : pantsInto(b, P, bottom.p)), m); }
    if (!top && !bottom) { const um = fabricMat('#e8e0d8'); addSk(garmentGeo('under' + pk + P.fem, b => { pantsInto(b, P, { len: 'brief', leg: 'tight' }); if (P.fem) topInto(b, P, { neck: 'scoop', len: 'bra', fit: 'tight' }); }), um); }
  }
  if (outfit.outer && CLOTH_BY[outfit.outer.id]) { const it = CLOTH_BY[outfit.outer.id]; addSk(garmentGeo('out' + it.id + pk, b => outerInto(b, P, it.p)), mat(it, outfit.outer)); if (it.p.kind === 'blazer' || it.p.kind === 'coat') for (const s of [1, -1]) { const lp = new THREE.Mesh(new THREE.BoxGeometry(.035, .15, .006), mat(it, outfit.outer)); lp.position.set(s * .055, .14, curve(P.keys, .48) * .62 + .035); lp.rotation.set(-.25, 0, s * .35); J.chest.add(lp); } }
  // shoes
  const ssel = outfit.shoes && CLOTH_BY[outfit.shoes.id] ? outfit.shoes : { id: 'barefoot' }; const sit = CLOTH_BY[ssel.id] || CLOTH_BY.barefoot; const sp = sit.p;
  if (sp.kind !== 'none') {
    const sm = fabricMat(ssel.c1 || sit.c1 || '#e8e4dc', ssel.c2 || '#ffffff', ssel.pat || (sp.kind === 'sneaker' ? 'solid' : 'leather'));
    const soleM = gcache('sole' + (sp.kind === 'sneaker' ? 'w' : 'b'), () => new THREE.MeshStandardMaterial({ color: sp.kind === 'sneaker' ? '#f2f2ee' : '#1a1a1a', roughness: .7 }));
    const sb = new SB(), so = new SB(); shoesInto(sb, so, P, sp);
    addSk(gcache('shoe' + sit.id + pk, () => sb.build(true)), sm); addSk(gcache('sole' + sit.id + pk, () => so.build(true)), soleM);
    J.heel = (sp.heel || 0) + (sp.platform || 0);
    for (const L of ['L', 'R']) { J['an' + L].userData.pitch = sp.heel ? -Math.min(.45, sp.heel * 3.8) : 0; if (sp.heel) { const hg = sp.wedge ? new THREE.BoxGeometry(.05, sp.heel, .08) : new THREE.CylinderGeometry(sp.thin ? .005 : .011, sp.thin ? .004 : .009, sp.heel, 10); const hm = new THREE.Mesh(hg, sp.wedge ? sm : soleM); hm.position.set(0, -.04 - sp.heel / 2 + .002, -.04); J['an' + L].add(hm); } }
  }
  // accessories reuse rigid builder
  const add = (parent, geo, m, pos, scl, rot) => { const ms = new THREE.Mesh(geo, m); if (pos) ms.position.set(pos[0], pos[1], pos[2]); if (scl) ms.scale.set(scl[0], scl[1], scl[2]); if (rot) ms.rotation.set(rot[0], rot[1], rot[2]); ms.castShadow = true; parent.add(ms); return ms; };
  const Jx = Object.assign({}, J, { face: J.face });
  buildAccessories(Jx, outfit, add, P);
}
function rigTop(J, tp, sel, it, m) {
  if (!tp || tp.none) return; const P = J.P;
  const add = (parent, geo, mm, pos, rot) => { const ms = new THREE.Mesh(geo, mm); ms.position.set(...pos); if (rot) ms.rotation.set(...rot); ms.castShadow = true; parent.add(ms); return ms; };
  if (tp.straps) for (const s of [1, -1]) add(J.chest, new THREE.TorusGeometry(.075, tp.straps * .5 + .003, 6, 16, Math.PI), m, [s * P.shoulder * .55, .13, -.005], [0, Math.PI / 2, 0]);
  if (tp.neck === 'halter') add(J.neck, new THREE.TorusGeometry(.052, .008, 6, 18), m, [0, .03, 0], [Math.PI / 2 - .5, 0, 0]);
  if (tp.neck === 'collar') for (const s of [1, -1]) add(J.chest, new THREE.BoxGeometry(.05, .005, .05), plainMat(sel.c2 && (sel.pat || 'solid') === 'solid' ? sel.c2 : (sel.c1 || '#fff'), .7), [s * .035, .218, curve(P.keys, .54) * .9 - .005], [.9, s * -.5, s * .3]);
  if (tp.hood) { const hd = new THREE.Mesh(new THREE.SphereGeometry(.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * .6), m); hd.scale.set(1.1, .7, .8); hd.rotation.x = -2.3; hd.position.set(0, .2, -.1); J.chest.add(hd); }
  if (tp.buttons) { const bm = plainMat('#f4f0e8', .35); for (let i = 0; i < 4; i++) { const yy = .5 - i * .1; add(J.spine, gcache('btn', () => new THREE.SphereGeometry(.0045, 8, 6)), bm, [0, yy, curve(P.keys, yy) * curve(P.dkeys, yy) + .017], null); } }
}
// ---------- ANIMATE (extends previous pose system) ----------
const _animOld = AV.animate;
AV.animate = function (root, anim, dt, opts = {}) {
  const J = root.userData.J; if (!J) return;
  // reuse old system (bones have the same names); skirts handled by skinning
  const sk = J.skirts; J.skirts = []; const eyes = J.eyes; J.eyes = []; const mo = J.mouthOpen; J.mouthOpen = null;
  _animOld(root, anim, dt, opts);
  J.skirts = sk; J.eyes = eyes;
  const A = J.anim, t = A.t;
  // blink with lids
  const blinking = A.blink < .12 || anim === 'sleep' || anim === 'nap';
  if (J.lids) for (let i = 0; i < J.lids.length; i += 2) { const up = J.lids[i]; const target = blinking ? .8 : up.userData.open; up.rotation.x += (target - up.rotation.x) * Math.min(1, dt * 30); }
  // saccades
  if (J.eyeballs) { A.sac = (A.sac || 0) - dt; if (A.sac < 0) { A.sac = .6 + Math.random() * 2; A.ey = (Math.random() - .5) * .35; A.ex = (Math.random() - .5) * .18; } for (const b of J.eyeballs) { b.rotation.y += ((A.ey || 0) - b.rotation.y) * Math.min(1, dt * 20); b.rotation.x += ((A.ex || 0) - b.rotation.x) * Math.min(1, dt * 20); } }
  // expressions via morph targets
  if (J.headMesh && J.headMesh.morphTargetInfluences) {
    const talk = ['talk', 'talk2', 'talk_sit', 'phone', 'angry', 'mirror', 'wave'].includes(anim);
    const open = talk ? (Math.sin(t * 17) * Math.sin(t * 11) > 0 ? .55 : .12) : ['laugh', 'cheer', 'jump'].includes(anim) ? .7 : anim === 'eat' ? (Math.sin(t * 6) > .3 ? .5 : 0) : 0;
    const happy = ['happy', 'playful', 'flirty', 'confident', 'energized', 'inspired'].includes(opts.mood) || ['laugh', 'cheer', 'dance', 'dance2', 'dance3', 'hug', 'kiss'].includes(anim);
    const sad = ['sad', 'tense', 'uncomfortable', 'embarrassed'].includes(opts.mood) || anim === 'cry';
    const mi = J.headMesh.morphTargetInfluences, k = Math.min(1, dt * 10);
    mi[0] += (open - mi[0]) * k; mi[1] += ((happy ? .85 : opts.mood === 'fine' ? .25 : 0) - mi[1]) * k; mi[2] += ((sad ? .8 : opts.mood === 'angry' ? .5 : 0) - mi[2]) * k;
  }
};
AV.setVisibleDetail = function (root, near) { const J = root.userData.J; if (!J) return; if (J._near === near) return; J._near = near; for (const e of J.eyes || []) e.visible = near; };
AV.optimize = function () { };
// legacy helpers used elsewhere
function headGeo() { return gcache('head_thumb', () => { const g = new THREE.SphereGeometry(.1, 24, 18); g.scale(1, 1.25, 1.05); return g; }); }
function buildHair(style, c1, c2, hl) { const g = hairGeometry(style, c1, c2, !!c2, true); if (!g) return null; const grp = new THREE.Group(); const strip = geo => { const x = geo.clone(); x.deleteAttribute('skinIndex'); x.deleteAttribute('skinWeight'); return x; }; grp.add(new THREE.Mesh(strip(g.cap), hairCapMat())); if (g.cards) grp.add(new THREE.Mesh(strip(g.cards), hairCardMat(hl ? 'hl' : 'n'))); if (g.curls) grp.add(new THREE.Mesh(strip(g.curls), hairCardMat('curl'))); return grp; }
