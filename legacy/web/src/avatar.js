// ===================== AVATAR: procedural 3D sims =====================
'use strict';
const V3 = THREE.Vector3;
const AV = {};
const _gcache = new Map(), _mcache = new Map(), _tcache = new Map();
function gcache(k, f) { let g = _gcache.get(k); if (!g) { g = f(); _gcache.set(k, g); } return g; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function curve(keys, y) { // Catmull-Rom interpolation of [[y,v],...] ascending y
  const n = keys.length;
  if (y <= keys[0][0]) return keys[0][1];
  if (y >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (y > keys[i][0]) i++;
  const a = keys[i - 1], b = keys[i], p0 = keys[Math.max(0, i - 2)], p3 = keys[Math.min(n - 1, i + 1)];
  const t = (y - a[0]) / (b[0] - a[0]);
  const m1 = (b[1] - p0[1]) / Math.max(1e-6, (b[0] - p0[0])) * (b[0] - a[0]);
  const m2 = (p3[1] - a[1]) / Math.max(1e-6, (p3[0] - a[0])) * (b[0] - a[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * m2;
}
// generic wrapped grid geometry. f(u,v) -> [x,y,z]; u wraps
function gridGeo(nu, nv, f, opt = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv; const p = f(u, v); pos.push(p[0], p[1], p[2]); uv.push(u * (opt.ur || 1), (p[3] !== undefined ? p[3] : v) * (opt.vr || 1));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (opt.flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function taperGeo(r1, r2, len, seg = 14, caps = true) { // limb hanging -Y from origin
  return gcache(`tp${r1.toFixed(4)}_${r2.toFixed(4)}_${len.toFixed(3)}_${caps}`, () => {
    const pts = [];
    if (caps) for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(r2 * Math.sin(a) + 1e-4, -len - r2 * Math.cos(a))); }
    else pts.push(new THREE.Vector2(r2, -len));
    if (caps) for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(r1 * Math.cos(a) + 1e-4, r1 * Math.sin(a))); }
    else pts.push(new THREE.Vector2(r1, 0));
    const g = new THREE.LatheGeometry(pts, seg); return g;
  });
}
function sphereGeo(r, ws = 16, hs = 12) { return gcache(`sp${r.toFixed(4)}_${ws}`, () => new THREE.SphereGeometry(r, ws, hs)); }
function hexToC(h) { return new THREE.Color(h); }
function mixHex(a, b, t) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); }

// ---------- TEXTURES ----------
const TEX = {};
function canvasTex(key, w, h, draw, rep) {
  return gcache('ct' + key, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (rep) t.repeat.set(rep[0], rep[1]); return t;
  });
}
const PHOTO_FAB = { denim: 'denim_fabric', denim2: 'denim_fabric_03', knit: 'knitted_fleece', velvet: 'velour_velvet', jacquard: 'quatrefoil_jacquard_fabric', cotton: 'fabric_pattern_05', tweed: 'fabric_pattern_07', leather: 'fabric_leather_01', leather2: 'brown_leather' };
const _photoGray = {};
function photoGrayTex(name) { // grayscale normalized version of a photo texture, for tinting
  if (_photoGray[name]) return _photoGray[name];
  const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image(); img.onload = () => {
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256); const p = d.data; let sum = 0;
    for (let i = 0; i < p.length; i += 4) { const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = l; sum += l; }
    const mean = sum / (p.length / 4), k = 215 / Math.max(30, mean);
    for (let i = 0; i < p.length; i += 4) { const l = Math.min(255, p[i] * k); p[i] = p[i + 1] = p[i + 2] = l; }
    x.putImageData(d, 0, 0); t.needsUpdate = true;
  };
  img.src = 'tex/' + name + '_diff.jpg'; _photoGray[name] = t; return t;
}
const PATTERNS = [
  ['solid', 'Solid'], ['stripes', 'Stripes'], ['pinstripe', 'Pinstripe'], ['polka', 'Polka Dots'], ['floral', 'Floral'], ['ditsy', 'Ditsy Floral'], ['plaid', 'Plaid'], ['gingham', 'Gingham'],
  ['leopard', 'Leopard'], ['zebra', 'Zebra'], ['hearts', 'Hearts'], ['stars', 'Stars'], ['tiedye', 'Tie-Dye'], ['camo', 'Camo'], ['argyle', 'Argyle'], ['lace', 'Lace'],
  ['denim', 'Denim'], ['knit', 'Knit'], ['velvet', 'Velvet'], ['leather', 'Leather'], ['jacquard', 'Jacquard'], ['tweed', 'Tweed'], ['satin', 'Satin'], ['sequin', 'Sequins'], ['metallic', 'Metallic'], ['colorblock', 'Color Block'],
];
function patternTex(pat, c1, c2) {
  const key = `pt_${pat}_${c1}_${c2}`;
  return gcache(key, () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = c1; x.fillRect(0, 0, 256, 256); x.fillStyle = c2; x.strokeStyle = c2;
    const R = (n => { let s = n; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })(pat.length * 77 + 13);
    switch (pat) {
      case 'stripes': for (let i = 0; i < 8; i++) x.fillRect(0, i * 32, 256, 14); break;
      case 'pinstripe': for (let i = 0; i < 16; i++) x.fillRect(i * 16, 0, 2, 256); break;
      case 'polka': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(i * 64 + 32 + (j % 2) * 32, j * 64 + 32, 10, 0, 7); x.fill(); } break;
      case 'floral': case 'ditsy': { const n = pat === 'floral' ? 9 : 30, s = pat === 'floral' ? 26 : 10; for (let k = 0; k < n; k++) { const cx = R() * 256, cy = R() * 256; for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283; x.beginPath(); x.ellipse(cx + Math.cos(a) * s * .55, cy + Math.sin(a) * s * .55, s * .45, s * .3, a, 0, 7); x.fill(); } x.fillStyle = '#f8e070'; x.beginPath(); x.arc(cx, cy, s * .25, 0, 7); x.fill(); x.fillStyle = c2; if (pat === 'floral') { x.fillStyle = mixHex(c2, '#3a8a3a', .7); x.beginPath(); x.ellipse(cx + s, cy + s * .6, s * .4, s * .18, .6, 0, 7); x.fill(); x.fillStyle = c2; } } break; }
      case 'plaid': x.globalAlpha = .55; for (let i = 0; i < 4; i++) { x.fillRect(i * 64 + 8, 0, 22, 256); x.fillRect(0, i * 64 + 8, 256, 22); } x.globalAlpha = .9; x.fillStyle = mixHex(c1, '#ffffff', .5); for (let i = 0; i < 4; i++) { x.fillRect(i * 64 + 44, 0, 3, 256); x.fillRect(0, i * 64 + 44, 256, 3); } x.globalAlpha = 1; break;
      case 'gingham': x.globalAlpha = .5; for (let i = 0; i < 8; i++) { x.fillRect(i * 32, 0, 16, 256); x.fillRect(0, i * 32, 256, 16); } x.globalAlpha = 1; break;
      case 'leopard': for (let k = 0; k < 40; k++) { const cx = R() * 256, cy = R() * 256, r = 6 + R() * 7; x.fillStyle = mixHex(c1, '#000', .25); x.beginPath(); x.ellipse(cx, cy, r, r * .8, R() * 3, 0, 7); x.fill(); x.lineWidth = 3.5; x.strokeStyle = c2; x.beginPath(); x.arc(cx, cy, r + 1, R() * 2, 3 + R() * 2); x.stroke(); } break;
      case 'zebra': x.lineWidth = 9; for (let i = 0; i < 12; i++) { x.beginPath(); const y = i * 22; x.moveTo(0, y); for (let s = 0; s <= 256; s += 16) x.lineTo(s, y + Math.sin(s * .05 + i) * 9); x.stroke(); } break;
      case 'hearts': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = i * 64 + 32 + (j % 2) * 32, cy = j * 64 + 30; x.beginPath(); x.moveTo(cx, cy + 10); x.bezierCurveTo(cx - 16, cy - 2, cx - 8, cy - 14, cx, cy - 5); x.bezierCurveTo(cx + 8, cy - 14, cx + 16, cy - 2, cx, cy + 10); x.fill(); } break;
      case 'stars': x.font = '26px sans-serif'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillText('★', i * 64 + 20 + (j % 2) * 32, j * 64 + 40); } break;
      case 'tiedye': { for (let k = 0; k < 7; k++) { const g = x.createRadialGradient(R() * 256, R() * 256, 5, 128, 128, 200); g.addColorStop(0, k % 2 ? c2 : c1); g.addColorStop(.5, mixHex(c1, c2, .5)); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = .5; x.fillStyle = g; x.fillRect(0, 0, 256, 256); } x.globalAlpha = 1; break; }
      case 'camo': for (let k = 0; k < 30; k++) { x.fillStyle = [c2, mixHex(c1, '#000', .3), mixHex(c2, c1, .5)][k % 3]; x.beginPath(); x.ellipse(R() * 256, R() * 256, 14 + R() * 22, 8 + R() * 12, R() * 3, 0, 7); x.fill(); } break;
      case 'argyle': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if ((i + j) % 2) continue; x.beginPath(); x.moveTo(i * 64 + 32, j * 64); x.lineTo(i * 64 + 64, j * 64 + 32); x.lineTo(i * 64 + 32, j * 64 + 64); x.lineTo(i * 64, j * 64 + 32); x.fill(); } break;
      case 'lace': x.lineWidth = 2; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(i * 32 + 16, j * 32 + 16, 10, 0, 7); x.stroke(); x.beginPath(); x.arc(i * 32 + 16, j * 32 + 16, 4, 0, 7); x.stroke(); } break;
      case 'colorblock': x.fillRect(0, 128, 256, 128); break;
      case 'sequin': for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { x.fillStyle = mixHex(c1, R() > .5 ? '#ffffff' : '#000000', R() * .35); x.beginPath(); x.arc(i * 8 + 4 + (j % 2) * 4, j * 8 + 4, 3.6, 0, 7); x.fill(); } break;
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  });
}
function fabricMat(c1, c2 = '#ffffff', pat = 'solid', opts = {}) {
  const key = `fm_${c1}_${c2}_${pat}_${opts.side || 0}_${opts.rep || 1}`;
  return gcache(key, () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .78, metalness: 0, side: opts.side ? THREE.DoubleSide : THREE.FrontSide });
    if (PHOTO_FAB[pat]) { m.map = photoGrayTex(PHOTO_FAB[pat]); m.color.set(c1); if (pat === 'leather' || pat === 'leather2') { m.roughness = .45; } if (pat === 'velvet') m.roughness = .95; }
    else if (pat === 'solid') m.color.set(c1);
    else if (pat === 'satin') { m.color.set(c1); m.roughness = .28; m.metalness = .15; }
    else if (pat === 'metallic') { m.color.set(c1); m.roughness = .25; m.metalness = .85; }
    else { m.map = patternTex(pat, c1, c2); if (pat === 'sequin') { m.metalness = .6; m.roughness = .3; } }
    if (m.map) { m.map = m.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(opts.rep || 3, opts.rep || 3); }
    return m;
  });
}
function plainMat(color, rough = .6, metal = 0, extra) { const k = `pm_${color}_${rough}_${metal}_${extra ? JSON.stringify(extra) : ''}`; return gcache(k, () => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra || {}))); }
function hairTex(kind) {
  return canvasTex('hair' + kind, 128, 256, (x, w, h) => {
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const xx = Math.random() * w, l = 40 + Math.random() * 200; const v = 150 + Math.random() * 105 | 0; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = .6 + Math.random() * 1.4; x.beginPath(); x.moveTo(xx, Math.random() * h); x.lineTo(xx + (Math.random() - .5) * 6, Math.random() * h + l); x.stroke(); }
    if (kind === 'hl') for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(Math.random() * w, 0, 3 + Math.random() * 4, h); }
  }, [4, 1]);
}
function hairMat(color, hl) {
  return gcache(`hm_${color}_${hl ? 1 : 0}`, () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: hairTex(hl ? 'hl' : 'n'), roughness: .72, metalness: 0, envMapIntensity: .45, side: THREE.DoubleSide }));
}
function skinMat(c) { return gcache('sk' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: .58, metalness: 0, emissive: new THREE.Color(c).multiplyScalar(.07) })); }

// ---------- BODY PROFILE ----------
function bodyParams(look, age) {
  const fem = look.gender === 'f';
  const fat = (look.fat ?? 40) / 100, mus = (look.muscle ?? 30) / 100;
  const fk = fat - .4, mk = mus - .3;
  const P = {
    fem, fat, mus,
    hip: (fem ? .168 : .152) * (look.hips ?? 1) * (1 + fk * .32),
    waist: (fem ? .116 : .134) * (look.waist ?? 1) * (1 + fk * .55 - mk * .05),
    chest: (fem ? .146 : .158) * (1 + fk * .2 + mk * .18),
    shoulder: (fem ? .152 : .178) * (look.shoulders ?? 1) * (1 + mk * .28 + fk * .1),
    bust: fem ? .052 * (look.bust ?? 1) * (1 + fk * .35) : 0,
    glute: (fem ? .074 : .064) * (look.hips ?? 1) * (1 + fk * .3 + mk * .1),
    belly: Math.max(0, fk) * .12 + (look.preg || 0) * .1,
    limb: 1 + fk * .45, arm: 1 + fk * .4 + mk * .5, leg: 1 + fk * .35 + mk * .25,
    depth: .7 + fk * .08,
  };
  P.keys = [[-.075, .03], [-.05, P.hip * .78], [-.01, P.hip * .97], [.05, P.hip], [.12, lerp(P.hip, P.waist, .55)], [.21, P.waist], [.29, lerp(P.waist, P.chest, .6)], [.36, P.chest], [.43, P.chest * 1.02], [.48, P.shoulder], [.515, P.shoulder * .9], [.545, .066], [.565, .044]];
  P.dkeys = [[-.07, .8], [.05, .82], [.2, P.depth], [.36, P.depth + .02], [.5, .62], [.56, .95]];
  return P;
}
const R_ = (P, y) => curve(P.keys, y), D_ = (P, y) => curve(P.dkeys, y);
function torsoGeo(P, y0, y1, off = 0, opt = {}) {
  const dipF = opt.dipF || 0, dipB = opt.dipB || 0, dw = opt.dipW || .8, nu = 28, nv = opt.nv || 18;
  return gridGeo(nu, nv, (u, v) => {
    const th = u * Math.PI * 2; const c = Math.cos(th);
    let top = y1;
    if (dipF) top -= dipF * Math.pow(Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(th), c)) / dw), opt.dipP || 1.3);
    if (dipB) top -= dipB * Math.pow(Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(th), -c)) / (opt.dipBW || 1)), 1.2);
    const y = lerp(y0, top, v); let r = R_(P, y) + off;
    let d = D_(P, y); if (opt.flare && y < opt.flareY) r += (opt.flareY - y) * opt.flare;
    const bel = P.belly && c > 0 ? P.belly * Math.exp(-Math.pow((y - .16) / .09, 2)) * Math.pow(c, 2) : 0;
    const at = Math.abs(Math.atan2(Math.sin(th), c));
    // bust & glute bulges blended into the surface
    const bw = opt.smoothBust ? .5 : .34, by = .352 + (P.bust > .055 ? -(P.bust - .055) * .6 : 0);
    const bust = P.bust ? P.bust * 1.25 * Math.exp(-Math.pow((y - by) / (.05 + P.bust * .35), 2)) * Math.exp(-Math.pow((at - .43) / bw, 2)) * (opt.smoothBust && at < .43 ? 1 : 1) : 0;
    const bt = Math.abs(Math.atan2(Math.sin(th), -c));
    const glu = P.glute * .55 * Math.exp(-Math.pow((y - .0) / .075, 2)) * Math.exp(-Math.pow((bt - .5) / .4, 2));
    const ex = bust + glu;
    let x = (r + ex * .45) * Math.sin(th), z = r * c * d + bel * .9 + (c > 0 ? bust : -glu);
    return [x, y, z, y * 3];
  }, { ur: opt.ur || 3, vr: 1 });
}
// shells over limbs: tapered tube r1->r2 over len, starting at y=0 downward
function limbShell(r1, r2, len, y0 = 0, flare = 0) {
  return gcache(`ls${r1.toFixed(3)}_${r2.toFixed(3)}_${len.toFixed(3)}_${y0.toFixed(3)}_${flare}`, () => gridGeo(16, 6, (u, v) => {
    const th = u * Math.PI * 2, y = y0 - v * len; const r = lerp(r1, r2, v) + flare * v * v;
    return [r * Math.sin(th), y, r * Math.cos(th), -y * 3];
  }, { ur: 2 }));
}

