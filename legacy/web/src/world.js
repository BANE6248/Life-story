// ===================== WORLD: three.js scene & rendering =====================
'use strict';
const W3 = { objMeshes: new Map(), simMeshes: new Map(), petMeshes: new Map(), wallMeshes: [], models: {}, texCache: {}, wallMode: 'cut', quality: 1 };
W3.init = function (canvas) {
  const R = W3.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  W3.dpr = Math.min(window.devicePixelRatio || 1, 1.75); R.setPixelRatio(W3.dpr);
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = W3.scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(R); W3.env = pm.fromScene(new THREE.RoomEnvironment(), .04).texture; S.environment = W3.env; S.environmentIntensity = .55;
  W3.camera = new THREE.PerspectiveCamera(38, 1, .1, 400);
  W3.cam = { tx: 10, tz: 8, yaw: -Math.PI / 4 * 0 + .6, pitch: .78, dist: 22 };
  // sky
  const sky = W3.sky = new THREE.Sky(); sky.scale.setScalar(4000); S.add(sky);
  const su = sky.material.uniforms; su.turbidity.value = 4; su.rayleigh.value = 1.4; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .8;
  W3.fog = S.fog = new THREE.Fog('#c8d8e8', 60, 180);
  W3.hemi = new THREE.HemisphereLight('#dfeeff', '#6a5a40', .7); S.add(W3.hemi);
  const sun = W3.sun = new THREE.DirectionalLight('#fff2dc', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 120; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  S.add(sun); S.add(sun.target);
  W3.lights = []; for (let i = 0; i < 6; i++) { const l = new THREE.PointLight('#ffd9a0', 0, 7, 1.6); S.add(l); W3.lights.push(l); }
  // ground
  const gt = W3.tex('leafy_grass'); const g2 = gt.clone(); g2.needsUpdate = true; g2.repeat.set(160, 160);
  const ground = W3.ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ map: g2, color: '#b8d0a0', roughness: .95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; ground.receiveShadow = true; S.add(ground);
  W3.lotGroup = new THREE.Group(); S.add(W3.lotGroup);
  W3.fxGroup = new THREE.Group(); S.add(W3.fxGroup);
  W3.ray = new THREE.Raycaster();
  // plumbob
  const pb = W3.plumbob = new THREE.Mesh(new THREE.OctahedronGeometry(.11, 0), new THREE.MeshStandardMaterial({ color: '#40e060', emissive: '#20a030', emissiveIntensity: .6, roughness: .2, metalness: .1, transparent: true, opacity: .92 }));
  pb.scale.set(.8, 1.6, .8); S.add(pb);
  W3.resize();
};
W3.resize = function () { const c = W3.renderer.domElement; const w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; W3.renderer.setSize(w, h, false); W3.camera.aspect = w / h; W3.camera.updateProjectionMatrix(); if (W3.composer) { W3.composer.setPixelRatio(W3.renderer.getPixelRatio()); W3.composer.setSize(w, h); } };
W3.makeComposer = function () { const R = W3.renderer; const c = new THREE.EffectComposer(R); c.addPass(new THREE.RenderPass(W3.scene, W3.camera)); const sz = R.getSize(new THREE.Vector2()); W3.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), .32, .5, .82); c.addPass(W3.bloom); c.addPass(new THREE.OutputPass()); W3.composer = c; W3.resize(); };
W3.setQuality = function (q) { W3.quality = q; if (q >= 2 && !W3.composer) W3.makeComposer(); W3.renderer.setPixelRatio(q >= 2 ? Math.min(devicePixelRatio, 2) : q === 1 ? Math.min(devicePixelRatio, 1.5) : 1); W3.renderer.shadowMap.enabled = q > 0; W3.sun.shadow.mapSize.set(q >= 2 ? 2048 : 1024, q >= 2 ? 2048 : 1024); if (W3.sun.shadow.map) { W3.sun.shadow.map.dispose(); W3.sun.shadow.map = null; } W3.resize(); };
W3.tex = function (name, color) {
  const key = name + (color || '');
  if (W3.texCache[key]) return W3.texCache[key];
  const t = color ? photoGrayTex(name) : new THREE.TextureLoader().load('tex/' + name + '_diff.jpg');
  if (!color) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  W3.texCache[key] = t; return t;
};
W3.norm = function (name) { const k = 'n_' + name; if (W3.texCache[k] !== undefined) return W3.texCache[k]; const t = new THREE.TextureLoader().load('tex/' + name + '_nor.jpg', undefined, undefined, () => { W3.texCache[k] = null; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; W3.texCache[k] = t; return t; };
W3.floorMat = function (id) {
  return gcache('floormat' + id, () => {
    const ft = FLOOR_TEX[id]; const f = FLOORS[id] || FLOORS[1];
    if (!ft) return new THREE.MeshStandardMaterial({ color: f.c, roughness: .8 });
    const m = new THREE.MeshStandardMaterial({ map: W3.tex(ft[0], ft[1]), color: ft[1] || '#ffffff', roughness: id === 7 || id === 21 || id === 16 ? .25 : .75, normalMap: W3.norm(ft[0]), normalScale: new THREE.Vector2(.6, .6) });
    return m;
  });
};
W3.wallMat = function (style) {
  return gcache('wallmat' + style, () => {
    const wt = WALL_TEX[style]; const wd = WALLS[style] || WALLS[1];
    if (!wt) return new THREE.MeshStandardMaterial({ color: wd.c, roughness: .85 });
    const t = W3.tex(wt[0], wt[1]);
    return new THREE.MeshStandardMaterial({ map: t, color: wt[1] || '#ffffff', roughness: .85, normalMap: W3.norm(wt[0]), normalScale: new THREE.Vector2(.5, .5) });
  });
};
// ---------- models ----------
W3.loader = null;
W3.model = function (name) {
  if (!W3.models[name]) {
    W3.loader = W3.loader || new THREE.GLTFLoader();
    W3.models[name] = W3.loader.loadAsync('models/' + name + '.glb').then(g => { const s = g.scene; s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.envMapIntensity = .8; } } }); const box = new THREE.Box3().setFromObject(s); s.userData.box = box; return s; }).catch(e => { console.warn('model fail', name, e); return null; });
  }
  return W3.models[name];
};
function fitModel(src, def, name) {
  const o = src.clone(true); const opt = MODEL_OPTS[name] || {}; const box = src.userData.box; const size = box.getSize(new THREE.Vector3());
  const rq = opt.r || 0; let sx = size.x, sz = size.z; if (rq % 2) [sx, sz] = [sz, sx];
  let k;
  if (def.wall) k = (opt.s || 1);
  else if (def.onSurface) k = def.ms || 1;
  else { const fw = def.w * .96, fd = def.d * .96; k = Math.min(fw / sx, fd / sz); if (!opt.up) k = Math.min(k, 1.25); if (opt.s) k *= opt.s; if (opt.up && opt.s) k = opt.s; if (k * sx > def.w * 1.05 || k * sz > def.d * 1.05) k = Math.min(def.w * 1.02 / sx, def.d * 1.02 / sz); }
  const piv = new THREE.Group(); o.scale.setScalar(k);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  o.position.set(-cx * k, -box.min.y * k, -cz * k); const inner = new THREE.Group(); inner.add(o); inner.rotation.y = rq * Math.PI / 2; piv.add(inner);
  if (def.wall) { piv.position.y = (opt.wallZ || 1.4) - size.y * k / 2; piv.position.z = -.5 + size.z * k / 2 + .02; }
  return piv;
}
// ---------- procedural parts ----------
const PART_MAT = {};
function partMat(color, def, o) {
  if (color === 'SCREEN') { const on = o && o.state && o.state.on; return gcache('screen' + (on ? 1 : 0), () => new THREE.MeshStandardMaterial({ color: on ? '#a8d8ff' : '#0a0c10', emissive: on ? '#5a9ad8' : '#000', emissiveIntensity: on ? 1.3 : 0, roughness: .15, metalness: .3 })); }
  if (color === 'ART') { const seed = (o && o.state && o.state.art) || ((o && o.id) || 1); return gcache('art' + seed, () => new THREE.MeshStandardMaterial({ map: artTexture(seed), roughness: .6 })); }
  if (color === GLASS || color === '#9fd3ef' || color === '#cfe8f5' || color === '#a8c8d8') return gcache('glass' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: .05, metalness: 0, transparent: true, opacity: .35, transmission: 0 }));
  const metal = color === STEEL || color === '#c0c0c8' || color === '#888' || color === '#bfc5cc';
  const woodish = [WOOD, DWOOD, LWOOD, '#9a6a3c', '#b08a50', '#a06040', '#c8a878'].includes(color);
  return gcache('pm' + color + (metal ? 'm' : '') + (woodish ? 'w' : '') + (def && def.fabric ? 'f' : ''), () => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: metal ? .25 : .62, metalness: metal ? .85 : 0 });
    if (woodish) { m.map = W3.tex('wood_floor', true); m.roughness = .55; }
    return m;
  });
}
function artTexture(seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d');
  let s = (typeof seed === 'number' ? seed : String(seed).split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)) >>> 0; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pal = [`hsl(${R() * 360},60%,${40 + R() * 30}%)`, `hsl(${R() * 360},70%,${45 + R() * 30}%)`, `hsl(${R() * 360},50%,${30 + R() * 40}%)`, `hsl(${R() * 360},80%,60%)`];
  const style = Math.floor(R() * 4);
  x.fillStyle = pal[0]; x.fillRect(0, 0, 256, 192);
  if (style === 0) { for (let i = 0; i < 9; i++) { x.fillStyle = pal[i % 4]; x.globalAlpha = .75; x.fillRect(R() * 220, R() * 160, 20 + R() * 120, 20 + R() * 90); } }
  if (style === 1) { const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, pal[1]); g.addColorStop(.6, pal[3]); g.addColorStop(1, pal[2]); x.fillStyle = g; x.fillRect(0, 0, 256, 192); x.fillStyle = '#1a2a1a'; x.beginPath(); x.moveTo(0, 192); for (let i = 0; i <= 8; i++) x.lineTo(i * 32, 120 + R() * 50); x.lineTo(256, 192); x.fill(); x.fillStyle = '#fff6c0'; x.beginPath(); x.arc(60 + R() * 140, 50, 16, 0, 7); x.fill(); }
  if (style === 2) { for (let i = 0; i < 40; i++) { x.strokeStyle = pal[i % 4]; x.lineWidth = 2 + R() * 10; x.globalAlpha = .7; x.beginPath(); x.moveTo(R() * 256, R() * 192); x.bezierCurveTo(R() * 256, R() * 192, R() * 256, R() * 192, R() * 256, R() * 192); x.stroke(); } }
  if (style === 3) { for (let i = 0; i < 6; i++) { x.fillStyle = pal[(i + 1) % 4]; x.globalAlpha = .8; x.beginPath(); x.arc(R() * 256, R() * 192, 15 + R() * 60, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const _emojiTex = {};
function emojiTex(ch, size = 128) { const k = ch + size; if (_emojiTex[k]) return _emojiTex[k]; const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.font = `${size * .8}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, size / 2, size * .55); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _emojiTex[k] = t; return t; }
function buildParts(def, o, colors) {
  const g = new THREE.Group(); const cc = colors || (def.colors && def.colors[(o && o.v) || 0]) || def.colors[0] || ['#ccc'];
  for (const p of def.parts) {
    const type = p[0]; let col = p[p.length - 1];
    if (type === 'b') { col = p[7]; }
    const resolve = c => c === 'C' ? cc[0] : c === 'C2' ? (cc[1] || cc[0]) : c;
    let mesh;
    if (type === 'b') {
      const [, x, y, z, sx, sy, sz] = p; const c = resolve(p[7]);
      const mn = Math.min(sx, sy, sz); const geo = mn > .06 ? gcache(`rb${sx.toFixed(3)}_${sz.toFixed(3)}_${sy.toFixed(3)}`, () => new THREE.RoundedBoxGeometry(sx, sz, sy, 2, Math.min(.025, mn * .25))) : gcache(`bx${sx}_${sz}_${sy}`, () => new THREE.BoxGeometry(sx, sz, sy));
      mesh = new THREE.Mesh(geo, partMat(c, def, o)); mesh.position.set(x + sx / 2 - def.w / 2, z + sz / 2, y + sy / 2 - def.d / 2);
    } else if (type === 'c') {
      const [, x, y, z, r, h, c0] = p; mesh = new THREE.Mesh(gcache(`cy${r}_${h}`, () => new THREE.CylinderGeometry(r, r, Math.max(.005, h), 20)), partMat(resolve(c0), def, o)); mesh.position.set(x - def.w / 2, z + h / 2, y - def.d / 2);
    } else if (type === 's') {
      const [, x, y, z, r, c0] = p; mesh = new THREE.Mesh(gcache(`sp${r}`, () => new THREE.SphereGeometry(r, 18, 14)), partMat(resolve(c0), def, o)); mesh.position.set(x - def.w / 2, z, y - def.d / 2);
    } else if (type === 'd') {
      const [, x, y, z, r, c0] = p; mesh = new THREE.Mesh(gcache(`di${r}`, () => new THREE.CylinderGeometry(r, r * .85, .02, 20)), partMat(resolve(c0), def, o)); mesh.position.set(x - def.w / 2, z + .01, y - def.d / 2);
    } else if (type === 'e') {
      const [, x, y, z, s, ch] = p; mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(ch), transparent: true, depthWrite: false })); mesh.scale.set(s, s, s); mesh.position.set(x - def.w / 2, z + s / 2, y - def.d / 2);
    }
    if (mesh) { mesh.castShadow = type !== 'e'; mesh.receiveShadow = true; g.add(mesh); }
  }
  mergeByMaterial(g);
  return g;
}
// ---------- object mesh ----------
W3.objMesh = function (o, lot, colors) {
  const def = OBJ[o.type]; const root = new THREE.Group(); root.userData.obj = o;
  const variants = def.variants; let vname = variants ? variants[(o.v || 0) % variants.length] : null;
  if (!variants || vname === 'proc' || (def.parts && def.parts.length && def.model)) { if (def.parts && def.parts.length) root.add(buildParts(def, o, colors)); }
  if (variants && vname !== 'proc') {
    const holder = new THREE.Group(); root.add(holder);
    Promise.resolve(W3.model(vname)).then(src => { if (!src) { if (!def.parts || !def.parts.length) return; holder.add(buildParts(def, o)); return; } const m = fitModel(src, def, vname); if (def.modelZ) m.position.y += def.modelZ; holder.add(m); if (def.art && o.state && o.state.art) { } });
  }
  if (o.food || def.food) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex((o.state && o.state.icon) || '🍽️'), depthWrite: false })); sp.scale.setScalar(.2); sp.position.y = .1; root.add(sp); }
  W3.placeObj(root, o, lot);
  root.traverse(m => { m.userData.pickObj = o; });
  return root;
};
W3.placeObj = function (root, o, lot) {
  const def = OBJ[o.type]; const [cx, cz] = objCenter(o);
  let y = 0; if (lot && (def.onSurface || def.food || o.type === 'dirty')) y = surfaceHeightAt(lot, o.x, o.y);
  if (o.z !== undefined) y = o.z;
  root.position.set(cx, y, cz); root.rotation.y = o.rot * Math.PI / 2;
};
// ---------- lot build ----------
W3.clearLot = function () {
  for (const m of [...W3.lotGroup.children]) W3.lotGroup.remove(m);
  W3.objMeshes.clear(); W3.wallEdges = []; W3.wallGroup = null; W3.floorGroup = null;
};
W3.buildLot = function (lot) {
  W3.clearLot(); W3.lot = lot;
  W3.buildFloors(lot); W3.buildWalls(lot);
  for (const o of lot.objects) W3.addObj(o);
  // street + sidewalk
  const road = new THREE.Mesh(new THREE.PlaneGeometry(lot.w + 80, 6), new THREE.MeshStandardMaterial({ map: (() => { const t = W3.tex('asphalt_02').clone(); t.needsUpdate = true; t.repeat.set((lot.w + 80) / 3, 2); return t; })(), roughness: .9 }));
  road.rotation.x = -Math.PI / 2; road.position.set(lot.w / 2, -.005, lot.h + 1.6 + 3); road.receiveShadow = true; W3.lotGroup.add(road);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(lot.w + 80, .06, 1.5), new THREE.MeshStandardMaterial({ map: (() => { const t = W3.tex('concrete_pavement').clone(); t.needsUpdate = true; t.repeat.set((lot.w + 80) / 1.5, 1); return t; })(), roughness: .9 }));
  walk.position.set(lot.w / 2, .0, lot.h + .8); walk.receiveShadow = true; W3.lotGroup.add(walk);
  // lane stripes
  for (let x = -40; x < lot.w + 40; x += 3) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .12), plainMat('#f0e8c0', .6)); s.rotation.x = -Math.PI / 2; s.position.set(x, .0, lot.h + 4.6); W3.lotGroup.add(s); }
  // lot border
  const bpts = [new THREE.Vector3(0, .02, 0), new THREE.Vector3(lot.w, .02, 0), new THREE.Vector3(lot.w, .02, lot.h), new THREE.Vector3(0, .02, lot.h), new THREE.Vector3(0, .02, 0)];
  const bl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(bpts), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .35 })); W3.lotGroup.add(bl);
  // scenery trees around lot
  const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(lot.id * 97 + 11);
  for (let i = 0; i < 26; i++) {
    let x = rng() * (lot.w + 40) - 20, z = rng() * (lot.h + 30) - 22; if (x > -2 && x < lot.w + 2 && z > -2 && z < lot.h + 8) continue;
    const t = buildParts(OBJ[rng() < .5 ? 'tree' : 'pine'], { v: Math.floor(rng() * 2) }); const s = .9 + rng() * 1.2; t.scale.setScalar(s); t.position.set(x, 0, z); W3.lotGroup.add(t);
  }
  // neighbor houses (facades) for atmosphere
  for (const dx of [-24, lot.w + 4]) { const hs = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(12, 4.4, 8), W3.wallMat(rint(1, 3) === 3 ? 3 : 17)); body.position.y = 2.2; body.castShadow = true; hs.add(body); const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 2.6, 4), plainMat('#6a3a2a', .8)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .7); roof.position.y = 5.7; roof.castShadow = true; hs.add(roof); hs.position.set(dx + 6, 0, lot.h / 2 - 2); W3.lotGroup.add(hs); }
  W3.cam.tx = lot.w / 2; W3.cam.tz = lot.h / 2;
  W3.updateCutaway(true);
};
W3.buildFloors = function (lot) {
  if (W3.floorGroup) W3.lotGroup.remove(W3.floorGroup);
  const fg = W3.floorGroup = new THREE.Group(); W3.lotGroup.add(fg);
  const byMat = {};
  for (let y = 0; y < lot.h; y++) for (let x = 0; x < lot.w; x++) { const f = lot.floors[y * lot.w + x]; if (f === NONE) continue; (byMat[f] = byMat[f] || []).push([x, y]); }
  // lot grass (slightly greener)
  const lotGrass = new THREE.Mesh(new THREE.PlaneGeometry(lot.w, lot.h), new THREE.MeshStandardMaterial({ map: (() => { const t = W3.tex('leafy_grass').clone(); t.needsUpdate = true; t.repeat.set(lot.w / 2, lot.h / 2); return t; })(), color: '#d0e8b8', roughness: .95 }));
  lotGrass.rotation.x = -Math.PI / 2; lotGrass.position.set(lot.w / 2, -.01, lot.h / 2); lotGrass.receiveShadow = true; fg.add(lotGrass);
  for (const f in byMat) {
    const pos = [], uv = [], idx = []; let n = 0;
    for (const [x, y] of byMat[f]) { pos.push(x, .012, y, x + 1, .012, y, x + 1, .012, y + 1, x, .012, y + 1); uv.push(x / 2, -y / 2, (x + 1) / 2, -y / 2, (x + 1) / 2, -(y + 1) / 2, x / 2, -(y + 1) / 2); idx.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, W3.floorMat(+f)); m.receiveShadow = true; fg.add(m);
  }
};
const WALL_T = .12;
W3.buildWalls = function (lot) {
  W3.wallEdges = [];
  for (let y = 0; y <= lot.h; y++) for (let x = 0; x < lot.w; x++) { const v = lot.hW[y * lot.w + x]; if (wStyle(v)) W3.wallEdges.push({ cx: x + .5, cz: y, horiz: true, v, e: { h: 1, x, y, a: [x, y - 1], b: [x, y] } }); }
  for (let y = 0; y < lot.h; y++) for (let x = 0; x <= lot.w; x++) { const v = lot.vW[y * (lot.w + 1) + x]; if (wStyle(v)) W3.wallEdges.push({ cx: x, cz: y + .5, horiz: false, v, e: { h: 0, x, y, a: [x - 1, y], b: [x, y] } }); }
  W3._cutKey = null; W3.updateCutaway(true);
};
W3.rebuildWallMesh = function () {
  if (W3.wallGroup) { W3.lotGroup.remove(W3.wallGroup); W3.wallGroup.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); }
  const wg = W3.wallGroup = new THREE.Group(); W3.lotGroup.add(wg); W3.doorLeaves = [];
  const H = WALL_H + .4; const buckets = new Map(); const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const frameM = plainMat('#f4f0e8', .5), glassM = gcache('winglass', () => new THREE.MeshPhysicalMaterial({ color: '#cfe8f5', roughness: .05, transparent: true, opacity: .28 }));
  const put = (mat, geo, ed, lx, ly, lz, sx = 1, sy = 1, sz = 1) => { // local coords along the wall: x along, y up, z across
    Q.setFromAxisAngle(UP, ed.horiz ? 0 : Math.PI / 2); const off = new THREE.Vector3(lx, 0, lz).applyQuaternion(Q);
    P.set(ed.cx + off.x, ly, ed.cz + off.z); S.set(sx, sy, sz); M4.compose(P, Q, S);
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(M4); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    // world-space UVs for walls so textures line up
    if (mat.userData.wall) { const pa = g.attributes.position, na = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < pa.count; i++) { const nx = Math.abs(na.getX(i)), nz = Math.abs(na.getZ(i)); const u = nx > nz ? pa.getZ(i) : pa.getX(i); uv.setXY(i, u / 2, pa.getY(i) / 2); } }
    let arr = buckets.get(mat); if (!arr) buckets.set(mat, arr = []); arr.push(g);
  };
  const box = gcache('wbox', () => new THREE.BoxGeometry(1, 1, 1));
  for (const ed of W3.wallEdges) {
    const style = wStyle(ed.v), open = wOpen(ed.v); const mat = W3.wallMat(style); mat.userData.wall = 1;
    const sy = ed.full ? 1 : .16; const hh = H * sy;
    const piece = (y0, y1) => { if (y1 <= y0) return; put(mat, box, ed, 0, (y0 + y1) / 2, 0, 1 + WALL_T, y1 - y0, WALL_T); };
    if (open === 0 || !ed.full) { piece(0, Math.min(hh, open === 0 ? hh : open === 1 ? hh : hh)); if (!ed.full && open === 1) { } }
    if (ed.full && open === 1) {
      piece(2.15, H); for (const sx of [-.46, .46]) put(frameM, box, ed, sx, 1.075, 0, .08, 2.15, WALL_T + .04);
      const leaf = new THREE.Group(); const lm = new THREE.Mesh(gcache('leafgeo', () => new THREE.BoxGeometry(.84, 2.08, .05)), plainMat('#8a5a3a', .5)); lm.position.set(.42, 1.04, 0); lm.castShadow = true; leaf.add(lm); const knob = new THREE.Mesh(gcache('knob', () => new THREE.SphereGeometry(.03)), plainMat('#d4af37', .2, .9)); knob.position.set(.75, 1.0, .05); leaf.add(knob);
      const lg = new THREE.Group(); lg.position.set(ed.cx, 0, ed.cz); lg.rotation.y = ed.horiz ? 0 : Math.PI / 2; leaf.position.set(-.42, 0, 0); lg.add(leaf); wg.add(lg); W3.doorLeaves.push({ leaf, e: ed.e });
    } else if (ed.full && open === 2) {
      piece(0, .85); piece(2.05, H); put(glassM, box, ed, 0, 1.45, 0, .9, 1.2, .02);
      for (const yy of [.85, 2.05]) put(frameM, box, ed, 0, yy, 0, 1.02, .06, WALL_T + .06); for (const sx of [-.48, .48]) put(frameM, box, ed, sx, 1.45, 0, .06, 1.2, WALL_T + .04); put(frameM, box, ed, 0, 1.45, 0, .04, 1.2, .05);
    } else if (!ed.full && open) { /* opening shown as low stub */ }
  }
  for (const [mat, geos] of buckets) { const g = THREE.BufferGeometryUtils.mergeGeometries(geos); if (!g) continue; g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.userData.own = 1; m.castShadow = mat !== glassM; m.receiveShadow = true; wg.add(m); }
};
W3.updateCutaway = function (force) {
  const lot = W3.lot; if (!lot || !W3.wallEdges) return;
  const yaw = W3.cam.yaw; const key = W3.wallMode + Math.round(yaw * 8);
  if (!force && key === W3._cutKey) return; W3._cutKey = key;
  const cx = Math.sin(yaw), cz = Math.cos(yaw);
  for (const ed of W3.wallEdges) {
    const e = ed.e; let full = true;
    if (W3.wallMode === 'down') full = false;
    else if (W3.wallMode === 'cut') { const nx = e.h ? 0 : 1, nz = e.h ? 1 : 0; const d = nx * cx + nz * cz; const far = d > 0 ? e.a : e.b; if (Math.abs(d) > .15 && isIndoor(lot, far[0], far[1])) full = false; }
    ed.full = full;
  }
  W3.rebuildWallMesh();
};
W3.addObj = function (o) {
  const lot = W3.lot; const m = W3.objMesh(o, lot); W3.lotGroup.add(m); W3.objMeshes.set(o.id, m); return m;
};
W3.removeObj = function (o) { const m = W3.objMeshes.get(o.id); if (m) { W3.lotGroup.remove(m); W3.objMeshes.delete(o.id); } };
W3.refreshObj = function (o) { W3.removeObj(o); if (W3.lot && W3.lot.objects.includes(o)) W3.addObj(o); };
// ---------- sims ----------
function outfitFor(s) { const cat = s.outfitCat || 'everyday'; return (s.outfits && (s.outfits[cat] || s.outfits.everyday)) || {}; }
W3.simKey = function (s) { const look = Object.assign({}, s.look, { fat: Math.round(s.fat / 4) * 4, muscle: Math.round(s.muscle / 4) * 4, preg: s.pregnant ? Math.min(1, (G.t - s.pregnant.t0) / (3 * DAY)) * 1 : 0 }); look.preg = Math.round(look.preg * 4) / 4; return JSON.stringify([look, s.age, outfitFor(s)]); };
W3.syncSims = function (dt) {
  const lot = W3.lot; if (!lot) return;
  const present = new Set();
  for (const s of G.sims) {
    if (s.lotId !== lot.id || s.offlot || s.atWork || s.dead) continue; present.add(s.id);
    let e = W3.simMeshes.get(s.id); const key = W3.simKey(s);
    if (!e || e.key !== key) {
      if (e) W3.scene.remove(e.root);
      const look = Object.assign({}, s.look, { fat: s.fat, muscle: s.muscle, preg: s.pregnant ? Math.min(1, (G.t - s.pregnant.t0) / (3 * DAY)) : 0 });
      const root = AV.build(look, s.age, s.age === 'baby' ? { full: { id: 'romper', c1: s.gender === 'f' ? '#f4c0cc' : '#a8d0f0', c2: '#fff', pat: 'solid' }, shoes: { id: 'barefoot' } } : outfitFor(s));
      if (e) { root.position.copy(e.root.position); root.rotation.y = e.root.rotation.y; }
      const hit = new THREE.Mesh(gcache('hitcap', () => new THREE.CylinderGeometry(.32, .32, 1.8, 8)), gcache('hitmat', () => new THREE.MeshBasicMaterial({ visible: false })));
      hit.position.y = .9; hit.userData.pickSim = s; root.add(hit);
      root.traverse(m => m.userData.pickSim = s);
      W3.scene.add(root); e = { root, key, s }; W3.simMeshes.set(s.id, e);
    }
    const r = e.root;
    const pos = simWorldPos(s);
    r.position.x += (pos[0] - r.position.x) * Math.min(1, dt * 14); r.position.z += (pos[1] - r.position.z) * Math.min(1, dt * 14); r.position.y = pos[2];
    let ang = s.face || 0; let d = ang - r.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; r.rotation.y += d * Math.min(1, dt * 9);
    const anim = s.anim || 'idle';
    AV.animate(r, anim, dt, { seatH: s.seatH, mood: s.emotion, speed: G.speedMult > 2 ? 1.4 : 1 });
    const near = W3.camera.position.distanceTo(r.position) < 16; AV.setVisibleDetail(r, near);
    // bubble
    W3.updateBubble(e, s);
  }
  for (const [id, e] of W3.simMeshes) if (!present.has(id)) { W3.scene.remove(e.root); if (e.bubble) W3.fxGroup.remove(e.bubble); W3.simMeshes.delete(id); }
  // pets
  const pp = new Set();
  for (const p of G.pets) {
    if (p.lotId !== lot.id || p.offlot) continue; pp.add(p.id);
    let e = W3.petMeshes.get(p.id);
    if (!e) { const root = AV.buildPet(p); root.traverse(m => m.userData.pickPet = p); const hit = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .8), gcache('hitmat', () => new THREE.MeshBasicMaterial({ visible: false }))); hit.position.y = .3; hit.userData.pickPet = p; root.add(hit); W3.scene.add(root); e = { root }; W3.petMeshes.set(p.id, e); }
    e.root.position.x += (p.x - e.root.position.x) * Math.min(1, dt * 12); e.root.position.z += (p.y - e.root.position.z) * Math.min(1, dt * 12);
    let d = (p.face || 0) - e.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; e.root.rotation.y += d * Math.min(1, dt * 8);
    AV.animatePet(e.root, p.anim || 'idle', dt);
  }
  for (const [id, e] of W3.petMeshes) if (!pp.has(id)) { W3.scene.remove(e.root); W3.petMeshes.delete(id); }
  // plumbob
  const sel = simById(G.selId); const se = sel && W3.simMeshes.get(sel.id);
  if (se && se.root.visible) { W3.plumbob.visible = true; const p = se.root.position; const hgt = (sel.age === 'child' ? 1.3 : sel.age === 'teen' ? 1.85 : 2.05) * (sel.look.height || 1); W3.plumbob.position.set(p.x, p.y + hgt + Math.sin(performance.now() / 400) * .04 + (sel.anim === 'lie' || sel.anim === 'sleep' ? -1.2 : 0), p.z); W3.plumbob.rotation.y += dt * 1.6; const em = EMO[sel.emotion] || EMO.fine; const c = sel.moodVal > 2 ? '#30e050' : sel.moodVal < -1 ? '#e04030' : '#b8e040'; W3.plumbob.material.color.set(c); W3.plumbob.material.emissive.set(c).multiplyScalar(.5); }
  else W3.plumbob.visible = false;
  // doors swing open near sims
  for (const dl of (W3.doorLeaves || [])) { const e = dl.e; let open = false; for (const s of G.sims) if (s.lotId === lot.id && !s.offlot && !s.atWork && Math.abs(s.x - (e.h ? e.x + .5 : e.x)) < 1 && Math.abs(s.y - (e.h ? e.y : e.y + .5)) < 1) open = true; const t = open ? -1.5 : 0; dl.leaf.rotation.y += (t - dl.leaf.rotation.y) * Math.min(1, dt * 6); }
};
function simWorldPos(s) { let y = 0; if (s.lift) y = s.lift; return [s.x, s.y, y]; }
W3.updateBubble = function (e, s) {
  const icon = s.bubble && s.bubbleUntil > G.t ? s.bubble : null;
  if (!icon) { if (e.bubble) { W3.fxGroup.remove(e.bubble); e.bubble = null; } return; }
  if (!e.bubble || e.bubbleIcon !== icon) {
    if (e.bubble) W3.fxGroup.remove(e.bubble);
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(64, 56, 54, 46, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(50, 96); x.lineTo(40, 124); x.lineTo(70, 98); x.fill();
    x.font = '56px "Noto Color Emoji","Apple Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, 64, 60);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    e.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); e.bubble.scale.set(.5, .5, .5); e.bubble.renderOrder = 10; W3.fxGroup.add(e.bubble); e.bubbleIcon = icon;
  }
  const p = e.root.position; e.bubble.position.set(p.x + .25, p.y + (s.anim === 'lie' || s.anim === 'sleep' ? 1.0 : (s.age === 'child' ? 1.5 : 2.15)), p.z);
};
// ---------- time of day ----------
W3.setTime = function (t) {
  const h = hourOf(t); // 0..24
  const sunAng = (h - 6) / 12 * Math.PI; // 0 at 6am, PI at 6pm
  const elev = Math.sin(sunAng); const day = clamp(elev * 2.2 + .1, 0, 1);
  const az = sunAng; const dist = 50;
  const cx = W3.cam.tx, cz = W3.cam.tz;
  const sx = Math.cos(az) * dist, sy = Math.max(.08, elev) * dist + 6, sz = -18 + Math.sin(az) * 10;
  W3.sun.position.set(cx + sx, sy, cz + sz); W3.sun.target.position.set(cx, 0, cz);
  const warm = clamp(1 - elev * 2.5, 0, 1);
  W3.sun.color.setRGB(1, 1 - warm * .25, 1 - warm * .5);
  W3.sun.intensity = day * 2.6 + .05;
  W3.hemi.intensity = .18 + day * .6; W3.hemi.color.setHSL(.58, .5, .55 + day * .3);
  W3.scene.environmentIntensity = .12 + day * .45;
  const su = W3.sky.material.uniforms; const sunDir = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - Math.max(-.2, elev) * 1.2, az + Math.PI / 2); su.sunPosition.value.copy(sunDir); su.rayleigh.value = .6 + day * 1.4;
  W3.renderer.toneMappingExposure = .55 + day * .5;
  const fogc = new THREE.Color().setHSL(.6, .35, .1 + day * .7); W3.fog.color.copy(fogc);
  W3.night = 1 - day;
};
W3.updateLights = function () {
  const lot = W3.lot; if (!lot) return;
  const night = W3.night || 0; const cands = [];
  for (const o of lot.objects) { const d = OBJ[o.type]; if (d && d.light && (o.state.on !== false)) { const c = objCenter(o); const dx = c[0] - W3.cam.tx, dz = c[1] - W3.cam.tz; cands.push([dx * dx + dz * dz, o, c, d]); } }
  cands.sort((a, b) => a[0] - b[0]);
  W3.lights.forEach((l, i) => { const c = cands[i]; if (c && night > .25) { const d = c[3]; l.position.set(c[2][0], d.wall ? 1.6 : (d.fire ? .6 : 1.4), c[2][1]); l.intensity = (d.fire ? 6 : 9) * night; l.distance = d.light * 1.6; l.color.set(d.fire ? '#ff9a40' : d.party ? (i % 2 ? '#ff40c0' : '#40c0ff') : '#ffd9a0'); } else l.intensity = 0; });
};
// ---------- camera ----------
W3.updateCamera = function () {
  const c = W3.cam; c.pitch = clamp(c.pitch, .32, 1.45); c.dist = clamp(c.dist, 3, 60);
  const lot = W3.lot; if (lot) { c.tx = clamp(c.tx, -6, lot.w + 6); c.tz = clamp(c.tz, -6, lot.h + 8); }
  const y = Math.sin(c.pitch) * c.dist, hr = Math.cos(c.pitch) * c.dist;
  W3.camera.position.set(c.tx + Math.sin(c.yaw) * hr, y, c.tz + Math.cos(c.yaw) * hr); W3.camera.lookAt(c.tx, c.focusY || 0, c.tz);
  W3.updateCutaway();
};
W3.render = function () { W3.updateCamera(); W3._fr = (W3._fr || 0) + 1; if (W3.quality < 2) { W3.renderer.shadowMap.autoUpdate = false; if (W3._fr % 2 === 0) W3.renderer.shadowMap.needsUpdate = true; } else W3.renderer.shadowMap.autoUpdate = true; if (W3.quality >= 2 && W3.composer) { W3.bloom.strength = .18 + (W3.night || 0) * .35; W3.composer.render(); } else W3.renderer.render(W3.scene, W3.camera); };
// ---------- picking ----------
W3.pick = function (sx, sy) {
  const r = W3.renderer.domElement.getBoundingClientRect(); const ndc = new THREE.Vector2((sx - r.left) / r.width * 2 - 1, -(sy - r.top) / r.height * 2 + 1);
  W3.ray.setFromCamera(ndc, W3.camera);
  const targets = []; for (const e of W3.simMeshes.values()) if (e.root.visible) targets.push(e.root); for (const e of W3.petMeshes.values()) targets.push(e.root);
  const hs = W3.ray.intersectObjects(targets, true);
  for (const h of hs) { if (h.object.userData.pickSim) return { kind: 'sim', s: h.object.userData.pickSim }; if (h.object.userData.pickPet) return { kind: 'pet', p: h.object.userData.pickPet }; }
  const objs = [...W3.objMeshes.values()]; const ho = W3.ray.intersectObjects(objs, true);
  const ground = W3.groundPoint(sx, sy);
  if (ho.length) { const o = ho[0].object.userData.pickObj; if (o) return { kind: 'obj', o, point: ho[0].point, ground }; }
  if (ground) return { kind: 'ground', x: ground.x, y: ground.z, ground };
  return null;
};
W3.groundPoint = function (sx, sy) {
  const r = W3.renderer.domElement.getBoundingClientRect(); const ndc = new THREE.Vector2((sx - r.left) / r.width * 2 - 1, -(sy - r.top) / r.height * 2 + 1);
  W3.ray.setFromCamera(ndc, W3.camera); const p = new THREE.Vector3(); return W3.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
};
W3.toScreen = function (x, y, z) { const v = new THREE.Vector3(x, y, z).project(W3.camera); const r = W3.renderer.domElement.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width + r.left, (1 - v.y) / 2 * r.height + r.top, v.z < 1]; };
// ---------- build/buy helpers ----------
W3.ghost = null;
W3.setGhost = function (o, ok) {
  if (W3.ghost && (W3.ghost.userData.type !== o.type || W3.ghost.userData.v !== o.v)) { W3.scene.remove(W3.ghost); W3.ghost = null; }
  if (!W3.ghost) { W3.ghost = W3.objMesh(o, W3.lot); W3.ghost.userData.type = o.type; W3.ghost.userData.v = o.v; W3.ghost.traverse(m => { if (m.isMesh) { m.castShadow = false; } }); W3.scene.add(W3.ghost); W3.ghostRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#40e060', transparent: true, opacity: .35, depthWrite: false })); W3.ghostRing.rotation.x = -Math.PI / 2; W3.ghost.add(W3.ghostRing); }
  W3.placeObj(W3.ghost, o, W3.lot); const [w, d] = objDims(o); W3.ghostRing.scale.set(w, d, 1); W3.ghostRing.rotation.z = 0; W3.ghostRing.position.set(0, .03, 0);
  if (o.rot & 1) W3.ghostRing.rotation.z = Math.PI / 2, W3.ghostRing.scale.set(d, w, 1);
  W3.ghostRing.material.color.set(ok ? '#40e060' : '#e04040');
};
W3.clearGhost = function () { if (W3.ghost) { W3.scene.remove(W3.ghost); W3.ghost = null; } };
W3.highlight = function (o) {
  if (W3.hl) { W3.scene.remove(W3.hl); W3.hl = null; } if (!o) return;
  const [w, d] = objDims(o); const [cx, cz] = objCenter(o);
  W3.hl = new THREE.Mesh(new THREE.PlaneGeometry(w + .1, d + .1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .35, depthWrite: false })); W3.hl.rotation.x = -Math.PI / 2; W3.hl.position.set(cx, .04, cz); W3.scene.add(W3.hl);
};
W3.markTile = function (x, y, color) { if (!W3.tileMark) { W3.tileMark = new THREE.Mesh(new THREE.RingGeometry(.25, .4, 24), new THREE.MeshBasicMaterial({ color: '#40e060', transparent: true, opacity: .8, depthWrite: false })); W3.tileMark.rotation.x = -Math.PI / 2; W3.scene.add(W3.tileMark); } W3.tileMark.visible = x !== null; if (x !== null) { W3.tileMark.position.set(x, .05, y); W3.tileMark.material.color.set(color || '#40e060'); W3.tileMark.userData.t = performance.now(); } };
// build-mode preview lines
W3.preview = function (segs, color) {
  if (W3.prevGroup) W3.scene.remove(W3.prevGroup); W3.prevGroup = new THREE.Group(); W3.scene.add(W3.prevGroup);
  for (const s of segs || []) { const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.hgt || 2.2, s.d), new THREE.MeshBasicMaterial({ color: color || '#60c0ff', transparent: true, opacity: .4, depthWrite: false })); m.position.set(s.x, (s.hgt || 2.2) / 2, s.z); W3.prevGroup.add(m); }
};
