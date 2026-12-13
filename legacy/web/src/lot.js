// ===================== LOTS: grid, walls, objects, pathfinding, templates =====================
'use strict';
const wStyle = v => v & 31, wOpen = v => v >> 5;
const NONE = 255;
function newLot(o) {
  const w = o.w || 20, h = o.h || 16;
  const lot = Object.assign({ id: G.nextId++, name: 'Lot', type: 'home', w, h, objects: [], ownerHH: null, basePrice: 6000, wallCount: 0, floorValue: 0, forSale: false }, o);
  lot.floors = new Uint8Array(w * h).fill(NONE); lot.hW = new Uint8Array(w * (h + 1)); lot.vW = new Uint8Array((w + 1) * h);
  rebuildOcc(lot); return lot;
}
const objDef = o => OBJ[o.type];
function objDims(o) { const d = objDef(o); return (o.rot & 1) ? [d.d, d.w] : [d.w, d.d]; }
function fpTiles(o) { const [w, d] = objDims(o); const t = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) t.push([o.x + i, o.y + j]); return t; }
function objCenter(o) { const [w, d] = objDims(o); return [o.x + w / 2, o.y + d / 2]; }
function l2w(o, lx, ly) { const d = objDef(o); const [cx, cz] = objCenter(o); const u = lx - d.w / 2, v = ly - d.d / 2; const th = o.rot * Math.PI / 2; const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th)); return [cx + u * c + v * s, cz - u * s + v * c]; }
const FRONT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function rebuildOcc(lot) {
  lot.occ = new Int32Array(lot.w * lot.h); lot.surf = {}; lot.wallCount = 0; lot.floorValue = 0;
  for (const o of lot.objects) {
    const d = objDef(o); if (!d) continue;
    for (const [x, y] of fpTiles(o)) { if (x < 0 || y < 0 || x >= lot.w || y >= lot.h) continue; if (d.solid && !d.wall && !d.onSurface) lot.occ[y * lot.w + x] = o.id; if (d.surface && d.surface > 0) lot.surf[x + ',' + y] = o; }
  }
  for (const v of lot.hW) if (wStyle(v)) lot.wallCount++; for (const v of lot.vW) if (wStyle(v)) lot.wallCount++;
  for (const f of lot.floors) if (f !== NONE && f) lot.floorValue += (FLOORS[f] && FLOORS[f].price) || 0;
  lot.objMap = {}; for (const o of lot.objects) lot.objMap[o.id] = o;
}
function inLot(lot, x, y) { return x >= 0 && y >= 0 && x < lot.w && y < lot.h; }
function edgeVal(lot, x, y, dx, dy) {
  if (dx === 1) return lot.vW[y * (lot.w + 1) + x + 1]; if (dx === -1) return lot.vW[y * (lot.w + 1) + x];
  if (dy === 1) return lot.hW[(y + 1) * lot.w + x]; return lot.hW[y * lot.w + x];
}
function edgeBlocked(lot, x, y, dx, dy) { const v = edgeVal(lot, x, y, dx, dy); return wStyle(v) && wOpen(v) !== 1; }
function walkable(lot, x, y, ignore) { if (!inLot(lot, x, y)) return false; const o = lot.occ[y * lot.w + x]; return !o || (ignore && ignore.has(x + ',' + y)); }
function stepOK(lot, x, y, dx, dy, ignore) {
  if (dx && dy) return stepOK(lot, x, y, dx, 0, ignore) && stepOK(lot, x + dx, y, 0, dy, ignore) && stepOK(lot, x, y, 0, dy, ignore) && stepOK(lot, x, y + dy, dx, 0, ignore);
  if (!walkable(lot, x + dx, y + dy, ignore)) return false;
  return !edgeBlocked(lot, x, y, dx, dy);
}
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function findPath(lot, sx, sy, goals, ignore) { // goals: array of [x,y]
  sx = Math.floor(sx); sy = Math.floor(sy);
  const W = lot.w, H = lot.h; const gset = new Set(goals.filter(g => inLot(lot, g[0], g[1])).map(g => g[0] + ',' + g[1]));
  if (!gset.size) return null; if (gset.has(sx + ',' + sy)) return [[sx, sy]];
  const ig = new Set(ignore || []); ig.add(sx + ',' + sy); for (const k of gset) ig.add(k);
  const gArr = [...gset].map(k => k.split(',').map(Number));
  const hfn = (x, y) => { let m = 1e9; for (const g of gArr) m = Math.min(m, Math.max(Math.abs(g[0] - x), Math.abs(g[1] - y)) + .41 * Math.min(Math.abs(g[0] - x), Math.abs(g[1] - y))); return m; };
  const N = W * H, gs = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const open = [[hfn(sx, sy), sy * W + sx]]; gs[sy * W + sx] = 0; let it = 0;
  while (open.length && it++ < 6000) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, cur] = open.splice(bi, 1)[0]; if (closed[cur]) continue; closed[cur] = 1;
    const cx = cur % W, cy = (cur / W) | 0;
    if (gset.has(cx + ',' + cy)) { const p = []; let c = cur; while (c !== -1) { p.push([c % W, (c / W) | 0]); c = came[c]; } return p.reverse(); }
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx, ny = cy + dy; if (!inLot(lot, nx, ny)) continue; const ni = ny * W + nx; if (closed[ni]) continue;
      if (!stepOK(lot, cx, cy, dx, dy, ig)) continue;
      const g = gs[cur] + (dx && dy ? 1.414 : 1); if (g < gs[ni]) { gs[ni] = g; came[ni] = cur; open.push([g + hfn(nx, ny), ni]); }
    }
  }
  return null;
}
// slots / access
function objSlots(o) {
  const d = objDef(o);
  if (d.slots) return d.slots;
  if (d.use === 'on') return [{ x: d.w / 2, y: d.d / 2, on: 1 }];
  return [{ ax: Math.floor((d.w - 1) / 2), ay: d.d }];
}
function slotInfo(lot, o, si) { // -> {stand:[x,y], face:angle, tiles:[[x,y]...], on}
  const d = objDef(o); const s = objSlots(o)[si] || objSlots(o)[0]; const fr = FRONT[o.rot];
  const faceAng = r => Math.atan2(FRONT[r][0], FRONT[r][1]);
  if (s.on) {
    const [wx, wz] = l2w(o, s.x, s.y); const tx = Math.floor(wx), tz = Math.floor(wz);
    const cand = [[tx + fr[0], tz + fr[1]]];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cand.push([tx + dx, tz + dy]);
    const tiles = cand.filter(([x, y]) => inLot(lot, x, y) && !lot.occ[y * lot.w + x] && !edgeBlocked(lot, x, y, tx - x, tz - y));
    const fr2 = s.face !== undefined ? (o.rot + s.face) % 4 : o.rot;
    return { stand: [wx, wz], face: faceAng(fr2), tiles, on: true, lie: s.lie };
  }
  // front-type: access tile in local tile coords (ax, ay) relative to object
  const dist = d.approach || 1;
  const ax = s.ax ?? 0, ay = s.ay ?? d.d; const ay2 = ay >= d.d ? d.d - 1 + dist : ay < 0 ? -dist : ay;
  const [wx, wz] = l2w(o, ax + .5, ay2 + .5); const tx = Math.floor(wx), tz = Math.floor(wz);
  const [ox, oz] = l2w(o, ax + .5, Math.min(d.d - .5, Math.max(.5, ay + (ay >= d.d ? -1 : ay < 0 ? 1 : 0) + .0)));
  const face = Math.atan2(ox - wx, oz - wz);
  let tiles = [[tx, tz]].filter(([x, y]) => inLot(lot, x, y) && !lot.occ[y * lot.w + x]);
  if (!tiles.length && d.smallObj) { const c = objCenter(o); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = Math.floor(c[0]) + dx, y = Math.floor(c[1]) + dy; if (inLot(lot, x, y) && !lot.occ[y * lot.w + x]) tiles.push([x, y]); } }
  if (d.onSurface && !tiles.length) { const c = objCenter(o); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = Math.floor(c[0]) + dx, y = Math.floor(c[1]) + dy; if (inLot(lot, x, y) && !lot.occ[y * lot.w + x]) tiles.push([x, y]); } }
  return { stand: tiles.length ? [tiles[0][0] + .5, tiles[0][1] + .5] : [wx, wz], face, tiles, on: false };
}
function freeSlot(o, simId) { const us = o.users || (o.users = []); const n = objSlots(o).length; for (let i = 0; i < n; i++) if (!us[i] || us[i] === simId || !simById(us[i]) || !(simById(us[i]).cur && simById(us[i]).cur.obj === o.id)) return i; return -1; }
// placement validity
function canPlace(lot, o, ignoreId) {
  const d = objDef(o);
  for (const [x, y] of fpTiles(o)) {
    if (!inLot(lot, x, y)) return 'Out of lot';
    if (d.onSurface) { if (lot.surf[x + ',' + y] && lot.objects.some(p => p.id !== ignoreId && p.id !== o.id && objDef(p).onSurface && p.x === x && p.y === y)) return 'Surface occupied'; if (!lot.surf[x + ',' + y] && lot.occ[y * lot.w + x] && lot.occ[y * lot.w + x] !== ignoreId) return 'Blocked'; continue; }
    if (d.wall) { const bv = edgeVal(lot, x, y, -FRONT[o.rot][0], -FRONT[o.rot][1]); if (!wStyle(bv) || wOpen(bv)) return 'Needs a wall behind'; if (lot.objects.some(p => p.id !== ignoreId && p.id !== o.id && objDef(p).wall && p.x === x && p.y === y && p.rot === o.rot)) return 'Wall spot taken'; continue; }
    const oc = lot.occ[y * lot.w + x]; if (oc && oc !== ignoreId) { const other = lot.objMap[oc]; if (!(other && objDef(other).surface && false)) return 'Blocked'; }
    if (d.solid && lot.objects.some(p => p.id !== ignoreId && p.id !== o.id && (objDef(p).flat) && !d.flat && false)) return 'Blocked';
    if (d.flat && lot.objects.some(p => p.id !== ignoreId && p.id !== o.id && objDef(p).flat && fpTiles(p).some(t => t[0] === x && t[1] === y))) return 'Blocked';
  }
  // internal edges of multi-tile objects must not cross walls
  if (!d.wall && !d.onSurface) for (const [x, y] of fpTiles(o)) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const nx = x + dx, ny = y + dy; if (fpTiles(o).some(t => t[0] === nx && t[1] === ny) && wStyle(edgeVal(lot, x, y, dx, dy))) return 'Crosses a wall'; }
  }
  if (G && G.sims) for (const s of G.sims) if (s.lotId === lot.id && !s.offlot && d.solid && !d.wall && !d.onSurface && fpTiles(o).some(t => t[0] === Math.floor(s.x) && t[1] === Math.floor(s.y)) && !(s.cur && s.cur.obj === o.id)) return 'A Sim is standing there';
  return null;
}
function surfaceHeightAt(lot, x, y) { const s = lot.surf[x + ',' + y]; return s ? objDef(s).surface : 0; }
function addObj(lot, type, x, y, rot = 0, v = 0, extra) {
  const o = Object.assign({ id: G.nextId++, type, x, y, rot, v, users: [], state: {} }, extra || {});
  lot.objects.push(o); rebuildOcc(lot); return o;
}
function tryAdd(lot, type, x, y, rot = 0, v = 0, extra) { const o = Object.assign({ id: -1, type, x, y, rot, v }, extra || {}); if (canPlace(lot, o)) return null; return addObj(lot, type, x, y, rot, v, extra); }
function removeObj(lot, o) { lot.objects = lot.objects.filter(p => p !== o); rebuildOcc(lot); }
// walls
function setH(lot, x, y, style, open = 0) { if (x < 0 || x >= lot.w || y < 0 || y > lot.h) return; lot.hW[y * lot.w + x] = style ? (style | (open << 5)) : 0; }
function setV(lot, x, y, style, open = 0) { if (x < 0 || x > lot.w || y < 0 || y >= lot.h) return; lot.vW[y * (lot.w + 1) + x] = style ? (style | (open << 5)) : 0; }
function wallLine(lot, x0, y0, x1, y1, style) { if (y0 === y1) for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) setH(lot, x, y0, style); else if (x0 === x1) for (let y = Math.min(y0, y1); y < Math.max(y0, y1); y++) setV(lot, x0, y, style); }
function room(lot, x0, y0, x1, y1, style, floor) { wallLine(lot, x0, y0, x1, y0, style); wallLine(lot, x0, y1, x1, y1, style); wallLine(lot, x0, y0, x0, y1, style); wallLine(lot, x1, y0, x1, y1, style); if (floor !== undefined) paintFloor(lot, x0, y0, x1 - 1, y1 - 1, floor); }
function paintFloor(lot, x0, y0, x1, y1, f) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (inLot(lot, x, y)) lot.floors[y * lot.w + x] = f; }
function door(lot, horiz, x, y) { if (horiz) setH(lot, x, y, wStyle(lot.hW[y * lot.w + x]) || 1, 1); else setV(lot, x, y, wStyle(lot.vW[y * (lot.w + 1) + x]) || 1, 1); }
function win(lot, horiz, x, y) { if (horiz) setH(lot, x, y, wStyle(lot.hW[y * lot.w + x]) || 1, 2); else setV(lot, x, y, wStyle(lot.vW[y * (lot.w + 1) + x]) || 1, 2); }
function isIndoor(lot, x, y) { return inLot(lot, x, y) && lot.floors[y * lot.w + x] !== NONE && lot.floors[y * lot.w + x] !== 0 && lot.floors[y * lot.w + x] !== 15 && lot.floors[y * lot.w + x] !== 9 && lot.floors[y * lot.w + x] !== 23 && lot.floors[y * lot.w + x] !== 24 && lot.floors[y * lot.w + x] !== 22 && roofed(lot, x, y); }
function roofed(lot, x, y) { // a tile counts as indoor if walls enclose it in all 4 directions somewhere
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; let n = 0;
  for (const [dx, dy] of dirs) { let cx = x, cy = y, hit = false; for (let k = 0; k < 40; k++) { if (wStyle(edgeVal(lot, cx, cy, dx, dy))) { hit = true; break; } cx += dx; cy += dy; if (!inLot(lot, cx, cy)) break; } if (hit) n++; }
  return n === 4;
}
function entryPoint(lot) { return [Math.floor(lot.w / 2), lot.h - 1]; }
function randomFreeTile(lot, near, rad = 6, indoorPref) {
  for (let k = 0; k < 80; k++) { const x = near ? Math.floor(near[0] + rand(-rad, rad)) : rint(0, lot.w - 1), y = near ? Math.floor(near[1] + rand(-rad, rad)) : rint(0, lot.h - 1); if (walkable(lot, x, y)) return [x, y]; }
  return entryPoint(lot);
}