// ---------- HEAD ----------
const HEADK = [[-.13, .002], [-.124, .026], [-.108, .046], [-.08, .066], [-.045, .083], [-.01, .093], [.03, .099], [.07, .094], [.1, .077], [.118, .05], [.128, .018], [.13, .002]];
function headSurf(y, th, extra = 0) { // point on head surface
  const r = curve(HEADK, y) + extra; const c = Math.cos(th);
  const fd = c > 0 ? curve([[-.13, 1.02], [-.06, .99], [0, .94], [.1, .9]], y) : curve([[-.13, .8], [-.05, .95], [.03, 1.1], [.1, 1.08]], y);
  const chin = c > 0 ? sstep(.0, -.1, y) * .012 * c : 0;
  return new V3(r * Math.sin(th), y, r * c * fd + chin);
}
function headGeo() { return gcache('head', () => gridGeo(40, 30, (u, v) => { const y = lerp(-.128, .128, v); const p = headSurf(y, u * Math.PI * 2); return [p.x, p.y, p.z]; })); }

// ---------- HAIR ----------
// skull cap ellipsoid around head
const HC = { rx: .104, ry: .133, rz: .108, cy: .003, cz: -.006 };
function capPoint(th, ph, extra = 0, puff = 0) { // ph 0=top
  const k = 1 + extra + puff * Math.sin(ph) * .5;
  const fz = Math.cos(th) > 0 ? .97 : 1.05;
  return [HC.rx * k * Math.sin(ph) * Math.sin(th), HC.cy + HC.ry * k * Math.cos(ph), HC.cz + HC.rz * k * fz * Math.sin(ph) * Math.cos(th)];
}
function capGeo(o = {}) { // hairline: front ph, side ph, back ph
  const f = o.front ?? 1.27, s = o.side ?? 1.62, b = o.back ?? 2.05, ex = o.extra ?? .035, puff = o.puff || 0, part = o.part || 0;
  return gridGeo(34, 12, (u, v) => {
    const th = u * Math.PI * 2; const c = Math.cos(th); const sd = Math.abs(Math.sin(th));
    let lim = c > 0 ? lerp(s, f, c * c) : lerp(s, b, c * c);
    if (o.asym) lim += o.asym * Math.sin(th) * Math.max(0, c);
    const ph = v * lim;
    const p = capPoint(th, ph, ex + (o.noise ? Math.sin(th * 9 + ph * 7) * o.noise : 0), puff);
    if (part && ph < .5) p[1] -= .004 * Math.exp(-Math.pow((th - part) * 6, 2));
    return [p[0], p[1], p[2], v * 1.2];
  });
}
// hair sheet (long hair) from around head, flowing down. o:{len, th0, th1, wave, flare, cut}
function sheetGeo(o) {
  const len = o.len, a0 = o.th0 ?? 1.05, a1 = o.th1 ?? (Math.PI * 2 - 1.05);
  const nu = 30, nv = 18;
  return gridGeo(nu, nv, (u, v) => {
    const th = lerp(a0, a1, u); const s = Math.sin(th), c = Math.cos(th);
    let L = len;
    if (o.cut === 'v') L *= 1 - .35 * Math.abs(Math.cos(th / 2)) * 0 + .25 * (Math.abs(c) < 1 ? -c * .5 : 0);
    if (o.cut === 'layer') L *= .75 + .25 * Math.max(0, -c);
    if (o.cut === 'u') L *= .85 + .15 * Math.max(0, -c);
    const y0 = .0; const y = y0 - v * L;
    // radius profile: hugs head then flares over shoulders
    const sh = sstep(-.12, -.27, y);
    let rx = lerp(.112, .19 + (o.flare || 0), sh), rz = lerp(.115, .14 + (o.flare || 0) * .6, sh);
    if (y > -.13) { const k = (y + .13) / .13; rx = lerp(rx, .113, k * 0); }
    // keep front strands in front of shoulders, back behind
    let wave = 0; if (o.wave) wave = Math.sin(v * o.wave * 6.28 + th * 3) * .012 * v * (o.waveAmp || 1);
    const noise = Math.sin(th * 23) * .004 * v;
    let x = (rx + wave + noise) * s, z = (rz + wave + noise) * c - .01;
    if (c > .2 && y < -.12) { z += .03 * c; }
    return [x, y, z, v * L * 4];
  }, { ur: 2 });
}
// tube along path with radii -> geometry (for ponytails, braids, strands)
function tubeGeo(pts, radii, seg = 10, flat = 1) {
  const curve3 = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
  const N = Math.max(8, pts.length * 5);
  const frames = curve3.computeFrenetFrames(N, false);
  return gridGeo(seg, N, (u, v) => {
    const i = Math.round(v * N); const P = curve3.getPointAt(v); const r = curve(radii.map((rr, k) => [k / (radii.length - 1), rr]), v);
    const th = u * Math.PI * 2; const nn = frames.normals[i], bb = frames.binormals[i];
    return [P.x + (nn.x * Math.cos(th) * flat + bb.x * Math.sin(th)) * r, P.y + (nn.y * Math.cos(th) * flat + bb.y * Math.sin(th)) * r, P.z + (nn.z * Math.cos(th) * flat + bb.z * Math.sin(th)) * r, v * 3];
  });
}
function sphereAt(x, y, z, r, sx = 1, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(sx, sy, sz); g.translate(x, y, z); return g; }
function braidGeo(pts, r, n = 14) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))); const gs = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1); const p = cv.getPointAt(t); const rr = r * (1 - t * .45); const tan = cv.getTangentAt(t); const side = new V3().crossVectors(tan, new V3(0, 0, 1)).normalize(); const o = (i % 2 ? 1 : -1) * rr * .35; gs.push(sphereAt(p.x + side.x * o, p.y + side.y * o, p.z + side.z * o, rr, 1, 1.25, .85)); }
  return THREE.BufferGeometryUtils.mergeGeometries(gs);
}
function bangsGeo(type) {
  if (type === 'blunt') return gridGeo(18, 6, (u, v) => { const th = lerp(-1.25, 1.25, u); const ph = lerp(.5, 1.58, v); const p = capPoint(th, ph, .06); return [p[0], p[1], p[2] + .004, v]; });
  if (type === 'side') return gridGeo(18, 6, (u, v) => { const th = lerp(-1.3, 1.2, u); const ph = lerp(.45, 1.15 + .45 * u, v); const p = capPoint(th, ph, .058); return [p[0], p[1], p[2] + .004, v]; });
  if (type === 'curtain') return gridGeo(20, 6, (u, v) => { const th = lerp(-1.35, 1.35, u); const ph = lerp(.5, 1.2 + .5 * Math.pow(Math.abs(u - .5) * 2, .8), v); const p = capPoint(th, ph, .058 + .01 * v); return [p[0], p[1], p[2] + .003, v]; });
  if (type === 'wispy') { const gs = []; for (let i = 0; i < 9; i++) { const th = -.8 + i * .2; const a = capPoint(th, .7, .05), b = capPoint(th + .05, 1.4, .065); gs.push(tubeGeo([a, [lerp(a[0], b[0], .5), lerp(a[1], b[1], .5), lerp(a[2], b[2], .5) + .01], b], [.012, .009, .002], 6, .5)); } return THREE.BufferGeometryUtils.mergeGeometries(gs); }
  if (type === 'short') return gridGeo(16, 5, (u, v) => { const th = lerp(-1.1, 1.1, u); const ph = lerp(.5, 1.32, v); const p = capPoint(th, ph, .055); return [p[0], p[1], p[2], v]; });
  return null;
}
function ponyGeo(base, len, r = .045, sway = 0) { // base [x,y,z] on head
  const [x, y, z] = base;
  return tubeGeo([[x, y, z], [x + sway * .3, y - .04, z - .07], [x + sway * .6, y - len * .45, z - .085], [x + sway, y - len, z - .06]], [r * .6, r, r * .85, r * .25], 12);
}
function curlCluster(n, fn, r0) { const gs = []; for (let i = 0; i < n; i++) { const p = fn(i, n); gs.push(sphereAt(p[0], p[1], p[2], (p[3] || r0), 1, p[4] || 1, 1)); } return THREE.BufferGeometryUtils.mergeGeometries(gs); }
function strands(n, fn) { const gs = []; for (let i = 0; i < n; i++) { const s = fn(i, n); gs.push(tubeGeo(s.pts, s.r, 6, s.flat || 1)); } return THREE.BufferGeometryUtils.mergeGeometries(gs); }
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(42);

const HAIRSTYLES = [
  // id, name, gender tag f/m/u, builder -> [geoms]
  ['pixie', 'Pixie Cut', 'f', () => [capGeo({ front: 1.0, side: 1.5, back: 1.85, extra: .05, noise: .006 }), bangsGeo('side')]],
  ['bob', 'Classic Bob', 'f', () => [capGeo({ extra: .045 }), sheetGeo({ len: .11, th0: 1.25, th1: 5.03, flare: -.04, cut: 'u' })]],
  ['bob_bangs', 'Bob with Bangs', 'f', () => [capGeo({ extra: .045 }), sheetGeo({ len: .11, th0: 1.3, th1: 4.98, flare: -.04 }), bangsGeo('blunt')]],
  ['french_bob', 'French Bob', 'f', () => [capGeo({ extra: .05, puff: .1 }), sheetGeo({ len: .07, th0: 1.3, th1: 4.98, flare: -.03, wave: 1 }), bangsGeo('short')]],
  ['lob', 'Long Bob', 'f', () => [capGeo({ extra: .045, part: .3 }), sheetGeo({ len: .2, th0: 1.15, th1: 5.13, wave: .6, flare: -.01 })]],
  ['long', 'Long & Straight', 'f', () => [capGeo({ extra: .042 }), sheetGeo({ len: .42, th0: 1.1, th1: 5.18 })]],
  ['long_bangs', 'Long with Bangs', 'f', () => [capGeo({ extra: .042 }), sheetGeo({ len: .42, th0: 1.15, th1: 5.13 }), bangsGeo('blunt')]],
  ['long_curtain', 'Curtain Bangs', 'f', () => [capGeo({ extra: .042 }), sheetGeo({ len: .4, th0: 1.1, th1: 5.18, cut: 'layer' }), bangsGeo('curtain')]],
  ['long_waves', 'Long Waves', 'f', () => [capGeo({ extra: .045, part: .35 }), sheetGeo({ len: .42, th0: 1.05, th1: 5.23, wave: 2.2, waveAmp: 1.4, flare: .02 })]],
  ['mermaid', 'Mermaid Waves', 'f', () => [capGeo({ extra: .045 }), sheetGeo({ len: .62, th0: 1.05, th1: 5.23, wave: 3, waveAmp: 1.6, flare: .02 })]],
  ['beach', 'Beach Waves', 'f', () => [capGeo({ extra: .05, part: .4, asym: .15 }), sheetGeo({ len: .3, th0: 1.05, th1: 5.23, wave: 1.6, waveAmp: 1.3, cut: 'layer' })]],
  ['hime', 'Hime Cut', 'f', () => [capGeo({ extra: .042 }), sheetGeo({ len: .5, th0: 1.25, th1: 5.03 }), bangsGeo('blunt'), sheetGeo({ len: .14, th0: .75, th1: 1.25, flare: -.05 }), sheetGeo({ len: .14, th0: 5.03, th1: 5.53, flare: -.05 })]],
  ['side_swept', 'Side Swept Long', 'f', () => [capGeo({ extra: .045, asym: .25 }), sheetGeo({ len: .44, th0: 1.0, th1: 5.2, wave: .8 }), bangsGeo('side')]],
  ['shag', 'Shag', 'f', () => [capGeo({ extra: .055, noise: .008, puff: .1 }), sheetGeo({ len: .24, th0: 1.05, th1: 5.23, cut: 'layer', wave: 1.2 }), bangsGeo('wispy')]],
  ['wolf', 'Wolf Cut', 'u', () => [capGeo({ extra: .062, noise: .012, puff: .15 }), sheetGeo({ len: .16, th0: 1.3, th1: 4.98, cut: 'layer', wave: 1.5 }), bangsGeo('wispy')]],
  ['high_pony', 'High Ponytail', 'f', () => [capGeo({ extra: .032, front: 1.05 }), ponyGeo([0, .115, -.06], .38, .045)]],
  ['pony_bangs', 'Pony with Bangs', 'f', () => [capGeo({ extra: .034 }), ponyGeo([0, .09, -.09], .34, .042), bangsGeo('blunt')]],
  ['low_pony', 'Low Ponytail', 'f', () => [capGeo({ extra: .034, part: 0 }), ponyGeo([0, -.04, -.115], .3, .04)]],
  ['side_pony', 'Side Ponytail', 'f', () => [capGeo({ extra: .035 }), tubeGeo([[.08, -.03, -.07], [.13, -.09, -.02], [.14, -.22, .05], [.12, -.34, .07]], [.03, .042, .035, .01])]],
  ['bubble_pony', 'Bubble Pony', 'f', () => [capGeo({ extra: .033 }), curlCluster(6, (i) => [0, .06 - i * .07, -.13 - Math.sin(i * .5) * .02, .042 - i * .003, 1.2], .04)]],
  ['pigtails', 'Low Pigtails', 'f', () => [capGeo({ extra: .036, part: 0 }), tubeGeo([[.09, -.03, -.05], [.13, -.1, -.04], [.13, -.24, -.02]], [.03, .036, .01]), tubeGeo([[-.09, -.03, -.05], [-.13, -.1, -.04], [-.13, -.24, -.02]], [.03, .036, .01])]],
  ['high_pigtails', 'High Pigtails', 'f', () => [capGeo({ extra: .036 }), tubeGeo([[.09, .08, -.03], [.17, .06, -.04], [.19, -.1, -.03], [.17, -.2, -.02]], [.025, .04, .03, .008]), tubeGeo([[-.09, .08, -.03], [-.17, .06, -.04], [-.19, -.1, -.03], [-.17, -.2, -.02]], [.025, .04, .03, .008]), bangsGeo('short')]],
  ['top_bun', 'Top Knot', 'f', () => [capGeo({ extra: .032, front: 1.05 }), sphereAt(0, .15, -.03, .055, 1, .85, 1)]],
  ['messy_bun', 'Messy Bun', 'f', () => [capGeo({ extra: .036, noise: .006 }), curlCluster(7, i => [Math.cos(i) * .025, .135 + Math.sin(i * 2) * .015, -.06 + Math.sin(i) * .025, .035], .035), strands(2, i => ({ pts: [[(i ? 1 : -1) * .082, .04, .06], [(i ? 1 : -1) * .098, -.02, .072], [(i ? 1 : -1) * .09, -.08, .064], [(i ? 1 : -1) * .097, -.13, .06]], r: [.006, .005, .004, .0015] }))]],
  ['low_bun', 'Chignon', 'f', () => [capGeo({ extra: .033 }), sphereAt(0, -.05, -.13, .05, 1.3, .9, .9)]],
  ['space_buns', 'Space Buns', 'f', () => [capGeo({ extra: .034, part: 0 }), sphereAt(.075, .12, -.02, .043), sphereAt(-.075, .12, -.02, .043)]],
  ['updo', 'Elegant Updo', 'f', () => [capGeo({ extra: .04, puff: .15 }), sphereAt(0, .09, -.1, .055, 1.2, .9, 1), strands(2, i => ({ pts: [[(i ? 1 : -1) * .085, .03, .055], [(i ? 1 : -1) * .1, -.03, .07], [(i ? 1 : -1) * .092, -.08, .062], [(i ? 1 : -1) * .1, -.13, .06]], r: [.006, .005, .004, .0015] }))]],
  ['half_up', 'Half-Up Half-Down', 'f', () => [capGeo({ extra: .042 }), sheetGeo({ len: .4, th0: 1.1, th1: 5.18, wave: .8 }), sphereAt(0, .07, -.13, .035)]],
  ['braid', 'Single Braid', 'f', () => [capGeo({ extra: .034 }), braidGeo([[0, -.02, -.12], [0, -.12, -.15], [0, -.3, -.15], [0, -.45, -.13]], .032, 14)]],
  ['twin_braids', 'Twin Braids', 'f', () => [capGeo({ extra: .034, part: 0 }), braidGeo([[.08, -.03, -.06], [.12, -.12, .0], [.1, -.32, .07]], .026, 10), braidGeo([[-.08, -.03, -.06], [-.12, -.12, .0], [-.1, -.32, .07]], .026, 10)]],
  ['crown_braid', 'Crown Braid', 'f', () => { const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; pts.push([Math.sin(a) * .1, .075 + Math.cos(a) * .015, Math.cos(a) * .1 - .01]); } return [capGeo({ extra: .032 }), braidGeo(pts, .022, 26)]; }],
  ['box_braids', 'Long Box Braids', 'f', () => [capGeo({ extra: .04 }), strands(26, (i, n) => { const th = 1.1 + i / (n - 1) * (Math.PI * 2 - 2.2); const s = Math.sin(th), c = Math.cos(th); const L = .38 + (i % 3) * .03; return { pts: [[.11 * s, .0, .11 * c], [.15 * s, -.15, .13 * c], [.18 * s, -.3, .14 * c], [.18 * s, -L - .05, .14 * c]], r: [.012, .012, .011, .008] }; })]],
  ['locs', 'Locs', 'u', () => [capGeo({ extra: .045, noise: .006 }), strands(22, (i, n) => { const th = .9 + i / (n - 1) * (Math.PI * 2 - 1.8); const s = Math.sin(th), c = Math.cos(th); return { pts: [[.11 * s, .03, .11 * c], [.15 * s, -.1, .14 * c], [.17 * s, -.25, .14 * c]], r: [.015, .016, .012] }; })]],
  ['afro', 'Afro', 'u', () => { const g = new THREE.IcosahedronGeometry(.2, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i); const k = 1 + Math.sin(v.x * 90) * Math.sin(v.y * 80) * Math.sin(v.z * 85) * .05; v.multiplyScalar(k); p.setXYZ(i, v.x * .95, v.y * .85 + .07, v.z * .92 - .03); } g.computeVertexNormals(); return [capGeo({ extra: .04 }), g]; }],
  ['afro_puff', 'Afro Puff', 'f', () => { const g = new THREE.IcosahedronGeometry(.1, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i); const k = 1 + Math.sin(v.x * 120) * Math.sin(v.y * 110) * .06; v.multiplyScalar(k); p.setXYZ(i, v.x, v.y + .16, v.z - .06); } g.computeVertexNormals(); return [capGeo({ extra: .035 }), g]; }],
  ['curly_long', 'Long Curls', 'f', () => [capGeo({ extra: .055, puff: .2 }), curlCluster(60, (i) => { const th = 1.1 + (i % 15) / 14 * (Math.PI * 2 - 2.2); const row = Math.floor(i / 15); const y = -.02 - row * .085; const s = Math.sin(th), c = Math.cos(th); const rr = .125 + row * .018; return [rr * s, y, rr * c - .01, .038 + rnd() * .012]; }, .04)]],
  ['curly_bob', 'Curly Bob', 'f', () => [capGeo({ extra: .06, puff: .25 }), curlCluster(64, (i) => { const th = 1.0 + (i % 16) / 15 * (Math.PI * 2 - 2.0); const row = Math.floor(i / 16); const y = .03 - row * .045; const s = Math.sin(th), c = Math.cos(th); const rr = .128 + row * .008; return [rr * s, y, rr * c - .01, .026 + rnd() * .006]; }, .03)]],
  ['curly_top', 'Curly Top', 'u', () => [capGeo({ extra: .03, front: 1.2, side: 1.62, back: 1.95 }), curlCluster(22, (i) => { const th = i * 2.4, ph = .2 + (i % 5) * .2; const p = capPoint(th, ph, .07); return [p[0], p[1], p[2], .03]; }, .03)]],
  ['buzz', 'Buzz Cut', 'u', () => [capGeo({ extra: .012, front: 1.22, side: 1.62, back: 1.98 })]],
  ['crop', 'Short Crop', 'm', () => [capGeo({ extra: .035, front: 1.15, side: 1.6, back: 1.95, noise: .005 }), bangsGeo('short')]],
  ['quiff', 'Quiff', 'm', () => [capGeo({ extra: .025, front: 1.2, side: 1.6, back: 1.96 }), sphereAt(0, .1, .06, .06, 1.1, .8, 1)]],
  ['slick', 'Slicked Back', 'u', () => [capGeo({ extra: .03, front: 1.18, side: 1.62, back: 2.0 })]],
  ['side_part', 'Side Part', 'm', () => [capGeo({ extra: .04, part: .5, asym: .1 }), bangsGeo('side')]],
  ['messy_med', 'Messy Medium', 'u', () => [capGeo({ extra: .055, noise: .01, puff: .1 }), sheetGeo({ len: .12, th0: 1.3, th1: 4.98, cut: 'layer', wave: 1.2 }), bangsGeo('wispy')]],
  ['man_bun', 'Man Bun', 'm', () => [capGeo({ extra: .032 }), sphereAt(0, .1, -.11, .042)]],
  ['mohawk', 'Mohawk', 'u', () => [capGeo({ extra: .01 }), gridGeo(4, 12, (u, v) => { const ph = lerp(-.25, 1.9, v); const p = capPoint(0, ph, .02); return [p[0] + (u - .5) * .035, p[1] + Math.sin(Math.min(ph, 1.6) * 1.9 + .3) * .06 * (ph > 0 ? 1 : .3), p[2], v]; })]],
  ['bald', 'Bald', 'u', () => []],
];
function applyHairColor(g, c1, c2) {
  const p = g.attributes.position, n = p.count; const col = new Float32Array(n * 3);
  const A = new THREE.Color(c1), Bc = new THREE.Color(c2 || c1), t = new THREE.Color();
  for (let i = 0; i < n; i++) { const y = p.getY(i); const k = c2 ? sstep(.02, -.35, y) : 0; t.copy(A).lerp(Bc, k); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
function buildHair(style, c1, c2, hl) {
  const def = HAIRSTYLES.find(h => h[0] === style) || HAIRSTYLES[0];
  const key = `hair_${style}_${c1}_${c2 || ''}`;
  const geo = gcache(key, () => { const gs = def[3]().filter(Boolean).map(g => g.index ? g.toNonIndexed() : g); if (!gs.length) return null; gs.forEach(g => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (g.attributes.normal === undefined) g.computeVertexNormals(); }); const m = THREE.BufferGeometryUtils.mergeGeometries(gs.map(g => { const k = new THREE.BufferGeometry(); k.setAttribute('position', g.attributes.position); k.setAttribute('normal', g.attributes.normal); k.setAttribute('uv', g.attributes.uv); return k; })); applyHairColor(m, c1, c2); return m; });
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, hairMat(c1, hl)); mesh.castShadow = true; return mesh;
}

// ---------- CLOTHING CATALOG ----------
// slots: top, bottom, full (replaces top+bottom), outer, shoes, hat, glasses, neck, ears, bag, hairacc, wrist, belt, socks
const C = (id, slot, n, g, p, extra = {}) => Object.assign({ id, slot, n, g, p }, extra);
const CLOTHES = [
  // ---- TOPS ----
  C('tee', 'top', 'Classic Tee', 'u', { neck: 'crew', sleeve: 'short', len: 'hip' }),
  C('vtee', 'top', 'V-Neck Tee', 'u', { neck: 'v', sleeve: 'short', len: 'hip' }),
  C('baby_tee', 'top', 'Baby Tee', 'f', { neck: 'crew', sleeve: 'cap', len: 'crop', fit: 'tight' }),
  C('tank', 'top', 'Tank Top', 'u', { neck: 'scoop', sleeve: 'none', len: 'hip', straps: .035 }),
  C('cami', 'top', 'Silk Cami', 'f', { neck: 'v', sleeve: 'none', len: 'hip', straps: .008, dip: .07 }, { pat: 'satin' }),
  C('crop_tank', 'top', 'Crop Tank', 'f', { neck: 'scoop', sleeve: 'none', len: 'crop', straps: .03, fit: 'tight' }),
  C('tube', 'top', 'Tube Top', 'f', { neck: 'tube', sleeve: 'none', len: 'crop', fit: 'tight' }),
  C('bandeau', 'top', 'Bandeau', 'f', { neck: 'tube', sleeve: 'none', len: 'bra', fit: 'tight' }),
  C('halter', 'top', 'Halter Top', 'f', { neck: 'halter', sleeve: 'none', len: 'crop', fit: 'tight' }),
  C('off_shoulder', 'top', 'Off-Shoulder Top', 'f', { neck: 'off', sleeve: 'puff', len: 'waist' }),
  C('corset', 'top', 'Corset Top', 'f', { neck: 'square', sleeve: 'none', len: 'waist', straps: .012, fit: 'tight' }),
  C('wrap_top', 'top', 'Wrap Top', 'f', { neck: 'v', sleeve: 'long', len: 'waist', dip: .1 }),
  C('blouse', 'top', 'Ruffle Blouse', 'f', { neck: 'collar', sleeve: 'long', len: 'hip', ruffle: 1 }),
  C('peasant', 'top', 'Peasant Blouse', 'f', { neck: 'scoop', sleeve: 'bell', len: 'hip', fit: 'loose' }),
  C('puff_blouse', 'top', 'Puff Sleeve Blouse', 'f', { neck: 'square', sleeve: 'puff', len: 'waist' }),
  C('button', 'top', 'Button-Up Shirt', 'u', { neck: 'collar', sleeve: 'long', len: 'hip', buttons: 1 }),
  C('polo', 'top', 'Polo', 'u', { neck: 'collar', sleeve: 'short', len: 'hip' }),
  C('turtle', 'top', 'Turtleneck', 'u', { neck: 'turtle', sleeve: 'long', len: 'hip', fit: 'tight' }),
  C('sweater', 'top', 'Cozy Sweater', 'u', { neck: 'crew', sleeve: 'long', len: 'tunic', fit: 'loose' }, { pat: 'knit' }),
  C('crop_sweater', 'top', 'Cropped Sweater', 'f', { neck: 'crew', sleeve: 'long', len: 'crop', fit: 'loose' }, { pat: 'knit' }),
  C('hoodie', 'top', 'Hoodie', 'u', { neck: 'crew', sleeve: 'long', len: 'hip', fit: 'loose', hood: 1, pocket: 1 }),
  C('crop_hoodie', 'top', 'Crop Hoodie', 'f', { neck: 'crew', sleeve: 'long', len: 'crop', fit: 'loose', hood: 1 }),
  C('sports_bra', 'top', 'Sports Bra', 'f', { neck: 'scoop', sleeve: 'none', len: 'bra', straps: .03, fit: 'tight' }),
  C('jersey', 'top', 'Team Jersey', 'u', { neck: 'v', sleeve: 'short', len: 'tunic', fit: 'loose' }, { prem: 120 }),
  C('bikini_top', 'top', 'Bikini Top', 'f', { neck: 'halter', sleeve: 'none', len: 'bra', fit: 'tight', bikini: 1 }),
  C('pj_top', 'top', 'Pajama Top', 'u', { neck: 'collar', sleeve: 'long', len: 'hip', fit: 'loose' }),
  C('lace_top', 'top', 'Lace Bodysuit', 'f', { neck: 'scoop', sleeve: 'long', len: 'hip', fit: 'tight' }, { pat: 'lace', prem: 180 }),
  C('sequin_top', 'top', 'Sequin Party Top', 'f', { neck: 'v', sleeve: 'none', len: 'waist', straps: .01, fit: 'tight' }, { pat: 'sequin', prem: 220 }),
  C('shirtless', 'top', 'Shirtless', 'm', { none: 1 }),
  // ---- BOTTOMS ----
  C('jeans_skinny', 'bottom', 'Skinny Jeans', 'u', { kind: 'pants', len: 'full', leg: 'skinny' }, { pat: 'denim' }),
  C('jeans', 'bottom', 'Straight Jeans', 'u', { kind: 'pants', len: 'full', leg: 'straight' }, { pat: 'denim' }),
  C('mom_jeans', 'bottom', 'Mom Jeans', 'f', { kind: 'pants', len: 'ankle', leg: 'straight', rise: 'high' }, { pat: 'denim' }),
  C('flares', 'bottom', 'Flare Jeans', 'f', { kind: 'pants', len: 'full', leg: 'flare' }, { pat: 'denim' }),
  C('wide_leg', 'bottom', 'Wide-Leg Trousers', 'f', { kind: 'pants', len: 'full', leg: 'wide', rise: 'high' }),
  C('slacks', 'bottom', 'Tailored Slacks', 'u', { kind: 'pants', len: 'full', leg: 'straight' }),
  C('cargo', 'bottom', 'Cargo Pants', 'u', { kind: 'pants', len: 'full', leg: 'wide', pockets: 1 }, { prem: 90 }),
  C('leggings', 'bottom', 'Leggings', 'f', { kind: 'pants', len: 'full', leg: 'tight', rise: 'high' }),
  C('joggers', 'bottom', 'Joggers', 'u', { kind: 'pants', len: 'full', leg: 'jogger' }),
  C('capri', 'bottom', 'Capris', 'f', { kind: 'pants', len: 'capri', leg: 'skinny' }),
  C('shorts', 'bottom', 'Shorts', 'u', { kind: 'pants', len: 'short', leg: 'straight' }),
  C('denim_shorts', 'bottom', 'Denim Cutoffs', 'f', { kind: 'pants', len: 'hot', leg: 'straight' }, { pat: 'denim' }),
  C('bike_shorts', 'bottom', 'Bike Shorts', 'f', { kind: 'pants', len: 'mid', leg: 'tight', rise: 'high' }),
  C('mini_skirt', 'bottom', 'Mini Skirt', 'f', { kind: 'skirt', len: .2, flare: .25 }),
  C('pleated_mini', 'bottom', 'Pleated Mini', 'f', { kind: 'skirt', len: .22, flare: .35, pleat: 16 }),
  C('pencil', 'bottom', 'Pencil Skirt', 'f', { kind: 'skirt', len: .4, flare: -.04 }),
  C('aline', 'bottom', 'A-Line Skirt', 'f', { kind: 'skirt', len: .42, flare: .3 }),
  C('midi', 'bottom', 'Flowy Midi Skirt', 'f', { kind: 'skirt', len: .58, flare: .32, wave: 7 }),
  C('maxi', 'bottom', 'Maxi Skirt', 'f', { kind: 'skirt', len: .8, flare: .2, wave: 9 }),
  C('tutu', 'bottom', 'Tulle Tutu', 'f', { kind: 'skirt', len: .3, flare: .7, layers: 3, wave: 18 }, { prem: 150 }),
  C('skort', 'bottom', 'Tennis Skirt', 'f', { kind: 'skirt', len: .18, flare: .4, pleat: 20 }),
  C('bikini_bottom', 'bottom', 'Bikini Bottom', 'f', { kind: 'pants', len: 'brief', leg: 'tight' }),
  C('trunks', 'bottom', 'Swim Trunks', 'm', { kind: 'pants', len: 'short', leg: 'straight' }),
  C('pj_pants', 'bottom', 'Pajama Pants', 'u', { kind: 'pants', len: 'full', leg: 'wide' }),
  // ---- FULL BODY ----
  C('sundress', 'full', 'Sundress', 'f', { top: { neck: 'square', sleeve: 'none', straps: .02, fit: 'tight' }, skirt: { len: .45, flare: .35, wave: 6 } }),
  C('slip_dress', 'full', 'Satin Slip Dress', 'f', { top: { neck: 'v', sleeve: 'none', straps: .008, fit: 'tight', dip: .06 }, skirt: { len: .55, flare: .08 } }, { pat: 'satin' }),
  C('bodycon', 'full', 'Bodycon Dress', 'f', { top: { neck: 'scoop', sleeve: 'none', straps: .02, fit: 'tight' }, skirt: { len: .25, flare: -.02 } }),
  C('lbd', 'full', 'Little Black Dress', 'f', { top: { neck: 'off', sleeve: 'none', fit: 'tight' }, skirt: { len: .28, flare: .06 } }, { c1: '#16161a' }),
  C('wrap_dress', 'full', 'Wrap Dress', 'f', { top: { neck: 'v', sleeve: 'short', fit: 'tight', dip: .1 }, skirt: { len: .45, flare: .22 } }),
  C('tea_dress', 'full', 'Floral Tea Dress', 'f', { top: { neck: 'square', sleeve: 'puff', fit: 'tight' }, skirt: { len: .5, flare: .3, wave: 8 } }, { pat: 'floral' }),
  C('babydoll', 'full', 'Babydoll Dress', 'f', { top: { neck: 'square', sleeve: 'puff', fit: 'regular' }, skirt: { len: .3, flare: .45, from: .33 } }),
  C('shirt_dress', 'full', 'Shirt Dress', 'f', { top: { neck: 'collar', sleeve: 'short', fit: 'regular', buttons: 1 }, skirt: { len: .4, flare: .15 } }),
  C('sweater_dress', 'full', 'Sweater Dress', 'f', { top: { neck: 'turtle', sleeve: 'long', fit: 'regular' }, skirt: { len: .32, flare: .04 } }, { pat: 'knit' }),
  C('maxi_dress', 'full', 'Boho Maxi Dress', 'f', { top: { neck: 'v', sleeve: 'bell', fit: 'regular' }, skirt: { len: .85, flare: .3, wave: 10 } }),
  C('ballgown', 'full', 'Ball Gown', 'f', { top: { neck: 'tube', sleeve: 'none', fit: 'tight' }, skirt: { len: .92, flare: .5, layers: 2, wave: 10 } }, { prem: 650, pat: 'satin' }),
  C('evening', 'full', 'Evening Gown', 'f', { top: { neck: 'halter', sleeve: 'none', fit: 'tight' }, skirt: { len: .95, flare: .18, slit: 1 } }, { prem: 450, pat: 'sequin' }),
  C('mermaid_gown', 'full', 'Mermaid Gown', 'f', { top: { neck: 'tube', sleeve: 'none', fit: 'tight' }, skirt: { len: .95, flare: -.05, mermaid: 1 } }, { prem: 700, pat: 'satin' }),
  C('wedding', 'full', 'Wedding Dress', 'f', { top: { neck: 'off', sleeve: 'puff', fit: 'tight' }, skirt: { len: .95, flare: .55, layers: 3, wave: 14 } }, { prem: 1200, c1: '#f8f6f0', pat: 'lace' }),
  C('prom', 'full', 'Tulle Prom Dress', 'f', { top: { neck: 'v', sleeve: 'none', straps: .015, fit: 'tight' }, skirt: { len: .9, flare: .6, layers: 3, wave: 16 } }, { prem: 500 }),
  C('tennis_dress', 'full', 'Tennis Dress', 'f', { top: { neck: 'v', sleeve: 'none', straps: .035, fit: 'tight' }, skirt: { len: .2, flare: .4, pleat: 18 } }),
  C('overalls', 'full', 'Overall Shorts', 'f', { top: { neck: 'square', sleeve: 'none', straps: .025, low: .38 }, pants: { len: 'short', leg: 'straight' } }, { pat: 'denim' }),
  C('jumpsuit', 'full', 'Wide Jumpsuit', 'f', { top: { neck: 'v', sleeve: 'none', straps: .02, fit: 'regular' }, pants: { len: 'full', leg: 'wide' } }),
  C('romper', 'full', 'Romper', 'f', { top: { neck: 'square', sleeve: 'puff', fit: 'regular' }, pants: { len: 'short', leg: 'wide' } }),
  C('swimsuit', 'full', 'One-Piece Swimsuit', 'f', { top: { neck: 'scoop', sleeve: 'none', straps: .02, fit: 'tight' }, pants: { len: 'brief', leg: 'tight' } }),
  C('tracksuit', 'full', 'Tracksuit', 'u', { top: { neck: 'turtle', sleeve: 'long', fit: 'regular' }, pants: { len: 'full', leg: 'jogger' } }),
  C('suit', 'full', 'Business Suit', 'm', { top: { neck: 'collar', sleeve: 'long', fit: 'regular', buttons: 1 }, pants: { len: 'full', leg: 'straight' }, blazer: 1 }),
  C('tux', 'full', 'Tuxedo', 'm', { top: { neck: 'collar', sleeve: 'long', fit: 'regular', buttons: 1 }, pants: { len: 'full', leg: 'straight' }, blazer: 1 }, { prem: 600, c1: '#141418' }),
  C('pantsuit', 'full', 'Power Pantsuit', 'f', { top: { neck: 'v', sleeve: 'long', fit: 'tight' }, pants: { len: 'full', leg: 'wide' }, blazer: 1 }),
  C('pj_set', 'full', 'Silk PJ Set', 'f', { top: { neck: 'v', sleeve: 'short', fit: 'loose' }, pants: { len: 'full', leg: 'wide' } }, { pat: 'satin' }),
  C('nightie', 'full', 'Nightgown', 'f', { top: { neck: 'v', sleeve: 'none', straps: .01, fit: 'regular' }, skirt: { len: .5, flare: .2 } }, { pat: 'satin' }),
  // ---- OUTERWEAR ----
  C('blazer', 'outer', 'Blazer', 'u', { kind: 'blazer', len: .12 }),
  C('crop_blazer', 'outer', 'Cropped Blazer', 'f', { kind: 'blazer', len: -.05 }),
  C('cardigan', 'outer', 'Cardigan', 'f', { kind: 'cardigan', len: .1 }, { pat: 'knit' }),
  C('denim_jacket', 'outer', 'Denim Jacket', 'u', { kind: 'jacket', len: .0 }, { pat: 'denim' }),
  C('leather_jacket', 'outer', 'Leather Jacket', 'u', { kind: 'jacket', len: .0 }, { pat: 'leather', c1: '#1a1a1e', prem: 250 }),
  C('puffer', 'outer', 'Puffer Jacket', 'u', { kind: 'puffer', len: .05 }, { prem: 200 }),
  C('trench', 'outer', 'Trench Coat', 'f', { kind: 'coat', len: .55 }, { prem: 350, c1: '#c8b088' }),
  C('wool_coat', 'outer', 'Long Wool Coat', 'u', { kind: 'coat', len: .6 }, { prem: 380, pat: 'tweed' }),
  C('fur_coat', 'outer', 'Faux Fur Coat', 'f', { kind: 'coat', len: .45, fluffy: 1 }, { prem: 500, pat: 'velvet' }),
  C('kimono', 'outer', 'Kimono Cardigan', 'f', { kind: 'cardigan', len: .45 }, { pat: 'floral' }),
  C('shrug', 'outer', 'Bolero Shrug', 'f', { kind: 'blazer', len: -.15 }),
  C('robe', 'outer', 'Bath Robe', 'u', { kind: 'coat', len: .5 }, { pat: 'knit' }),
  // ---- SHOES ----
  C('sneakers', 'shoes', 'Sneakers', 'u', { kind: 'sneaker' }),
  C('chunky', 'shoes', 'Chunky Sneakers', 'f', { kind: 'sneaker', sole: .045 }),
  C('hightops', 'shoes', 'High-Tops', 'u', { kind: 'sneaker', high: .1 }, { prem: 220 }),
  C('flats', 'shoes', 'Ballet Flats', 'f', { kind: 'flat' }),
  C('loafers', 'shoes', 'Loafers', 'u', { kind: 'flat', sole: .02 }),
  C('pumps', 'shoes', 'Pumps', 'f', { kind: 'heel', heel: .07 }),
  C('stilettos', 'shoes', 'Stilettos', 'f', { kind: 'heel', heel: .1, thin: 1 }),
  C('platform', 'shoes', 'Platform Heels', 'f', { kind: 'heel', heel: .1, platform: .03 }),
  C('wedges', 'shoes', 'Wedges', 'f', { kind: 'heel', heel: .07, wedge: 1 }),
  C('strappy', 'shoes', 'Strappy Sandals', 'f', { kind: 'sandal', heel: .07 }),
  C('sandals', 'shoes', 'Flat Sandals', 'u', { kind: 'sandal' }),
  C('ankle_boots', 'shoes', 'Ankle Boots', 'f', { kind: 'boot', h: .12, heel: .05 }),
  C('combat', 'shoes', 'Combat Boots', 'u', { kind: 'boot', h: .16, sole: .035 }),
  C('knee_boots', 'shoes', 'Knee-High Boots', 'f', { kind: 'boot', h: .38, heel: .06 }, { prem: 180 }),
  C('thigh_boots', 'shoes', 'Thigh-High Boots', 'f', { kind: 'boot', h: .62, heel: .08 }, { prem: 300 }),
  C('slippers', 'shoes', 'Fluffy Slippers', 'u', { kind: 'slipper' }),
  C('barefoot', 'shoes', 'Barefoot', 'u', { kind: 'none' }),
  C('dress_shoes', 'shoes', 'Oxford Shoes', 'm', { kind: 'flat', sole: .02 }),
  // ---- HATS ----
  C('beanie', 'hat', 'Beanie', 'u', { kind: 'beanie' }), C('cap', 'hat', 'Baseball Cap', 'u', { kind: 'cap' }), C('sunhat', 'hat', 'Floppy Sun Hat', 'f', { kind: 'sunhat' }),
  C('beret', 'hat', 'Beret', 'f', { kind: 'beret' }), C('fedora', 'hat', 'Fedora', 'u', { kind: 'fedora' }), C('bucket', 'hat', 'Bucket Hat', 'u', { kind: 'bucket' }),
  C('cowboy', 'hat', 'Cowboy Hat', 'u', { kind: 'cowboy' }, { prem: 150 }), C('tiara', 'hat', 'Tiara', 'f', { kind: 'tiara' }, { prem: 300 }), C('crown', 'hat', 'Party Crown', 'u', { kind: 'crown' }, { prem: 80 }),
  // ---- HAIR ACCESSORIES ----
  C('headband', 'hairacc', 'Headband', 'f', { kind: 'headband' }), C('bow', 'hairacc', 'Hair Bow', 'f', { kind: 'bow' }), C('flower', 'hairacc', 'Flower Clip', 'f', { kind: 'flower' }),
  C('claw', 'hairacc', 'Claw Clip', 'f', { kind: 'claw' }), C('scrunchie', 'hairacc', 'Scrunchie', 'f', { kind: 'scrunchie' }), C('bandana', 'hairacc', 'Bandana', 'u', { kind: 'bandana' }),
  // ---- GLASSES ----
  C('round_glasses', 'glasses', 'Round Glasses', 'u', { kind: 'round' }), C('cat_eye', 'glasses', 'Cat-Eye Glasses', 'f', { kind: 'cat' }), C('square_glasses', 'glasses', 'Square Frames', 'u', { kind: 'square' }),
  C('sunglasses', 'glasses', 'Sunglasses', 'u', { kind: 'square', dark: 1 }), C('heart_shades', 'glasses', 'Heart Shades', 'f', { kind: 'heart', dark: 1 }, { prem: 60 }), C('aviators', 'glasses', 'Aviators', 'u', { kind: 'round', dark: 1, big: 1 }),
  // ---- JEWELRY & ACCESSORIES ----
  C('pendant', 'neck', 'Pendant Necklace', 'f', { kind: 'pendant' }), C('choker', 'neck', 'Choker', 'f', { kind: 'choker' }), C('pearls', 'neck', 'Pearl Necklace', 'f', { kind: 'pearls' }, { prem: 200 }),
  C('chain', 'neck', 'Gold Chain', 'u', { kind: 'chain' }), C('scarf', 'neck', 'Knit Scarf', 'u', { kind: 'scarf' }, { pat: 'knit' }),
  C('studs', 'ears', 'Stud Earrings', 'f', { kind: 'stud' }), C('hoops', 'ears', 'Hoop Earrings', 'f', { kind: 'hoop' }), C('drops', 'ears', 'Drop Earrings', 'f', { kind: 'drop' }), C('big_hoops', 'ears', 'Big Hoops', 'f', { kind: 'hoop', big: 1 }),
  C('crossbody', 'bag', 'Crossbody Bag', 'f', { kind: 'crossbody' }), C('tote', 'bag', 'Tote Bag', 'f', { kind: 'tote' }), C('backpack', 'bag', 'Mini Backpack', 'u', { kind: 'backpack' }), C('clutch', 'bag', 'Clutch', 'f', { kind: 'clutch' }, { prem: 120 }),
  C('bracelets', 'wrist', 'Bangles', 'f', { kind: 'bangles' }), C('watch', 'wrist', 'Watch', 'u', { kind: 'watch' }),
  C('belt', 'belt', 'Belt', 'u', { kind: 'belt' }), C('chain_belt', 'belt', 'Chain Belt', 'f', { kind: 'chainbelt' }),
  C('tights', 'socks', 'Sheer Tights', 'f', { kind: 'tights' }), C('fishnets', 'socks', 'Fishnets', 'f', { kind: 'tights', net: 1 }), C('knee_socks', 'socks', 'Knee Socks', 'f', { kind: 'socks', h: .38 }), C('ankle_socks', 'socks', 'Ankle Socks', 'u', { kind: 'socks', h: .1 }),
];
const CLOTH_BY = {}; CLOTHES.forEach(c => CLOTH_BY[c.id] = c);
const SLOT_INFO = [['top', '👚', 'Tops'], ['bottom', '👖', 'Bottoms'], ['full', '👗', 'Dresses & Sets'], ['outer', '🧥', 'Outerwear'], ['shoes', '👠', 'Shoes'], ['socks', '🧦', 'Hosiery'], ['hat', '👒', 'Hats'], ['hairacc', '🎀', 'Hair Acc.'], ['glasses', '🕶️', 'Glasses'], ['neck', '📿', 'Necklaces'], ['ears', '💎', 'Earrings'], ['bag', '👜', 'Bags'], ['wrist', '⌚', 'Wrist'], ['belt', '🪢', 'Belts']];
const OPTIONAL_SLOTS = ['outer', 'hat', 'hairacc', 'glasses', 'neck', 'ears', 'bag', 'wrist', 'belt', 'socks'];
const PALETTE = ['#f8f6f0', '#16161a', '#e8d8c0', '#c8a888', '#8a5a3a', '#f4c0cc', '#e8689a', '#c8203c', '#8a1a3a', '#f08a5a', '#f4c040', '#fff0a0', '#a8d870', '#3a8a5a', '#1a5a4a', '#80d0d0', '#5ab0e8', '#2a50a8', '#1a2448', '#b8a0e8', '#7a40b0', '#4a2a5a', '#888890', '#c8c8cc', '#d4af37', '#c0c0c8'];