// ---------- TEMPLATES ----------
function tplStarter(lot, pal = 0) {
  const P = [{ ext: 17, int: 1, liv: 1, bed: 5, bath: 3, kit: 4 }, { ext: 3, int: 2, liv: 18, bed: 25, bath: 17, kit: 3 }, { ext: 13, int: 8, liv: 26, bed: 11, bath: 10, kit: 20 }, { ext: 14, int: 5, liv: 2, bed: 6, bath: 3, kit: 12 }][pal % 4];
  const v = pal % 3;
  room(lot, 3, 2, 15, 11, P.ext);
  paintFloor(lot, 3, 2, 7, 5, P.bed); paintFloor(lot, 8, 2, 10, 5, P.bath); paintFloor(lot, 11, 2, 14, 5, P.bed); paintFloor(lot, 3, 6, 9, 10, P.liv); paintFloor(lot, 10, 6, 14, 10, P.kit);
  wallLine(lot, 3, 6, 15, 6, P.int); wallLine(lot, 8, 2, 8, 6, P.int); wallLine(lot, 11, 2, 11, 6, P.int);
  door(lot, true, 7, 11); door(lot, true, 7, 6); door(lot, true, 9, 6); door(lot, true, 13, 6);
  win(lot, true, 5, 2); win(lot, true, 12, 2); win(lot, true, 4, 11); win(lot, true, 12, 11); win(lot, true, 13, 11); win(lot, false, 3, 8); win(lot, false, 15, 8); win(lot, false, 15, 3);
  // bedroom
  addObj(lot, 'bed_double', 4, 2, 0, v); addObj(lot, 'table_small', 3, 2, 0, 1); addObj(lot, 'desk_lamp', 3, 2, 0); addObj(lot, 'dresser', 6, 2, 0, 1); addObj(lot, 'lamp_floor', 3, 5, 0, v); addObj(lot, 'painting', 7, 3, 3, 1);
  // bathroom
  addObj(lot, 'toilet', 8, 2, 0, 0); addObj(lot, 'shower', 10, 2, 0, 0); addObj(lot, 'sink_bath', 8, 4, 1, 0); addObj(lot, 'mirror_wall', 8, 3, 1, 0);
  // 2nd bedroom / study
  addObj(lot, 'bed_single', 14, 2, 0, v + 1); addObj(lot, 'computer', 11, 2, 0, v); addObj(lot, 'bookcase', 13, 2, 0);
  // living
  addObj(lot, 'sofa', 4, 6, 0, v); addObj(lot, 'table_coffee', 4, 8, 0, 0); addObj(lot, 'tv', 5, 10, 2, v); addObj(lot, 'chair_arm', 7, 8, 3, v); addObj(lot, 'plant_big', 3, 10, 0); addObj(lot, 'lamp_floor', 6, 6, 0, 1); addObj(lot, 'rug', 4, 7, 0, v); addObj(lot, 'plant_pot', 8, 10, 0, 0); addObj(lot, 'stereo', 3, 6, 0, 0); addObj(lot, 'vase_small', 5, 8, 0); addObj(lot, 'clock_wall', 8, 6, 0, 0);
  // kitchen
  addObj(lot, 'fridge', 14, 10, 2, v); addObj(lot, 'counter', 13, 10, 2, v); addObj(lot, 'stove', 12, 10, 2, 0); addObj(lot, 'counter_sink', 11, 10, 2, v); addObj(lot, 'counter', 10, 10, 2, v); addObj(lot, 'microwave', 13, 10, 2); addObj(lot, 'kettle', 10, 10, 2);
  addObj(lot, 'table_dining', 11, 7, 0, 0); addObj(lot, 'chair_dining', 11, 6, 0, v); addObj(lot, 'chair_dining', 12, 6, 0, v); addObj(lot, 'chair_dining', 11, 8, 2, v); addObj(lot, 'chair_dining', 12, 8, 2, v); addObj(lot, 'trash', 10, 6, 0, 0); addObj(lot, 'succulent', 12, 7, 0); addObj(lot, 'lamp_floor', 14, 6, 0, 0);
  // yard
  paintFloor(lot, 7, 11, 7, lot.h - 1, 9); paintFloor(lot, 16, 8, 17, lot.h - 1, 15);
  addObj(lot, 'mailbox', 8, lot.h - 2, 2, 0); addObj(lot, 'tree', 1, 3, 0, 0); addObj(lot, 'tree', 18, 3, 0, 1); addObj(lot, 'flowers', 4, 12, 0); addObj(lot, 'flowers', 5, 12, 0); addObj(lot, 'bush', 1, 9, 0); addObj(lot, 'bush', 1, 10, 0); addObj(lot, 'lamp_post', 6, 13, 0, 0); addObj(lot, 'statue', 9, 12, 2, 0);
  lot.basePrice = 1500;
}
function tplVenue(lot, type) {
  const W = lot.w, H = lot.h;
  if (type === 'park') {
    paintFloor(lot, 0, 8, W - 1, 9, 9); paintFloor(lot, 11, 0, 12, H - 1, 9);
    for (const [x, y] of [[1, 1], [6, 2], [20, 2], [2, 14], [21, 14], [16, 1], [8, 15]]) addObj(lot, Math.random() < .5 ? 'tree' : 'pine', x, y, 0, rint(0, 1));
    addObj(lot, 'bench_park', 3, 7, 0); addObj(lot, 'bench_park', 15, 7, 0); addObj(lot, 'bench_park', 7, 10, 2);
    addObj(lot, 'picnic', 3, 3, 0); addObj(lot, 'grill', 7, 4, 2); addObj(lot, 'swing', 16, 4, 0, 0); addObj(lot, 'chess', 14, 11, 0); addObj(lot, 'chess', 17, 11, 0); addObj(lot, 'hoop', 21, 9, 3);
    addObj(lot, 'fire_pit', 4, 12, 0); addObj(lot, 'flowers', 9, 6, 0); addObj(lot, 'flowers', 10, 6, 0); addObj(lot, 'flowers', 13, 6, 0); addObj(lot, 'lamp_post', 10, 10, 0); addObj(lot, 'lamp_post', 13, 7, 0);
    addObj(lot, 'telescope', 20, 6, 0); addObj(lot, 'coffee_cart', 14, 14, 2); addObj(lot, 'bistro_set', 17, 14, 0); addObj(lot, 'trash', 13, 10, 0);
    room(lot, 19, 11, 23, 15, 14, 3); door(lot, false, 19, 13); addObj(lot, 'toilet', 22, 11, 0); addObj(lot, 'sink_bath', 20, 11, 0); addObj(lot, 'toilet', 22, 13, 3);
    return;
  }
  const S = { gym: [7, 13], club: [9, 16], cafe: [16, 21], shop: [8, 7], library: [4, 18], lounge: [9, 2] }[type] || [1, 1];
  room(lot, 2, 2, W - 2, H - 4, S[0], S[1]);
  door(lot, true, Math.floor(W / 2), H - 4); door(lot, true, Math.floor(W / 2) - 1, H - 4);
  for (let x = 4; x < W - 3; x += 4) if (Math.abs(x - W / 2) > 2) win(lot, true, x, H - 4);
  paintFloor(lot, Math.floor(W / 2) - 1, H - 3, Math.floor(W / 2), H - 1, 9);
  const bath = (x0) => { room(lot, x0, 2, x0 + 3, 6, 15, 3); door(lot, true, x0 + 1, 6); addObj(lot, 'toilet', x0, 2, 0); addObj(lot, 'sink_bath', x0 + 2, 2, 0); addObj(lot, 'shower', x0 + 2, 4, 3); };
  if (type === 'gym') {
    bath(2);
    for (let i = 0; i < 4; i++) addObj(lot, 'treadmill', 7 + i * 2, 2, 0, i % 2);
    addObj(lot, 'weights', 15, 2, 0); addObj(lot, 'weights', 17, 2, 0); addObj(lot, 'bike', 19, 2, 0); addObj(lot, 'bike', 20, 2, 0);
    addObj(lot, 'punching_bag', 4, 9, 0); addObj(lot, 'punching_bag', 6, 9, 0); addObj(lot, 'pullup', 8, 9, 0);
    for (let i = 0; i < 3; i++) addObj(lot, 'yoga_mat', 14 + i * 2, 8, 0, i);
    addObj(lot, 'juice_bar', 4, 12, 2); addObj(lot, 'stool_bar', 4, 11, 0, 1); addObj(lot, 'stool_bar', 5, 11, 0, 1); addObj(lot, 'locker', 20, 9, 3); addObj(lot, 'locker', 20, 10, 3); addObj(lot, 'vending', 20, 12, 3); addObj(lot, 'plant_big', 10, 12, 0); addObj(lot, 'lamp_floor', 12, 12, 0); addObj(lot, 'tv_big', 10, 6, 0);
  } else if (type === 'club') {
    bath(2);
    addObj(lot, 'dance_floor', 9, 6, 0); addObj(lot, 'dance_floor', 11, 6, 0); addObj(lot, 'dance_floor', 9, 8, 0); addObj(lot, 'dance_floor', 11, 8, 0);
    addObj(lot, 'dj_booth', 10, 3, 0, 0); addObj(lot, 'bar', 16, 3, 0, 1); addObj(lot, 'stool_bar', 16, 5, 2); addObj(lot, 'stool_bar', 17, 5, 2);
    addObj(lot, 'bar', 4, 9, 1, 1); addObj(lot, 'sofa_lux', 16, 12, 2, 0); addObj(lot, 'sofa_lux', 19, 8, 3, 0); addObj(lot, 'coffee_round', 17, 10, 0); addObj(lot, 'pool_table', 6, 12, 0, 1); addObj(lot, 'dartboard', 2, 11, 1); addObj(lot, 'dartboard', 2, 12, 1);
    for (const [x, y, r] of [[7, 2, 0], [13, 2, 0], [19, 2, 0], [21, 6, 3], [2, 7, 1]]) addObj(lot, 'chandelier', x, y, r, rint(0, 1));
    addObj(lot, 'mic', 14, 4, 0);
  } else if (type === 'cafe') {
    bath(18);
    addObj(lot, 'counter', 3, 3, 0, 1); addObj(lot, 'counter', 4, 3, 0, 1); addObj(lot, 'counter', 5, 3, 0, 1); addObj(lot, 'register', 4, 3, 0); addObj(lot, 'coffee_maker', 6, 3, 0, 0); addObj(lot, 'coffee_cart', 8, 3, 0);
    for (const [x, y] of [[4, 7], [8, 7], [12, 7], [4, 11], [8, 11]]) { addObj(lot, 'round_table', x, y, 0); addObj(lot, 'chair_dining', x, y - 1, 0, 1); addObj(lot, 'chair_dining', x, y + 1, 2, 1); addObj(lot, 'chair_dining', x - 1, y, 1, 1); }
    addObj(lot, 'sofa', 14, 12, 2, 2); addObj(lot, 'coffee_round', 14, 11, 0); addObj(lot, 'bookcase', 21, 8, 3); addObj(lot, 'bookshelf', 21, 9, 3); addObj(lot, 'piano', 15, 3, 0); addObj(lot, 'mic', 12, 3, 0); addObj(lot, 'plant_big', 21, 12, 0); addObj(lot, 'lamp_floor', 17, 12, 0);
  } else if (type === 'shop') {
    for (let i = 0; i < 4; i++) addObj(lot, 'clothes_rack', 4 + i * 4, 5, 0, i % 2); for (let i = 0; i < 3; i++) addObj(lot, 'clothes_rack', 6 + i * 4, 9, 2, (i + 1) % 2);
    addObj(lot, 'counter', 18, 11, 3, 0); addObj(lot, 'counter', 18, 12, 3, 0); addObj(lot, 'register', 18, 12, 3); addObj(lot, 'mirror_wall', 2, 6, 1); addObj(lot, 'mirror_wall', 2, 8, 1); addObj(lot, 'wardrobe', 20, 2, 0, 1);
    addObj(lot, 'sofa', 3, 11, 1, 2); addObj(lot, 'plant_big', 21, 4, 0); addObj(lot, 'plant_big', 3, 3, 0); addObj(lot, 'sculpture', 12, 12, 0); addObj(lot, 'lamp_floor', 5, 13, 0);
  } else if (type === 'library') {
    bath(18);
    for (let i = 0; i < 5; i++) addObj(lot, i % 2 ? 'bookcase' : 'bookshelf', 3 + i, 2, 0, 0); for (let i = 0; i < 4; i++) addObj(lot, 'bookshelf', 9 + i, 2, 0, 2);
    addObj(lot, 'computer', 3, 6, 0); addObj(lot, 'computer', 6, 6, 0); addObj(lot, 'desk', 10, 6, 0); addObj(lot, 'desk', 13, 6, 0); addObj(lot, 'chess', 4, 11, 0); addObj(lot, 'chess', 7, 11, 0);
    addObj(lot, 'chair_arm', 12, 11, 2, 1); addObj(lot, 'chair_arm', 14, 11, 2, 2); addObj(lot, 'table_small', 13, 11, 0); addObj(lot, 'book_return', 18, 8, 3); addObj(lot, 'lamp_floor', 16, 12, 0); addObj(lot, 'grand_clock', 16, 2, 0); addObj(lot, 'plant_big', 21, 12, 0); addObj(lot, 'rug', 12, 9, 0, 1);
  } else if (type === 'lounge') {
    bath(18);
    addObj(lot, 'bar', 4, 3, 0, 0); addObj(lot, 'bar', 8, 3, 0, 2); for (let i = 0; i < 4; i++) addObj(lot, 'stool_bar', 4 + i, 5, 2, 1);
    addObj(lot, 'pool_table', 12, 8, 0, 0); addObj(lot, 'dartboard', 12, 2, 0); addObj(lot, 'piano', 14, 3, 0, 1); addObj(lot, 'sofa', 4, 11, 0, 3); addObj(lot, 'coffee_round', 4, 12, 0); addObj(lot, 'chair_arm', 6, 12, 3, 0);
    addObj(lot, 'fireplace', 7, 8, 1, 1); addObj(lot, 'tv_big', 19, 10, 3, 0); addObj(lot, 'sofa', 17, 10, 1, 1); addObj(lot, 'lamp_floor', 3, 9, 0); addObj(lot, 'plant_big', 10, 12, 0); addObj(lot, 'chandelier', 6, 2, 0, 0);
  }
  addObj(lot, 'plant_pot', Math.floor(W / 2) - 3, H - 2, 0); addObj(lot, 'plant_pot', Math.floor(W / 2) + 2, H - 2, 0); addObj(lot, 'lamp_post', 1, H - 2, 0); addObj(lot, 'lamp_post', W - 2, H - 2, 0); addObj(lot, 'tree', 0, 0, 0); addObj(lot, 'tree', W - 1, 0, 0, 1);
}