// ---------- BUILD AVATAR ----------
function addMesh(parent, geo, mat, pos, scl, rot, name) {
  const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(pos[0], pos[1], pos[2]); if (scl) m.scale.set(scl[0], scl[1], scl[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true; m.receiveShadow = false; if (name) m.name = name; parent.add(m); return m;
}
function grp(parent, pos, name) { const g = new THREE.Group(); if (pos) g.position.set(...pos); if (name) g.name = name; parent.add(g); return g; }

AV.build = function (look, age, outfit) {
  const P = bodyParams(look, age);
  const ageScale = { baby: .3, child: .62, teen: .93, ya: 1, adult: 1, elder: .97 }[age] || 1;
  const H = (look.gender === 'f' ? 1.0 : 1.05) * (look.height ?? 1);
  const root = new THREE.Group(); root.name = 'avatar';
  const body = grp(root, [0, 0, 0], 'body'); body.scale.setScalar(ageScale * H);
  const sk = skinMat(look.skin);
  const J = { root, body };
  // legs/hips
  const legLen = .91;
  J.hips = grp(body, [0, legLen, 0]);
  J.spine = grp(J.hips, [0, 0, 0]);
  // torso skin
  J.torso = addMesh(J.spine, torsoGeo(P, -.075, .565, 0), sk, null, null, null, 'torso');
  // glutes, bust, belly
  J.chest = grp(J.spine, [0, .33, 0]);
  // neck/head
  J.neck = grp(J.chest, [0, .225, 0]);
  addMesh(J.neck, taperGeo(.043, .046, .075, 12, false), sk, [0, .07, .005]);
  J.head = grp(J.neck, [0, .19, .012]);
  const hs = age === 'child' ? 1.22 : age === 'teen' ? 1.05 : age === 'baby' ? 1.5 : 1; J.head.scale.setScalar(hs);
  addMesh(J.head, headGeo(), sk, null, null, null, 'head');
  buildFace(J, look, sk);
  // arms
  for (const side of [1, -1]) {
    const L = side > 0 ? 'L' : 'R';
    const sh = grp(J.chest, [side * (P.shoulder * .97 + .012), .135, -.005]); J['sh' + L] = sh;
    addMesh(sh, sphereGeo(.05 * P.arm, 12, 10), sk, [0, -.005, 0], [1, .95, .9]);
    addMesh(sh, taperGeo(.044 * P.arm, .036 * P.arm, .27, 12), sk);
    const el = grp(sh, [0, -.27, 0]); J['el' + L] = el;
    addMesh(el, taperGeo(.035 * P.limb, .026 * P.limb, .24, 12), sk);
    const wr = grp(el, [0, -.24, 0]); J['wr' + L] = wr;
    addMesh(wr, sphereGeo(.034, 12, 8), sk, [0, -.045, .006], [.68, 1.15, .4]);
    addMesh(wr, sphereGeo(.013, 8, 6), sk, [side * -.02, -.03, .018], [.9, 1.6, .9]);
  }
  for (const side of [1, -1]) {
    const L = side > 0 ? 'L' : 'R';
    const th = grp(J.hips, [side * .083, -.03, 0]); J['th' + L] = th;
    addMesh(th, taperGeo(.094 * P.leg, .058 * P.limb, .42, 16), sk);
    const kn = grp(th, [0, -.42, 0]); J['kn' + L] = kn;
    addMesh(kn, taperGeo(.057 * P.leg, .034 * P.limb, .42, 16), sk);
    const an = grp(kn, [0, -.42, 0]); J['an' + L] = an;
    J['foot' + L] = addMesh(an, sphereGeo(.043, 12, 8), sk, [0, -.038, .05], [.9, .62, 2.2]);
  }
  J.P = P; J.look = look; J.age = age; J.skinMat = sk; J.heel = 0; J.skirts = [];
  J.anim = { t: Math.random() * 10, blink: 2 + Math.random() * 3, cur: {} };
  if (look.preg) J.preg = look.preg;
  // hair
  const hair = look.hair || {};
  const hm = buildHair(hair.style || 'long', hair.c1 || '#3a2618', hair.ombre ? hair.c2 : null, hair.hl);
  if (hm) { J.head.add(hm); J.hairMesh = hm; }
  // outfit
  if (outfit) dressAvatar(J, outfit, look);
  root.userData.J = J;
  // shadow-casting tidy
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = true; } });
  AV.optimize(root);
  return root;
};

function buildFace(J, look, sk) {
  const h = J.head, fem = look.gender === 'f';
  const faceG = grp(h, null, 'face'); J.face = faceG;
  const eyeC = look.eye || '#5a3a20';
  const white = plainMat('#fbfbf8', .25), iris = plainMat(eyeC, .3), pupil = plainMat('#08080a', .2), shine = plainMat('#ffffff', .1, 0, { emissive: '#ffffff', emissiveIntensity: .6 });
  const lashM = plainMat('#141012', .7);
  const browC = look.brow || mixHex((look.hair && look.hair.c1) || '#3a2618', '#000', .25);
  J.eyes = [];
  for (const s of [1, -1]) {
    const th = s * .345, y = .012; const p = headSurf(y, th, -.007);
    const eg = grp(faceG, [p.x, p.y, p.z]); eg.rotation.y = th * .55;
    const es = (look.eyeSize ?? 1) * 1.02;
    addMesh(eg, sphereGeo(.0205 * es, 18, 12), white, [0, 0, 0], [1.2, .86, .42]);
    addMesh(eg, sphereGeo(.0128 * es, 16, 12), iris, [0, -.0008, .0086 * es], [1, 1.04, .3]);
    addMesh(eg, sphereGeo(.0066 * es, 12, 8), pupil, [0, -.0008, .0112 * es], [1, 1.04, .3]);
    addMesh(eg, sphereGeo(.0026, 6, 5), shine, [.0042 * s, .0045, .0125 * es]);
    const lashLen = fem ? (look.lashes ?? 1) : .35;
    const lash = new THREE.TorusGeometry(.0222 * es, .0013 + .001 * lashLen, 5, 16, Math.PI * .86);
    addMesh(eg, lash, lashM, [0, -.0005, .0055], [1.12, .86, .4], [0, 0, Math.PI * .07]).castShadow = false;
    if (fem && lashLen > .5) addMesh(eg, new THREE.BoxGeometry(.009 * lashLen, .0024, .002), lashM, [.0255 * s * es, .0085, .003], null, [0, 0, s * .5]).castShadow = false;
    if (look.shadow && look.shadowAmt > 0) { const sp = headSurf(y + .0115, th, .0012); const m = addMesh(faceG, new THREE.CircleGeometry(.02 * es, 18), plainMat(look.shadow, .6, 0, { transparent: true, opacity: .5 * look.shadowAmt, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [sp.x, sp.y, sp.z], [1.3, .62, 1], [-.15, th * .9, 0]); m.castShadow = false; }
    J.eyes.push(eg);
    const bp = headSurf(.043 + (look.browH || 0), s * .38, .0025);
    const bw = (look.browThick ?? 1);
    const brow = grp(faceG, [bp.x, bp.y, bp.z]); brow.rotation.y = s * .38 * .9;
    addMesh(brow, new THREE.TorusGeometry(.03, .0034 * bw, 5, 12, Math.PI * .5), plainMat(browC, .8), [0, -.022, .0035], [1.05, .75, 1], [0, 0, Math.PI * .25 + (s > 0 ? -.08 : .08)]).castShadow = false;
  }
  // nose
  const np = headSurf(-.024, 0, .006);
  const nz = look.nose ?? 1;
  addMesh(faceG, sphereGeo(.0085 * nz, 14, 10), sk, [np.x, np.y - .002, np.z - .005], [1.35, .9, 1.0]);
  addMesh(faceG, sphereGeo(.0075 * nz, 12, 8), sk, [np.x, np.y + .014, np.z - .008], [.75, 2.2, .9]);
  for (const s of [1, -1]) addMesh(faceG, sphereGeo(.005 * nz, 8, 6), sk, [np.x + s * .0085, np.y - .005, np.z - .009]);
  // mouth
  const lipC = look.lip ? mixHex(look.skin, look.lip, clamp(look.lipAmt ?? .7, 0, 1)) : mixHex(look.skin, '#c05a5a', fem ? .35 : .15);
  const lipM = plainMat(lipC, look.gloss ? .2 : .45);
  const mp = headSurf(-.062, 0, -.003);
  const mouth = grp(faceG, [mp.x, mp.y, mp.z]); J.mouth = mouth;
  const lf = look.lips ?? 1;
  addMesh(mouth, sphereGeo(.0105, 12, 8), lipM, [0, .0035, .0], [2.25 * (look.mouthW ?? 1), .55 * lf, .65]);
  addMesh(mouth, sphereGeo(.0105, 12, 8), lipM, [0, -.0045, -.0005], [2.05 * (look.mouthW ?? 1), .7 * lf, .7]);
  J.mouthOpen = addMesh(mouth, sphereGeo(.008, 10, 6), plainMat('#5a1a22', .6), [0, -.0005, .001], [1.8, .1, .5]);
  // ears
  for (const s of [1, -1]) { const ep = headSurf(-.01, s * Math.PI / 2, -.004); addMesh(faceG, sphereGeo(.02, 10, 8), sk, [ep.x, ep.y, ep.z - .008], [.35, .95, .6]); }
  // blush
  if (look.blush && look.blushAmt > 0) for (const s of [1, -1]) {
    const bp = headSurf(-.028, s * .6, .0015); const m = addMesh(faceG, new THREE.CircleGeometry(.019, 18), plainMat(look.blush, .9, 0, { transparent: true, opacity: .32 * look.blushAmt, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [bp.x, bp.y, bp.z], [1.2, .8, 1], [0, s * .6 * .95, 0]);
    m.castShadow = false;
  }
  if (look.freckles) { const fm = plainMat('#8a5a3a', .9, 0, { transparent: true, opacity: .6 }); for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; const p = headSurf(-.02 - (i % 4) * .006, s * (.25 + (i % 5) * .07), .0012); addMesh(faceG, sphereGeo(.0018, 5, 4), fm, [p.x, p.y, p.z], [1, 1, .3]).castShadow = false; } }
  if (look.facial && look.facial !== 'none') {
    const fh = plainMat(mixHex((look.hair && look.hair.c1) || '#3a2618', '#000', .1), .85);
    if (look.facial === 'beard' || look.facial === 'stubble') { const g = gridGeo(20, 8, (u, v) => { const th = lerp(-1.75, 1.75, u); const y = lerp(-.128, -.02 + (look.facial === 'beard' ? 0 : -.01), v); const p = headSurf(y, th, look.facial === 'beard' ? .012 : .002); return [p.x, p.y, p.z, v]; }); const m = addMesh(faceG, g, look.facial === 'stubble' ? plainMat(mixHex(look.skin, '#1a1410', .35), .95) : fh); }
    if (look.facial === 'mustache' || look.facial === 'goatee') addMesh(faceG, sphereGeo(.01, 10, 6), fh, [0, -.05, headSurf(-.05, 0).z], [2.6, .6, .8]);
    if (look.facial === 'goatee') addMesh(faceG, sphereGeo(.013, 10, 6), fh, [0, -.11, headSurf(-.11, 0).z - .004], [1.3, 1.4, .9]);
  }
}

// ---------- DRESSING ----------
function itemMat(it, sel, side) { return fabricMat(sel.c1 || it.c1 || '#3a5a9a', sel.c2 || '#ffffff', sel.pat || it.pat || 'solid', { side }); }
function dressAvatar(J, outfit, look) {
  const P = J.P;
  const parts = J.clothes = [];
  const add = (parent, geo, mat, pos, scl, rot) => { const m = addMesh(parent, geo, mat, pos, scl, rot); parts.push(m); return m; };
  let top = null, bottom = null, full = null;
  if (outfit.full && CLOTH_BY[outfit.full.id]) full = CLOTH_BY[outfit.full.id];
  else { if (outfit.top && CLOTH_BY[outfit.top.id]) top = CLOTH_BY[outfit.top.id]; if (outfit.bottom && CLOTH_BY[outfit.bottom.id]) bottom = CLOTH_BY[outfit.bottom.id]; }
  // socks / tights first
  if (outfit.socks && CLOTH_BY[outfit.socks.id]) {
    const it = CLOTH_BY[outfit.socks.id], sel = outfit.socks; const m = it.p.net ? fabricMat(sel.c1 || '#16161a', '#000', 'lace', { side: 0 }) : plainMat(sel.c1 || '#2a2226', .6, 0, it.p.kind === 'tights' ? { transparent: true, opacity: .55 } : null);
    for (const L of ['L', 'R']) {
      if (it.p.kind === 'tights') { add(J['th' + L], limbShell(.089 * P.leg, .056 * P.limb, .42, 0), m); add(J['kn' + L], limbShell(.054 * P.leg, .034 * P.limb, .42, 0), m); }
      else add(J['kn' + L], limbShell(.035 * P.leg + .002, .034 * P.limb, it.p.h, -.42 + it.p.h), m);
    }
  }
  const buildTop = (tp, sel, it) => {
    if (tp.none) return;
    const fit = tp.fit === 'tight' ? .009 : tp.fit === 'loose' ? .024 : .014;
    const lenY = { bra: .3, crop: .24, waist: .17, hip: .03, tunic: -.04 }[tp.len || 'hip'] ?? .03;
    let y1 = .55, dipF = 0, dipB = 0, dipW = .8;
    switch (tp.neck) { case 'v': dipF = .1 + (tp.dip || 0); dipW = .55; break; case 'scoop': dipF = .07; dipW = 1.1; break; case 'square': y1 = .5; dipF = .06; dipW = 1.3; break; case 'tube': y1 = .43; break; case 'off': y1 = .45; break; case 'halter': dipB = .2; dipF = .05; dipW = .4; break; }
    if (tp.low) y1 = tp.low + .04;
    const m = itemMat(it, sel, 0);
    const g = torsoGeo(P, lenY, y1, fit, { smoothBust: tp.fit !== 'tight' || tp.neck === 'crew' || tp.neck === 'turtle', dipF, dipB, dipW, dipP: tp.neck === 'v' ? 1 : 2, flare: tp.fit === 'loose' ? .08 : 0, flareY: .2 });
    add(J.spine, g, m);
    // bust shell
    if (tp.straps) for (const s of [1, -1]) { const sx = s * (P.shoulder * .55); add(J.chest, new THREE.TorusGeometry(.075, tp.straps * .5 + .003, 4, 12, Math.PI), m, [sx, .13, -.005], [.95, 1, .95 * 1.0], [0, Math.PI / 2, 0]); }
    if (tp.neck === 'halter') add(J.neck, new THREE.TorusGeometry(.05, .008, 5, 14), m, [0, .03, .0], [1, 1, .9], [Math.PI / 2 - .5, 0, 0]);
    if (tp.neck === 'turtle') add(J.neck, taperGeo(.052, .055, .09, 14, false), m, [0, .085, .005]);
    if (tp.neck === 'collar') for (const s of [1, -1]) add(J.chest, new THREE.BoxGeometry(.05, .006, .05), plainMat(sel.c2 && (sel.pat || 'solid') === 'solid' ? sel.c2 : (sel.c1 || '#fff'), .7), [s * .035, .215, R_(P, .54) * .9 - .01], null, [.9, s * -.5, s * .3]);
    if (tp.hood) add(J.chest, sphereGeo(.095, 14, 10), m, [0, .22, -.11], [1.1, .7, .8]);
    if (tp.ruffle) add(J.chest, new THREE.TorusGeometry(.06, .012, 6, 16), m, [0, .2, .04], [1.1, 1, .6], [Math.PI / 2 - .3, 0, 0]);
    if (tp.buttons) { const bm = plainMat('#f4f0e8', .4); for (let i = 0; i < 4; i++) { const yy = .5 - i * .1; if (yy < lenY) break; add(J.spine, sphereGeo(.0055, 6, 4), bm, [0, yy, R_(P, yy) * D_(P, yy) + fit + .002]); } }
    if (tp.pocket) add(J.spine, new THREE.BoxGeometry(.12, .06, .01), m, [0, .12, R_(P, .12) * D_(P, .12) + fit + .004]);
    if (tp.bikini) { /* tiny ties */ }
    // sleeves
    const sl = tp.sleeve || 'none';
    if (sl !== 'none' && !(tp.neck === 'tube')) for (const L of ['L', 'R']) {
      const sm = itemMat(it, sel, 1);
      const so = fit * .8 + .004;
      if (sl === 'cap') add(J['sh' + L], limbShell(.05 * P.arm + so, .045 * P.arm + so, .06, .02), sm);
      if (sl === 'short') add(J['sh' + L], limbShell(.05 * P.arm + so, .041 * P.arm + so, .14, .02), sm);
      if (sl === 'puff') { add(J['sh' + L], sphereGeo(.065 * P.arm, 12, 10), sm, [0, -.04, 0], [1, 1.05, 1]); }
      if (sl === 'long' || sl === 'bell' || sl === 'elbow') { add(J['sh' + L], limbShell(.05 * P.arm + so, .039 * P.arm + so, .29, .02), sm); add(J['el' + L], sphereGeo(.04 * P.arm + so, 10, 8), sm); if (sl !== 'elbow') add(J['el' + L], limbShell(.037 * P.limb + so, (sl === 'bell' ? .065 : .029 * P.limb + so), .22, 0, sl === 'bell' ? .02 : 0), sm); }
      if (tp.neck !== 'off') add(J['sh' + L], sphereGeo(.051 * P.arm + so, 12, 10), sm, [0, -.005, 0], [1, .95, .9]);
    }
  };
  const buildPants = (pp, sel, it) => {
    const m = itemMat(it, sel, 0), m2 = itemMat(it, sel, 1);
    const rise = pp.rise === 'high' ? .22 : .13;
    const off = pp.leg === 'tight' || pp.leg === 'skinny' ? .004 : .01;
    add(J.spine, torsoGeo(P, -.078, rise, Math.min(off, .005) + .002), m);
    if (pp.len === 'brief') return;
    const thighLen = { hot: .07, short: .14, mid: .24 }[pp.len] || .42;
    const wide = pp.leg === 'wide' ? .025 : pp.leg === 'straight' ? .008 : 0;
    for (const L of ['L', 'R']) {
      add(J['th' + L], limbShell(.09 * P.leg + off, lerp(.09 * P.leg, .057 * P.limb, thighLen / .42) + off + wide, thighLen, .02), m2);
      if (thighLen >= .42) {
        add(J['kn' + L], sphereGeo(.058 * P.leg + off + wide * .6, 12, 8), m);
        const shinLen = { capri: .24, ankle: .36 }[pp.len] || .4;
        let r2 = .035 * P.limb + off + wide, fl = 0;
        if (pp.leg === 'flare') fl = .05; if (pp.leg === 'jogger') r2 = .03 * P.limb + .006;
        add(J['kn' + L], limbShell(.055 * P.leg + off + wide, r2, shinLen, 0, fl), m2);
        if (pp.leg === 'jogger') add(J['kn' + L], taperGeo(.034, .034, .02, 12, false), m, [0, -.38, 0]);
      }
    }
  };
  const buildSkirt = (sp, sel, it) => {
    const m = itemMat(it, sel, 1); const top = (sp.from ?? .2) + .03;
    const layers = sp.layers || 1;
    for (let l = 0; l < layers; l++) {
      const len = sp.len * (1 - l * .12) + (top - .2), fl = sp.flare * (1 + l * .15);
      const g = gridGeo(40, 14, (u, v) => {
        const th = u * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const y = top - v * (len + .08);
        let r = Math.max(R_(P, Math.max(y, -.07)) + .01, P.hip + .012 + (y < .0 ? .03 : 0));
        if (y < top) r = Math.max(r, lerp(R_(P, top) + .007, P.hip + .03, sstep(top, -.05, y)));
        r += Math.max(0, (Math.min(.02, top) - y)) * fl;
        if (sp.mermaid && y < -.5) r += (-.5 - y) * .9;
        if (sp.pleat) r += Math.abs(Math.sin(th * sp.pleat / 2)) * .012 * v;
        if (sp.wave) r += Math.sin(th * sp.wave) * .012 * v * v;
        let d = y > .0 ? D_(P, y) : lerp(D_(P, 0), .85, sstep(0, -.25, y));
        let yy = y; if (sp.slit && Math.abs(th - .5) < .12) yy = y;
        return [r * s, yy - l * .012, r * c * d + (P.belly && c > 0 && y > .05 ? P.belly * .7 * c : 0), v * 3];
      });
      const mesh = add(J.spine, g, m); J.skirts.push(mesh);
    }
  };
  if (full) {
    const sel = outfit.full;
    buildTop(Object.assign({ len: 'waist' }, full.p.top, { len: full.p.skirt ? 'waist' : 'hip' }), sel, full);
    if (full.p.skirt) buildSkirt(full.p.skirt, sel, full);
    if (full.p.pants) buildPants(full.p.pants, sel, full);
    if (full.p.blazer) buildOuter({ kind: 'blazer', len: .1 }, { c1: sel.c1 || full.c1, c2: sel.c2, pat: sel.pat || full.pat }, full, add, J, P);
  } else {
    if (top) buildTop(top.p, outfit.top, top);
    if (bottom) { if (bottom.p.kind === 'skirt') buildSkirt(bottom.p, outfit.bottom, bottom); else buildPants(bottom.p, outfit.bottom, bottom); }
    if (!top && !bottom) { /* underwear */ buildPants({ len: 'brief', leg: 'tight' }, { c1: '#e8e0d8' }, { id: 'under' }); if (P.fem) buildTop({ neck: 'scoop', len: 'bra', fit: 'tight', straps: .01 }, { c1: '#e8e0d8' }, { id: 'under' }); }
  }
  if (outfit.outer && CLOTH_BY[outfit.outer.id]) buildOuter(CLOTH_BY[outfit.outer.id].p, outfit.outer, CLOTH_BY[outfit.outer.id], add, J, P);
  buildShoes(J, outfit.shoes && CLOTH_BY[outfit.shoes.id] ? outfit.shoes : { id: 'barefoot' }, add, P);
  buildAccessories(J, outfit, add, P);
}
function buildOuter(op, sel, it, add, J, P) {
  const m = itemMat(it, sel, 1), off = op.kind === 'puffer' ? .045 : op.fluffy ? .04 : .026;
  const y0 = .2 - (op.len || 0) - .1, open = op.kind === 'puffer' ? 0 : .32;
  const g = gridGeo(30, 14, (u, v) => {
    const th = lerp(open, Math.PI * 2 - open, u); const c = Math.cos(th);
    const y = lerp(Math.max(y0, -.6), .53, v);
    let r = R_(P, Math.max(y, -.07)) + off; if (y < 0) r = Math.max(r, P.hip + off + (-y) * .25);
    if (op.kind === 'puffer') r += Math.abs(Math.sin(y * 50)) * .01;
    const d = y > 0 ? D_(P, y) : .85;
    return [r * Math.sin(th), y, r * c * d + (P.fem && y > .3 && y < .45 && c > .3 ? P.bust * .9 * c : 0), y * 3];
  });
  add(J.spine, g, m);
  if (op.kind === 'blazer' || op.kind === 'coat') for (const s of [1, -1]) add(J.chest, new THREE.BoxGeometry(.035, .14, .008), m, [s * .055, .14, R_(P, .48) * .62 + .03], null, [-.25, 0, s * .35]);
  if (op.kind === 'hoodie' || op.kind === 'puffer') add(J.neck, taperGeo(.06, .065, .06, 14, false), m, [0, .05, 0]);
  for (const L of ['L', 'R']) {
    add(J['sh' + L], sphereGeo(.054 * P.arm + off * .7, 12, 10), m, [0, -.005, 0]);
    add(J['sh' + L], limbShell(.052 * P.arm + off * .7, .043 * P.arm + off * .6, .29, .02), m);
    add(J['el' + L], sphereGeo(.043 * P.arm + off * .6, 10, 8), m);
    add(J['el' + L], limbShell(.04 * P.limb + off * .6, .033 * P.limb + off * .5, .22, 0), m);
  }
}
function buildShoes(J, sel, add, P) {
  const it = CLOTH_BY[sel.id] || CLOTH_BY.barefoot; const sp = it.p; const c1 = sel.c1 || it.c1 || '#e8e4dc', c2 = sel.c2 || '#ffffff';
  const m = fabricMat(c1, c2, sel.pat || (sp.kind === 'sneaker' ? 'solid' : 'leather'), {}), sole = plainMat(sp.kind === 'sneaker' ? '#f4f4f0' : '#1a1a1a', .7);
  const heel = sp.heel || 0; J.heel = heel + (sp.platform || 0);
  for (const L of ['L', 'R']) {
    const an = J['an' + L]; const foot = J['foot' + L];
    if (sp.kind === 'none') { foot.visible = true; continue; }
    foot.visible = sp.kind === 'sandal';
    an.userData.pitch = heel ? -Math.min(.5, heel * 4.2) : 0;
    const so = (sp.sole || .018) + (sp.platform || 0);
    if (sp.kind === 'sneaker') { add(an, sphereGeo(.047, 14, 10), m, [0, -.032, .045], [.9, .75, 2.05]); add(an, new THREE.BoxGeometry(.088, so, .21), sole, [0, -.064, .045]); if (sp.high) add(an, taperGeo(.042, .044, sp.high, 12, false), m, [0, sp.high - .04, 0]); }
    if (sp.kind === 'flat' || sp.kind === 'slipper') { add(an, sphereGeo(.044, 14, 10), sp.kind === 'slipper' ? fabricMat(c1, c2, 'velvet') : m, [0, -.04, .05], [.9, .55, 2.05], null); add(an, new THREE.BoxGeometry(.084, so, .2), sole, [0, -.062, .048]); if (sp.kind === 'slipper') add(an, sphereGeo(.05, 10, 8), fabricMat(c1, c2, 'velvet'), [0, -.04, .08], [1, .7, 1.4]); }
    if (sp.kind === 'heel' || sp.kind === 'sandal') {
      if (sp.kind === 'heel') add(an, sphereGeo(.043, 14, 10), m, [0, -.036, .055], [.9, .55, 1.9]);
      else { for (let i = 0; i < 3; i++) add(an, new THREE.BoxGeometry(.085, .006, .012), m, [0, -.045, .02 + i * .04]); }
      add(an, new THREE.BoxGeometry(.08, .012 + (sp.platform || 0), .2), sole, [0, -.064 - (sp.platform || 0) / 2, .05]);
      if (heel) { const hg = sp.wedge ? new THREE.BoxGeometry(.06, heel, .09) : new THREE.CylinderGeometry(sp.thin ? .006 : .012, sp.thin ? .004 : .01, heel, 8); add(an, hg, sp.wedge ? m : sole, [0, -.064 - heel / 2, sp.wedge ? -.0 : -.035]); }
    }
    if (sp.kind === 'boot') {
      add(an, sphereGeo(.046, 14, 10), m, [0, -.034, .05], [.92, .7, 2]); add(an, new THREE.BoxGeometry(.088, so, .21), sole, [0, -.064, .05]);
      const kn = J['kn' + L]; const h = Math.min(sp.h, .42);
      add(kn, limbShell(lerp(.034 * P.limb, .054 * P.leg, h / .42) + .008, .036 * P.limb + .007, h, -.42 + h), m);
      if (sp.h > .42) { add(kn, sphereGeo(.058 * P.leg + .006, 12, 8), m); add(J['th' + L], limbShell(lerp(.056, .088 * P.leg, (sp.h - .42) / .42) + .008, .057 * P.limb + .008, sp.h - .42, -.42 + (sp.h - .42)), m); }
      if (heel) add(an, new THREE.CylinderGeometry(.013, .011, heel, 8), sole, [0, -.064 - heel / 2, -.03]);
    }
  }
}
function buildAccessories(J, o, add, P) {
  const gold = plainMat('#d4af37', .25, .9), silver = plainMat('#d0d0d8', .2, .9);
  const metal = sel => (sel.c1 === '#c0c0c8' || sel.c1 === '#c8c8cc' ? silver : sel.c1 && sel.c1 !== '#d4af37' ? plainMat(sel.c1, .3, .6) : gold);
  const H = J.head;
  if (o.hat && CLOTH_BY[o.hat.id]) {
    const it = CLOTH_BY[o.hat.id], sel = o.hat, m = itemMat(it, sel, 1), k = it.p.kind;
    if (k === 'beanie') { add(H, sphereGeo(.122, 18, 12), m, [0, .03, -.01], [1, .95, 1.02]); add(H, new THREE.TorusGeometry(.112, .016, 8, 22), m, [0, .0, -.01], [1, 1.02, 1], [Math.PI / 2 + .15, 0, 0]); }
    if (k === 'cap') { add(H, new THREE.SphereGeometry(.118, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, [0, .03, -.005]); add(H, new THREE.CylinderGeometry(.08, .08, .008, 18, 1, false, -Math.PI / 2, Math.PI), m, [0, .035, .1], [1, 1, 1.2]); }
    if (k === 'sunhat' || k === 'cowboy' || k === 'fedora' || k === 'bucket') {
      const br = { sunhat: .24, cowboy: .19, fedora: .16, bucket: .15 }[k];
      add(H, new THREE.CylinderGeometry(br, br, .006, 28), m, [0, .07, -.01], [1, 1, .95], [k === 'sunhat' ? -.1 : 0, 0, 0]);
      add(H, new THREE.CylinderGeometry(k === 'bucket' ? .1 : .095, .115, k === 'cowboy' ? .11 : .09, 20), m, [0, .115, -.01]);
      if (k !== 'bucket') add(H, new THREE.CylinderGeometry(.117, .117, .022, 20, 1, true), plainMat(sel.c2 || '#222', .6), [0, .08, -.01]);
    }
    if (k === 'beret') add(H, sphereGeo(.13, 16, 10), m, [.02, .1, -.01], [1, .35, 1], [0, 0, -.25]);
    if (k === 'tiara' || k === 'crown') { const gm = metal(sel); add(H, new THREE.TorusGeometry(.098, .006, 6, 24, k === 'tiara' ? Math.PI : Math.PI * 2), gm, [0, .085, -.01], null, [Math.PI / 2 + (k === 'tiara' ? -.25 : 0), 0, k === 'tiara' ? Math.PI : 0]); for (let i = 0; i < (k === 'tiara' ? 5 : 8); i++) { const a = k === 'tiara' ? -.9 + i * .45 : i / 8 * 6.28; add(H, new THREE.ConeGeometry(.012, k === 'tiara' ? .03 + (i === 2 ? .02 : 0) : .04, 6), gm, [Math.sin(a) * .098, .11, Math.cos(a) * .098 - .01]); if (k === 'tiara') add(H, sphereGeo(.006, 6, 4), plainMat('#c8f0ff', .05, .2, { emissive: '#406080' }), [Math.sin(a) * .1, .13, Math.cos(a) * .1 - .008]); } }
  }
  if (o.hairacc && CLOTH_BY[o.hairacc.id]) {
    const it = CLOTH_BY[o.hairacc.id], sel = o.hairacc, m = itemMat(it, sel, 1), k = it.p.kind;
    if (k === 'headband') add(H, new THREE.TorusGeometry(.118, .007, 6, 24, Math.PI), m, [0, .04, .0], [1, 1.05, 1], [-Math.PI / 2 + .55 + Math.PI / 2, Math.PI / 2, Math.PI / 2]);
    if (k === 'bow') { add(H, new THREE.ConeGeometry(.03, .05, 8), m, [.03, .1, -.09], null, [0, 0, Math.PI / 2]); add(H, new THREE.ConeGeometry(.03, .05, 8), m, [-.03, .1, -.09], null, [0, 0, -Math.PI / 2]); add(H, sphereGeo(.012, 8, 6), m, [0, .1, -.095]); }
    if (k === 'flower') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; add(H, sphereGeo(.014, 8, 6), m, [.085 + Math.cos(a) * .014, .06 + Math.sin(a) * .014, .06], [1, 1, .4], [0, .8, 0]); } add(H, sphereGeo(.008, 6, 5), plainMat('#f8d040', .5), [.088, .06, .064]); }
    if (k === 'claw') add(H, new THREE.BoxGeometry(.06, .03, .025), m, [0, .02, -.13]);
    if (k === 'scrunchie') add(H, new THREE.TorusGeometry(.03, .013, 8, 14), m, [0, .08, -.11], null, [.4, 0, 0]);
    if (k === 'bandana') add(H, new THREE.SphereGeometry(.122, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), m, [0, .025, -.008]);
  }
  if (o.glasses && CLOTH_BY[o.glasses.id]) {
    const it = CLOTH_BY[o.glasses.id], sel = o.glasses, k = it.p.kind; const fm = plainMat(sel.c1 || '#1a1a1a', .3, .3);
    const lens = plainMat(it.p.dark ? '#1a1a22' : '#cfe8f5', .05, .3, { transparent: true, opacity: it.p.dark ? .85 : .25 });
    const z = headSurf(.004, 0).z + .02, sz = it.p.big ? 1.2 : 1;
    for (const s of [1, -1]) {
      const x = s * .038;
      if (k === 'round') add(J.face, new THREE.TorusGeometry(.019 * sz, .0022, 6, 20), fm, [x, .004, z]);
      else if (k === 'heart') add(J.face, new THREE.TorusGeometry(.02, .003, 6, 4), plainMat(sel.c1 || '#e83a7a', .3), [x, .004, z], null, [0, 0, Math.PI / 4]);
      else { add(J.face, new THREE.TorusGeometry(.021 * sz, .0024, 4, 4), fm, [x, .004, z], [1.25, .85, 1], [0, 0, Math.PI / 4]); if (k === 'cat') add(J.face, new THREE.BoxGeometry(.012, .004, .004), fm, [x + s * .022, .015, z], null, [0, 0, s * .6]); }
      add(J.face, new THREE.CircleGeometry(.018 * sz, 16), lens, [x, .004, z - .001]);
      add(J.face, new THREE.BoxGeometry(.003, .003, .1), fm, [s * .062, .008, z - .05]);
    }
    add(J.face, new THREE.BoxGeometry(.02, .003, .003), fm, [0, .008, z]);
  }
  if (o.neck && CLOTH_BY[o.neck.id]) {
    const it = CLOTH_BY[o.neck.id], sel = o.neck, k = it.p.kind;
    const nz = .005;
    if (k === 'choker') add(J.neck, taperGeo(.0465, .0465, .014, 16, false), plainMat(sel.c1 || '#16161a', .5), [0, .05, nz]);
    if (k === 'pendant' || k === 'chain') { const gm = metal(sel); add(J.chest, new THREE.TorusGeometry(.085, .003, 5, 30), gm, [0, .2, .04], [.9, 1, 1], [Math.PI / 2 - .55, 0, 0]); if (k === 'pendant') add(J.chest, sphereGeo(.009, 8, 6), plainMat(sel.c2 || '#e83a7a', .1, .3), [0, .135, R_(P, .47) * .62 + .02]); }
    if (k === 'pearls') { const pm = plainMat('#f8f4ec', .2, .1); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; add(J.chest, sphereGeo(.006, 6, 5), pm, [Math.sin(a) * .078, .2 - Math.max(0, Math.cos(a)) * .055, Math.cos(a) * .065 + .01]); } }
    if (k === 'scarf') { const m = itemMat(it, sel, 1); add(J.neck, new THREE.TorusGeometry(.06, .025, 10, 20), m, [0, .02, .0], [1, 1, .9], [Math.PI / 2, 0, 0]); add(J.chest, new THREE.BoxGeometry(.06, .2, .02), m, [.04, .1, .1], null, [-.2, 0, .1]); }
  }
  if (o.ears && CLOTH_BY[o.ears.id]) {
    const it = CLOTH_BY[o.ears.id], sel = o.ears, k = it.p.kind, gm = metal(sel);
    for (const s of [1, -1]) { const ep = headSurf(-.03, s * Math.PI / 2, .002); const p = [ep.x, ep.y, ep.z];
      if (k === 'stud') add(J.face, sphereGeo(.005, 8, 6), plainMat(sel.c2 || '#e8f4ff', .05, .4, { emissive: '#333' }), p);
      if (k === 'hoop') add(J.face, new THREE.TorusGeometry(it.p.big ? .03 : .016, .0022, 6, 20), gm, [p[0], p[1] - (it.p.big ? .03 : .016), p[2]], null, [0, Math.PI / 2, 0]);
      if (k === 'drop') { add(J.face, new THREE.CylinderGeometry(.0015, .0015, .025, 4), gm, [p[0], p[1] - .014, p[2]]); add(J.face, sphereGeo(.007, 8, 6), plainMat(sel.c2 || '#e83a7a', .1, .3), [p[0], p[1] - .03, p[2]], [1, 1.4, 1]); } }
  }
  if (o.bag && CLOTH_BY[o.bag.id]) {
    const it = CLOTH_BY[o.bag.id], sel = o.bag, k = it.p.kind; const m = fabricMat(sel.c1 || '#8a5a3a', sel.c2 || '#fff', sel.pat || 'leather');
    if (k === 'crossbody') { add(J.spine, new THREE.BoxGeometry(.12, .09, .04), m, [P.hip + .04, .06, .03], null, [0, 0, .05]); add(J.spine, new THREE.TorusGeometry(.22, .004, 4, 30), plainMat('#2a1a10', .6), [.02, .3, .0], [.85, 1.1, .7], [0, 0, -.55]); }
    if (k === 'tote') add(J.shL, new THREE.BoxGeometry(.05, .22, .26), m, [.07, -.2, 0]);
    if (k === 'backpack') add(J.chest, new THREE.BoxGeometry(.2, .24, .09), m, [0, .05, -R_(P, .38) * .7 - .06]);
    if (k === 'clutch') add(J.wrR, new THREE.BoxGeometry(.03, .1, .16), m, [-.03, -.06, .0]);
  }
  if (o.wrist && CLOTH_BY[o.wrist.id]) { const sel = o.wrist, k = CLOTH_BY[sel.id].p.kind, gm = metal(sel); if (k === 'bangles') for (let i = 0; i < 3; i++) add(J.elR, new THREE.TorusGeometry(.034, .003, 5, 16), gm, [0, -.215 + i * .01, 0], null, [Math.PI / 2, 0, 0]); else { add(J.elL, new THREE.TorusGeometry(.03, .006, 5, 16), plainMat(sel.c1 || '#1a1a1a', .5), [0, -.215, 0], null, [Math.PI / 2, 0, 0]); add(J.elL, new THREE.BoxGeometry(.025, .008, .025), gm, [0, -.215, .03]); } }
  if (o.belt && CLOTH_BY[o.belt.id]) { const sel = o.belt; const k = CLOTH_BY[sel.id].p.kind; const m = k === 'chainbelt' ? metal(sel) : plainMat(sel.c1 || '#2a1a10', .4); add(J.spine, torsoGeo(P, .175, .2, .02, { nv: 2 }), m); add(J.spine, new THREE.BoxGeometry(.035, .03, .01), metal({}), [0, .188, R_(P, .19) * D_(P, .19) + .025]); }
}

// ---------- POSES / ANIMATION ----------
// target rotations; pose(J, name, t)
const POSES = {};
function T(o) { return o; }
AV.animate = function (root, anim, dt, opts = {}) {
  const J = root.userData.J; if (!J) return;
  const A = J.anim; A.t += dt; const t = A.t;
  const tg = {}; // joint -> [rx, ry, rz]
  const set = (j, x = 0, y = 0, z = 0) => tg[j] = [x, y, z];
  let hipsY = .91, hipsZ = 0, rootRX = 0, rootY = 0, lean = 0, bodyRY = 0;
  const legSkirt = J.skirts.length && J.skirts.some(s => s.geometry.boundingBox || true);
  const s = Math.sin, c = Math.cos;
  // defaults: relaxed stand
  set('shL', .05, 0, .1); set('shR', .05, 0, -.1); set('elL', -.15); set('elR', -.15); set('thL', 0, 0, .02); set('thR', 0, 0, -.02);
  set('knL'); set('knR'); set('anL'); set('anR'); set('spine'); set('chest'); set('neck'); set('head'); set('wrL'); set('wrR');
  if (opts.seatH === undefined && ['eat', 'read_sit', 'game', 'type', 'talk_sit', 'piano'].includes(anim)) anim = anim === 'eat' ? 'drink' : anim === 'read_sit' ? 'read_stand' : anim === 'talk_sit' ? 'talk' : 'counter';
  const br = s(t * 1.6) * .012; tg.chest[0] = br; tg.shL[2] += br; tg.shR[2] -= br;
  let mouth = 0, talk = false;
  switch (anim) {
    case 'walk': case 'run': {
      const run = anim === 'run'; const sp = run ? 11 : 7.2 * (opts.speed || 1); const amp = run ? .65 : (J.longSkirt ? .32 : .45);
      const ph = t * sp; const a = s(ph) * amp;
      set('thL', -a, 0, .02); set('thR', a, 0, -.02);
      set('knL', Math.max(0, s(ph + 1.6)) * (run ? 1.3 : .75) + .05); set('knR', Math.max(0, s(ph + 1.6 + Math.PI)) * (run ? 1.3 : .75) + .05);
      set('anL', -a * .3 + .1); set('anR', a * .3 + .1);
      set('shL', a * .7, 0, .1); set('shR', -a * .7, 0, -.1); set('elL', run ? -1.3 : -.35); set('elR', run ? -1.3 : -.35);
      hipsY += Math.abs(c(ph)) * (run ? .04 : .022) - (run ? .03 : .01); tg.spine = [run ? .15 : .03, s(ph) * .08, 0]; tg.chest[1] = -s(ph) * .12;
      if (J.P.fem && !run) tg.spine[2] = s(ph) * .04;
      break; }
    case 'sit': case 'eat': case 'type': case 'read_sit': case 'game': case 'piano': case 'toilet': case 'talk_sit': {
      hipsY = opts.seatH !== undefined ? opts.seatH + .06 : .5; hipsZ = -.02;
      set('thL', -1.5, 0, .08); set('thR', -1.5, 0, -.08); set('knL', 1.5); set('knR', 1.5); set('anL', .05); set('anR', .05);
      set('shL', -.25, 0, .12); set('shR', -.25, 0, -.12); set('elL', -.6); set('elR', -.6);
      if (anim === 'eat') { const k = (s(t * 2.2) + 1) / 2; set('shR', -.5 - k * .5, 0, -.25); set('elR', -1.4 - k * .9); mouth = k > .8 ? .5 : 0; set('shL', -.4, 0, .15); set('elL', -.9); }
      if (anim === 'type' || anim === 'game' || anim === 'piano') { set('shL', -.75, 0, .18); set('shR', -.75, 0, -.18); set('elL', -.7 + s(t * 14) * .05); set('elR', -.7 + s(t * 13 + 1) * .05); tg.head[0] = .12; if (anim === 'piano') { tg.shL[1] = s(t * 3) * .2; tg.shR[1] = s(t * 3 + 2) * .2; } }
      if (anim === 'read_sit') { set('shL', -.6, 0, .25); set('shR', -.6, 0, -.25); set('elL', -1.5); set('elR', -1.5); tg.head[0] = .3; }
      if (anim === 'talk_sit') { talk = true; set('shR', -.4 + s(t * 2) * .2, 0, -.3); set('elR', -1.1 + s(t * 3) * .3); }
      if (anim === 'toilet') { set('shL', -.3, 0, .15); set('shR', -.3, 0, -.15); set('elL', -1.5); set('elR', -1.5); tg.spine[0] = .25; }
      break; }
    case 'lie': case 'sleep': case 'bath': case 'lift': {
      rootRX = -Math.PI / 2; hipsY = .91;
      set('shL', .1, 0, .2); set('shR', .1, 0, -.2); set('elL', -.3); set('elR', -.3); set('thL', -.05, 0, .06); set('thR', -.05, 0, -.06);
      if (anim === 'sleep') { tg.head[1] = .35; set('shL', -.6, 0, .4); set('elL', -1.8); }
      if (anim === 'lift') { const k = (s(t * 2.4) + 1) / 2; set('shL', -1.6 + 0, 0, .55); set('shR', -1.6, 0, -.55); set('elL', -1.6 + k * 1.5, 0); set('elR', -1.6 + k * 1.5); }
      if (anim === 'bath') { set('knL', .6); set('knR', .6); set('thL', -.5, 0, .1); set('thR', -.5, 0, -.1); rootRX = -1.2; }
      break; }
    case 'dance': case 'dance2': case 'dance3': {
      const sp = 5.2; const ph = t * sp; const style = anim === 'dance' ? 0 : anim === 'dance2' ? 1 : 2;
      hipsY -= Math.abs(s(ph)) * .05; tg.spine = [0, s(ph * .5) * .25, s(ph) * .14];
      if (style === 0) { set('shL', -1.2 + s(ph) * .4, 0, .9 + s(ph) * .3); set('shR', -1.2 - s(ph) * .4, 0, -.9 + s(ph) * .3); set('elL', -1.2); set('elR', -1.2); }
      if (style === 1) { set('shL', 0, 0, 2.6 + s(ph) * .3); set('shR', 0, 0, -2.6 + s(ph) * .3); set('elL', -.3); set('elR', -.3); }
      if (style === 2) { set('shL', -.4 + s(ph) * .8, 0, .3); set('shR', -.4 - s(ph) * .8, 0, -.3); set('elL', -1.6); set('elR', -1.6); bodyRY = s(ph * .25) * 1.2; }
      set('thL', -Math.max(0, s(ph)) * .4, 0, .08); set('thR', -Math.max(0, -s(ph)) * .4, 0, -.08); set('knL', Math.max(0, s(ph)) * .7); set('knR', Math.max(0, -s(ph)) * .7);
      tg.head = [s(ph * 2) * .1, 0, s(ph) * .1]; mouth = .2; break; }
    case 'talk': case 'talk2': {
      talk = true; const ph = t * 2.3 + (anim === 'talk2' ? 2 : 0);
      set('shR', -.3 + s(ph) * .25, 0, -.25 - s(ph * .7) * .15); set('elR', -1.1 + s(ph * 1.3) * .4); set('shL', -.1 + s(ph * .8 + 1) * .15, 0, .2); set('elL', -.6 + s(ph * .9) * .3);
      tg.head = [s(ph * .6) * .08, s(ph * .4) * .15, 0]; break; }
    case 'laugh': { mouth = .8; tg.spine[0] = -.12 + s(t * 9) * .04; set('shL', -.2, 0, .2); set('shR', -.2, 0, -.2); set('elL', -1.6); set('elR', -1.6); tg.head[0] = -.25; break; }
    case 'hug': { set('shL', -1.3, -.4, .2); set('shR', -1.3, .4, -.2); set('elL', -.8, 0, 0); set('elR', -.8); tg.spine[0] = .08; tg.head = [0, .4, 0]; break; }
    case 'kiss': { tg.spine[0] = .12; tg.head = [.1, .3, 0]; set('shL', -1.0, -.3, .2); set('shR', -1.0, .3, -.2); set('elL', -1.0); set('elR', -1.0); break; }
    case 'wave': { set('shR', -.2, 0, -2.6); set('elR', -.4 + s(t * 10) * .4); talk = true; break; }
    case 'cheer': { set('shL', 0, 0, 2.7); set('shR', 0, 0, -2.7); hipsY += Math.abs(s(t * 7)) * .06; mouth = .7; break; }
    case 'angry': { set('shL', -.3, 0, .5); set('shR', -.3, 0, -.5); set('elL', -2.0 + s(t * 8) * .2); set('elR', -2.0 + s(t * 8 + 1) * .2); tg.spine[0] = .1; talk = true; mouth = .4; break; }
    case 'cry': { set('shL', -1.3, 0, .2); set('shR', -1.3, 0, -.2); set('elL', -2.3); set('elR', -2.3); tg.head[0] = .35; tg.spine[0] = .15 + s(t * 6) * .03; break; }
    case 'fight': { const k = s(t * 9); set('shL', -1.4 - k * .3, 0, .3); set('shR', -1.4 + k * .3, 0, -.3); set('elL', -1.5 + k * .8); set('elR', -1.5 - k * .8); tg.spine[1] = k * .3; hipsY -= .04; break; }
    case 'cook': case 'counter': case 'wash': { set('shL', -.75, 0, .15); set('shR', -.75, 0, -.15); set('elL', -.8 + s(t * 6) * .25); set('elR', -.8 + s(t * 6 + 2) * .25); tg.head[0] = .3; tg.spine[0] = .08; break; }
    case 'fridge': { set('shR', -1.1, 0, -.1); set('elR', -.3); tg.head[0] = .15; break; }
    case 'phone': { set('shR', -.9, 0, -.25); set('elR', -2.2); tg.head[1] = .1; talk = true; break; }
    case 'jog_place': case 'treadmill': { const ph = t * 10; const a = s(ph) * .6; set('thL', -a); set('thR', a); set('knL', Math.max(0, s(ph + 1.6)) * 1.2 + .1); set('knR', Math.max(0, s(ph + 1.6 + Math.PI)) * 1.2 + .1); set('shL', a * .8, 0, .1); set('shR', -a * .8, 0, -.1); set('elL', -1.4); set('elR', -1.4); hipsY += Math.abs(c(ph)) * .04 - .02; tg.spine[0] = .1; break; }
    case 'punch': { const k = s(t * 7), k2 = s(t * 7 + Math.PI); set('shL', -1.5, 0, .1); set('shR', -1.5, 0, -.1); set('elL', -1.6 + Math.max(0, k) * 1.5); set('elR', -1.6 + Math.max(0, k2) * 1.5); tg.spine[1] = k * .25; hipsY -= .05; set('thL', -.2); set('thR', .2); set('knL', .2); set('knR', .2); break; }
    case 'yoga': { const ph = Math.floor(t / 6) % 3; if (ph === 0) { set('shL', 0, 0, 3.0); set('shR', 0, 0, -3.0); } else if (ph === 1) { set('shL', 0, 0, 1.55); set('shR', 0, 0, -1.55); set('thL', -.1, 0, .7); set('knL', .1); hipsY -= .12; set('knR', .3); set('thR', 0, 0, -.25); } else { hipsY = .3; set('thL', -1.6, 0, .6); set('thR', -1.6, 0, -.6); set('knL', 2.4, 0, 0); set('knR', 2.4); set('shL', -.3, 0, .3); set('shR', -.3, 0, -.3); set('elL', -.3); set('elR', -.3); } break; }
    case 'pushup': { rootRX = -1.35; hipsY = .91; const k = (s(t * 4) + 1) / 2; set('shL', -1.5, 0, .25); set('shR', -1.5, 0, -.25); set('elL', -k * 1.3); set('elR', -k * 1.3); rootY = .15 + k * .12; break; }
    case 'situp': { rootRX = -Math.PI / 2; const k = (s(t * 4) + 1) / 2; tg.spine[0] = -k * 1.1; set('thL', -.9); set('thR', -.9); set('knL', 1.7); set('knR', 1.7); set('shL', -.5, 0, .4); set('shR', -.5, 0, -.4); set('elL', -2.4); set('elR', -2.4); break; }
    case 'pullup': { const k = (s(t * 3) + 1) / 2; set('shL', 0, 0, 2.9 - k * .5); set('shR', 0, 0, -2.9 + k * .5); set('elL', -k * 1.6); set('elR', -k * 1.6); rootY = .55 + k * .35; set('knL', .6); set('knR', .6); break; }
    case 'cycle': { hipsY = .82; const ph = t * 7; set('thL', -1.0 + s(ph) * .5); set('thR', -1.0 - s(ph) * .5); set('knL', 1.2 - s(ph) * .5); set('knR', 1.2 + s(ph) * .5); set('shL', -1.0, 0, .2); set('shR', -1.0, 0, -.2); set('elL', -.2); set('elR', -.2); tg.spine[0] = .35; break; }
    case 'paint': { set('shR', -1.2 + s(t * 3) * .3, 0, -.3 + c(t * 3) * .2); set('elR', -.6 + s(t * 4) * .3); set('shL', -.5, 0, .2); set('elL', -1.2); tg.head[0] = .05; break; }
    case 'guitar': { set('shL', -.8, .3, .5); set('elL', -1.6); set('shR', -.4, 0, -.3); set('elR', -1.4 + s(t * 12) * .25); tg.head[0] = .2; tg.head[1] = .2; mouth = .3; break; }
    case 'clean': case 'mop': { const k = s(t * 5); set('shL', -.9 + k * .2, 0, .15); set('shR', -.6 + k * .2, 0, -.15); set('elL', -.4); set('elR', -.4); tg.spine[0] = .35; tg.spine[1] = k * .2; set('knL', .25); set('knR', .25); hipsY -= .04; break; }
    case 'garden': case 'crouch': { hipsY = .42; set('thL', -1.9, 0, .25); set('thR', -1.9, 0, -.25); set('knL', 2.3); set('knR', 2.3); set('anL', -.4); set('anR', -.4); set('shL', -1.0 + s(t * 4) * .2, 0, .1); set('shR', -1.0, 0, -.1); set('elL', -.5); set('elR', -.5); tg.spine[0] = .5; break; }
    case 'shower': { set('shL', -.3, 0, 2.3 + s(t * 6) * .2); set('shR', -.3, 0, -2.3 + s(t * 6) * .2); set('elL', -1.8); set('elR', -1.8); tg.head[0] = -.3; break; }
    case 'drink': { set('shR', -.8 - (s(t * 1.5) > .6 ? .5 : 0), 0, -.25); set('elR', -1.9); break; }
    case 'swing': { hipsY = .5; const k = s(t * 2.4); rootRX = k * .5; set('thL', -1.4 + k * .3); set('thR', -1.4 + k * .3); set('knL', 1.3 - k * .5); set('knR', 1.3 - k * .5); set('shL', 0, 0, 2.9); set('shR', 0, 0, -2.9); set('elL', -.2); set('elR', -.2); break; }
    case 'jump': { const k = Math.abs(s(t * 5)); rootY = k * .4; set('shL', 0, 0, 1.6 + k); set('shR', 0, 0, -1.6 - k); set('knL', (1 - k) * .6); set('knR', (1 - k) * .6); mouth = .6; break; }
    case 'admire': { tg.head = [-.1, s(t * .5) * .3, 0]; set('shL', -.2, 0, .3); set('shR', -.2, 0, -.3); set('elL', -1.6); set('elR', -1.6); break; }
    case 'mirror': { talk = true; set('shR', -.6 + s(t * 2) * .3, 0, -.3); set('elR', -1.2); tg.head[1] = s(t) * .2; break; }
    case 'read_stand': { set('shL', -.7, 0, .25); set('shR', -.7, 0, -.25); set('elL', -1.4); set('elR', -1.4); tg.head[0] = .3; break; }
    case 'think': { set('shR', -.9, 0, -.2); set('elR', -2.3); tg.head[0] = -.15; break; }
    case 'hold_baby': { set('shL', -.9, 0, .1); set('shR', -.9, 0, -.1); set('elL', -1.3, -.6); set('elR', -1.3, .6); tg.head[0] = .3; break; }
    case 'pet': { hipsY = .5; set('thL', -1.6, 0, .2); set('thR', -1.6, 0, -.2); set('knL', 2.2); set('knR', 2.2); set('shR', -1.1 + s(t * 4) * .15, 0, -.1); set('elR', -.3); tg.spine[0] = .5; break; }
    case 'stargaze': { tg.head[0] = -.6; tg.spine[0] = -.1; set('shL', -1.2, 0, .1); set('shR', -1.2, 0, -.1); set('elL', -.8); set('elR', -.8); break; }
    case 'sneak': case 'idle': default: {
      const sw = s(t * .45); tg.spine[2] = sw * .02; tg.head = [s(t * .31) * .05, s(t * .23) * .18, 0];
      if (J.P.fem) { set('thL', 0, 0, .02 + sw * .02); set('thR', 0, 0, -.06 + sw * .02); set('knR', .12); hipsY -= .005; tg.spine[2] += .04; }
      if (opts.mood === 'sad') { tg.head[0] = .35; tg.spine[0] = .1; } if (opts.mood === 'angry') { set('shL', .05, 0, .3); set('shR', .05, 0, -.3); set('elL', -1.6); set('elR', -1.6); }
      if (opts.mood === 'happy' || opts.mood === 'playful') { tg.head[2] = s(t * 1.7) * .08; }
      if (opts.mood === 'flirty') { tg.head[2] = .15; set('shR', -.3, 0, -.4); set('elR', -2.3); }
      if (opts.mood === 'tense' || opts.mood === 'uncomfortable') { set('shL', -.3, 0, .2); set('shR', -.3, 0, -.2); set('elL', -1.9); set('elR', -1.9); }
      if (opts.mood === 'bored') { tg.head[0] = .2; tg.spine[0] = -.05; }
      break; }
  }
  // feet pitch for heels
  if (J.heel) { tg.anL[0] += J.anL.userData.pitch || 0; tg.anR[0] += J.anR.userData.pitch || 0; }
  // apply with smoothing
  const k = 1 - Math.exp(-dt * (opts.snap ? 100 : 11));
  for (const j in tg) { const o = J[j]; if (!o) continue; const v = tg[j]; o.rotation.x += (v[0] - o.rotation.x) * k; o.rotation.y += (v[1] - o.rotation.y) * k; o.rotation.z += (v[2] - o.rotation.z) * k; }
  const hy = hipsY + (anim === 'walk' || anim === 'idle' || anim === 'talk' ? J.heel * .95 : 0) + (['sit','eat','type','read_sit','game','piano','toilet','talk_sit','lie','sleep','bath','lift','swing'].includes(anim) ? 0 : J.heel * .95);
  J.hips.position.y += (hy - J.hips.position.y) * k; J.hips.position.z += (hipsZ - J.hips.position.z) * k;
  J.body.rotation.x += (rootRX - J.body.rotation.x) * k; J.body.position.y += (rootY - J.body.position.y) * k; J.body.rotation.y += (bodyRY - J.body.rotation.y) * k;
  // skirts when sitting: fold onto lap
  if (J.skirts.length) { const sitting = J.thL.rotation.x < -.9; for (const sk of J.skirts) { const tx = sitting ? -1.15 : 0, ts = sitting ? .55 : 1; sk.rotation.x += (tx - sk.rotation.x) * k; sk.scale.y += (ts - sk.scale.y) * k; sk.position.y += ((sitting ? .04 : 0) - sk.position.y) * k; sk.position.z += ((sitting ? .03 : 0) - sk.position.z) * k; } }
  // face: blink + mouth
  A.blink -= dt; const blinking = A.blink < .12 || anim === 'sleep';
  if (A.blink < 0) A.blink = 2.5 + Math.random() * 3.5;
  for (const e of J.eyes) e.scale.y = blinking ? .12 : 1;
  const mo = talk ? (s(t * 17) * s(t * 11) > 0 ? .55 : .1) : mouth;
  if (J.mouthOpen) J.mouthOpen.scale.y += ((mo ? 2.6 * mo + .1 : .1) - J.mouthOpen.scale.y) * k;
};
AV.setVisibleDetail = function (root, near) { const J = root.userData.J; if (J && J.face && J.face.visible !== near) J.face.visible = near; };

// ---------- DEFAULT / RANDOM LOOKS ----------
const SKINS = ['#fde3cf', '#f7d2b6', '#eebc96', '#dca478', '#c58a5c', '#a86e44', '#8a5434', '#6a3c24', '#4e2a1a', '#ffd7c4', '#e2b08c', '#3c2014'];
const HAIRCOLS = ['#120c08', '#2a1a10', '#4a2c18', '#6a4024', '#8a5a30', '#b07a40', '#d4a868', '#ecd49a', '#f4e8c8', '#e8e4e0', '#9a9a9e', '#a83020', '#d0602a', '#e890b0', '#b080e0', '#5a80e0', '#40b0a0', '#e83a5a', '#2a2a40', '#f0c0d0'];
const EYECOLS = ['#3a2412', '#5a3a1a', '#7a5a2a', '#3a6aa8', '#5a9ad0', '#4a8a5a', '#7a9a6a', '#8a8a92', '#a06a2a', '#6a3a8a'];
const LIPCOLS = ['#c05a5a', '#e0607a', '#b02a40', '#8a1a30', '#e8908a', '#d47a6a', '#a04a6a', '#6a1a3a', '#f0a0b0', '#c8706a', '#e04a3a', '#7a3a5a'];
const SHADOWCOLS = ['#c8a088', '#a87aa0', '#e8b0c8', '#7a90c8', '#d4a85a', '#6a8a6a', '#8a5a7a', '#3a3a4a', '#e8c8a0', '#c87a5a'];
const pick = a => a[Math.floor(Math.random() * a.length)];
AV.randomLook = function (g, age) {
  const fem = g === 'f';
  const hairStyles = HAIRSTYLES.filter(h => h[2] === 'u' || h[2] === g).map(h => h[0]);
  const hc = pick(HAIRCOLS.slice(0, age === 'elder' ? 12 : 12));
  return {
    gender: g, skin: pick(SKINS), eye: pick(EYECOLS), height: .95 + Math.random() * .1,
    hair: { style: age === 'elder' && Math.random() < .3 ? 'bob' : pick(hairStyles), c1: age === 'elder' ? pick(['#e8e4e0', '#9a9a9e', '#c8c8c8']) : hc, ombre: fem && Math.random() < .15, c2: pick(HAIRCOLS) },
    fat: 25 + Math.random() * 40, muscle: 15 + Math.random() * 35, bust: fem ? .8 + Math.random() * .5 : 1, hips: .9 + Math.random() * .25, waist: .9 + Math.random() * .2, shoulders: .95 + Math.random() * .1,
    lip: fem && Math.random() < .7 ? pick(LIPCOLS) : null, lipAmt: .7, lashes: fem ? .9 + Math.random() * .5 : .4,
    shadow: fem && Math.random() < .5 ? pick(SHADOWCOLS) : null, shadowAmt: .6, blush: fem ? '#f08a9a' : null, blushAmt: fem ? .4 + Math.random() * .4 : 0,
    freckles: Math.random() < .15, facial: !fem && age !== 'child' && age !== 'teen' ? pick(['none', 'none', 'stubble', 'beard', 'goatee', 'mustache']) : 'none',
    eyeSize: 1 + (Math.random() - .5) * .15, lips: 1 + (Math.random() - .5) * .3, nose: 1 + (Math.random() - .5) * .3,
  };
};
const ok = (id, g) => { const c = CLOTH_BY[id]; return c && (c.g === 'u' || c.g === g); };
const pickItem = (slot, g, cats) => { const opts = CLOTHES.filter(c => c.slot === slot && (c.g === 'u' || c.g === g) && !c.prem); return opts.length ? pick(opts).id : null; };
AV.randomOutfits = function (g, age) {
  const fem = g === 'f', col = () => pick(PALETTE);
  const it = (id, extra) => id ? Object.assign({ id, c1: CLOTH_BY[id].c1 || col(), c2: col(), pat: CLOTH_BY[id].pat || (Math.random() < .25 ? pick(['stripes', 'floral', 'polka', 'plaid', 'gingham', 'ditsy']) : 'solid') }, extra || {}) : null;
  const O = {};
  // everyday
  if (fem && Math.random() < .35) O.everyday = { full: it(pick(['sundress', 'wrap_dress', 'tea_dress', 'babydoll', 'shirt_dress', 'overalls', 'romper', 'sweater_dress'])), shoes: it(pick(['sneakers', 'flats', 'sandals', 'ankle_boots', 'chunky'])) };
  else O.everyday = { top: it(pickItem('top', g)), bottom: it(fem ? pick(['jeans_skinny', 'mom_jeans', 'flares', 'mini_skirt', 'aline', 'midi', 'leggings', 'shorts', 'pleated_mini', 'wide_leg']) : pick(['jeans', 'slacks', 'shorts', 'joggers'])), shoes: it(pick(fem ? ['sneakers', 'chunky', 'flats', 'ankle_boots', 'sandals', 'combat', 'loafers'] : ['sneakers', 'dress_shoes', 'combat', 'loafers'])) };
  if (O.everyday.top && O.everyday.top.id === 'shirtless') O.everyday.top = it('tee');
  if (fem && Math.random() < .5) O.everyday.ears = it(pick(['studs', 'hoops', 'drops']), { c1: '#d4af37' });
  if (fem && Math.random() < .3) O.everyday.neck = it(pick(['pendant', 'choker', 'chain']), { c1: '#d4af37' });
  if (Math.random() < .2) O.everyday.glasses = it(pick(['round_glasses', 'square_glasses', 'cat_eye'].filter(x => ok(x, g))), { c1: '#1a1a1a' });
  O.formal = fem ? { full: it(pick(['lbd', 'wrap_dress', 'slip_dress', 'pantsuit', 'bodycon'])), shoes: it(pick(['pumps', 'stilettos', 'strappy'])), ears: it('drops', { c1: '#d4af37' }) } : { full: it('suit', { c1: pick(['#1a2448', '#16161a', '#4a4a50']) }), shoes: it('dress_shoes', { c1: '#1a1a1a' }) };
  O.athletic = fem ? { top: it(pick(['sports_bra', 'crop_tank', 'tank'])), bottom: it(pick(['leggings', 'bike_shorts', 'joggers'])), shoes: it('sneakers') } : { top: it('tank'), bottom: it(pick(['shorts', 'joggers'])), shoes: it('sneakers') };
  O.sleep = fem ? { full: it(pick(['pj_set', 'nightie'])), shoes: { id: 'barefoot' } } : { top: it('pj_top'), bottom: it('pj_pants'), shoes: { id: 'barefoot' } };
  O.party = fem ? { full: it(pick(['bodycon', 'lbd', 'slip_dress', 'mini_skirt' === 0 ? '' : 'bodycon']), { pat: pick(['solid', 'sequin', 'satin', 'metallic']) }), shoes: it(pick(['stilettos', 'platform', 'strappy', 'knee_boots'])), ears: it('big_hoops', { c1: '#d4af37' }) } : { top: it('button'), bottom: it('slacks'), shoes: it('dress_shoes', { c1: '#1a1a1a' }) };
  O.swim = fem ? (Math.random() < .5 ? { full: it('swimsuit'), shoes: { id: 'barefoot' } } : { top: it('bikini_top'), bottom: it('bikini_bottom'), shoes: { id: 'barefoot' } }) : { top: { id: 'shirtless' }, bottom: it('trunks'), shoes: { id: 'barefoot' } };
  for (const k in O) for (const s in O[k]) if (!O[k][s]) delete O[k][s];
  return O;
};

// ---------- PETS ----------
AV.buildPet = function (pet) {
  const root = new THREE.Group(); const J = { root, pet: true };
  const dog = pet.kind === 'dog'; const sz = pet.size || (dog ? 1 : .7);
  const m1 = plainMat(pet.c1, .85), m2 = plainMat(pet.c2, .85), nose = plainMat('#1a1214', .3), eye = plainMat('#0a0a0a', .15);
  const body = grp(root, [0, .32 * sz, 0]); J.body = body;
  addMesh(body, sphereGeo(.14 * sz, 16, 12), m1, [0, 0, 0], [1, .95, 1.75]);
  addMesh(body, sphereGeo(.11 * sz, 12, 10), m2, [0, -.04 * sz, .03], [.95, .7, 1.5]);
  J.head = grp(body, [0, .12 * sz, .25 * sz]);
  addMesh(J.head, sphereGeo(.11 * sz, 16, 12), m1, null, [1, .95, 1]);
  addMesh(J.head, sphereGeo(.06 * sz, 12, 8), m2, [0, -.03 * sz, .08 * sz], dog ? [1, .8, 1.5] : [1.2, .8, .8]);
  addMesh(J.head, sphereGeo(.018 * sz, 8, 6), nose, [0, -.01 * sz, (dog ? .17 : .13) * sz]);
  for (const s of [1, -1]) {
    addMesh(J.head, sphereGeo(.016 * sz, 8, 6), eye, [s * .045 * sz, .025 * sz, .095 * sz]);
    if (dog && pet.ears !== 'up') addMesh(J.head, sphereGeo(.05 * sz, 10, 8), m2.color ? m1 : m1, [s * .09 * sz, -.01 * sz, -.01], [.4, 1.3, .8], [0, 0, s * .3]);
    else addMesh(J.head, new THREE.ConeGeometry(.04 * sz, .08 * sz, 8), m1, [s * .06 * sz, .1 * sz, -.01], null, [0, 0, -s * .25]);
  }
  J.legs = [];
  for (const [x, z] of [[.07, .14], [-.07, .14], [.07, -.14], [-.07, -.14]]) { const l = grp(body, [x * sz, -.05 * sz, z * sz]); addMesh(l, taperGeo(.035 * sz, .028 * sz, .22 * sz, 8), m1); addMesh(l, sphereGeo(.03 * sz, 8, 6), m2, [0, -.23 * sz, .01], [1, .6, 1.3]); J.legs.push(l); }
  J.tail = grp(body, [0, .05 * sz, -.23 * sz]); addMesh(J.tail, taperGeo(.025 * sz, .012 * sz, (dog ? .18 : .26) * sz, 8), m1, null, null, [-.6, 0, 0]);
  J.tail.rotation.x = Math.PI - .6;
  J.anim = { t: Math.random() * 5 }; J.sz = sz;
  root.userData.J = J; root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return root;
};
AV.animatePet = function (root, anim, dt) {
  const J = root.userData.J; J.anim.t += dt; const t = J.anim.t, s = Math.sin; const sz = J.sz;
  let by = .32 * sz, bx = 0;
  const walk = anim === 'walk' || anim === 'run';
  J.legs.forEach((l, i) => { l.rotation.x = walk ? s(t * (anim === 'run' ? 16 : 10) + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * .55 : 0; });
  J.tail.rotation.y = s(t * (anim === 'happy' || walk ? 14 : 3)) * (anim === 'happy' ? .7 : .3);
  if (anim === 'sleep' || anim === 'lie') { by = .14 * sz; J.legs.forEach(l => l.rotation.x = -1.5 + (l.position.z < 0 ? 3 : 0)); J.head.rotation.x = .4; }
  else if (anim === 'sit' || anim === 'eat') { bx = -.5; J.head.rotation.x = anim === 'eat' ? .8 + s(t * 8) * .1 : -.2; J.legs[2].rotation.x = J.legs[3].rotation.x = -1.2; by = .26 * sz; }
  else J.head.rotation.x = s(t * .7) * .1;
  if (anim === 'play') { by += Math.abs(s(t * 6)) * .12; J.head.rotation.y = s(t * 3) * .4; }
  J.body.position.y += (by - J.body.position.y) * .2; J.body.rotation.x += (bx - J.body.rotation.x) * .2;
};
// ---------- draw-call optimizer: merge sibling meshes that share a material ----------
function mergeByMaterial(group, keep) {
  const kids = group.children.filter(c => c.isMesh && !c.isSkinnedMesh && !(keep && keep(c)) && c.material && !c.material.vertexColors && c.geometry && c.geometry.attributes.position);
  const byMat = new Map(); for (const k of kids) { const a = byMat.get(k.material) || []; a.push(k); byMat.set(k.material, a); }
  for (const [mat, arr] of byMat) {
    if (arr.length < 2) continue;
    const geos = [];
    for (const m of arr) { m.updateMatrix(); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); const ng = new THREE.BufferGeometry(); ng.setAttribute('position', g.attributes.position); if (!g.attributes.normal) g.computeVertexNormals(); ng.setAttribute('normal', g.attributes.normal); ng.setAttribute('uv', g.attributes.uv || new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); ng.applyMatrix4(m.matrix); geos.push(ng); }
    let merged; try { merged = THREE.BufferGeometryUtils.mergeGeometries(geos); } catch (e) { merged = null; }
    if (!merged) continue;
    const mm = new THREE.Mesh(merged, mat); mm.castShadow = arr.some(m => m.castShadow); mm.receiveShadow = arr.some(m => m.receiveShadow); mm.userData.merged = 1;
    for (const m of arr) group.remove(m); group.add(mm);
  }
  for (const c of group.children) if (!c.isMesh && c.children && c.children.length) mergeByMaterial(c, keep);
}
AV.optimize = function (root) {
  const J = root.userData.J; if (!J) return;
  const keep = new Set([J.mouthOpen, J.footL, J.footR, J.hairMesh, ...(J.skirts || [])].filter(Boolean));
  mergeByMaterial(J.body, m => keep.has(m));
  root.traverse(o => { if (o.isMesh && o.geometry && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); });
};
