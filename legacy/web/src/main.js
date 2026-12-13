// ===================== MAIN =====================
'use strict';
const SPEEDS = [0, 1, 3, 9];
function boot() {
  const c = $('c'); W3.init(c); TR.init();
  addEventListener('resize', () => W3.resize());
  // preload common textures
  ['leafy_grass', 'asphalt_02', 'concrete_pavement', 'wood_floor', 'plastered_wall'].forEach(n => W3.tex(n));
  setupInput(c); setupHud();
  $('loading').classList.add('hidden'); $('title').classList.remove('hidden');
  const last = [0, 1, 2].map(i => [i, saveMeta(i)]).filter(x => x[1]).sort((a, b) => b[1].date - a[1].date)[0];
  $('btnCont').classList.toggle('hidden', !last); $('btnLoad').classList.toggle('hidden', !last);
  $('btnNew').onclick = () => { sfx('click'); newWorld(); G.slot = last ? ([0, 1, 2].find(i => !saveMeta(i)) ?? 0) : 0; $('title').classList.add('hidden'); UI.openCAS({ mode: 'new' }); };
  $('btnCont').onclick = () => bootLoad(last[0]);
  $('btnLoad').onclick = () => { G = G || { settings: { sound: true } }; UI.saveSlots(false); };
  requestAnimationFrame(loop);
}
function bootLoad(i) {
  if (!loadGame(i)) { notify('Could not load save.', '⚠️'); return; }
  G.slot = i; $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
  W3.setQuality(G.settings.quality ?? 1);
  const lot = curLot(); W3.buildLot(lot);
  if (!simById(G.selId) || simById(G.selId).dead) G.selId = hhById(G.activeHH).members[0];
  UI.setMode('live'); UI.refreshAll(); G.speed = 1; notify(`Welcome back to the ${hhById(G.activeHH).name} household!`, '🏡');
}
let lastT = performance.now(), lightT = 0, fpsAcc = 0, fpsN = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  try {
    if (CAS.on) { CAS.render(dt); return; }
    if (!G || !G.lotId) { W3.renderer.render(W3.scene, W3.camera); return; }
    let mult = SPEEDS[G.speed] || 0;
    if (G.speed === 3) { const act = hhMembers({ hh: G.activeHH }).filter(s => s.lotId === G.lotId && !s.offlot && s.age !== 'baby'); if (act.length && act.every(s => s.atWork || (s.cur && s.cur.sleeping))) mult = 40; }
    if (UI.mode !== 'live') mult = 0;
    if (mult) simulate(dt * mult);
    W3.setTime(G.t);
    lightT -= dt; if (lightT <= 0) { lightT = .5; W3.updateLights(); }
    W3.syncSims(dt);
    if (W3.tileMark && W3.tileMark.visible && performance.now() - W3.tileMark.userData.t > 1200) W3.tileMark.visible = false;
    W3.render(); UI.tick();
    // adaptive quality: if very slow, drop pixel ratio once
    fpsAcc += dt; fpsN++; if (fpsAcc > 4) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (fps < 22 && W3.renderer.getPixelRatio() > 1.01 && !W3._dropped) { W3._dropped = true; W3.renderer.setPixelRatio(1); W3.resize(); } }
  } catch (e) { console.error(e); }
}
function setupHud() {
  document.querySelectorAll('.spd').forEach(b => b.onclick = () => { sfx('click'); if (UI.mode !== 'live') UI.setMode('live'); G.speed = +b.dataset.s; });
  $('mLive').onclick = () => { sfx('click'); UI.setMode('live'); };
  $('mBuy').onclick = () => { sfx('click'); UI.setMode(UI.mode === 'buy' ? 'live' : 'buy'); };
  $('mBuild').onclick = () => { sfx('click'); UI.setMode(UI.mode === 'build' ? 'live' : 'build'); };
  $('mCAS').onclick = () => { sfx('click'); if (UI.mode !== 'live') UI.setMode('live'); if (W3.lot.ownerHH !== G.activeHH) return notify('Go home to edit your Sims in Create-a-Sim (or use a dresser/mirror to plan outfits).', '👗'); UI.openCAS({ mode: 'edit', simId: G.selId }); };
  $('mMap').onclick = () => { sfx('click'); UI.openMap(); };
  $('mPhone').onclick = () => { sfx('click'); UI.openPhone(); };
  $('mMenu').onclick = () => { sfx('click'); UI.openMenu(); };
  $('cRotL').onclick = () => W3.cam.yaw -= Math.PI / 4; $('cRotR').onclick = () => W3.cam.yaw += Math.PI / 4;
  $('cIn').onclick = () => W3.cam.dist *= .8; $('cOut').onclick = () => W3.cam.dist *= 1.25;
  $('cWall').onclick = () => { W3.wallMode = { cut: 'down', down: 'up', up: 'cut' }[W3.wallMode]; W3.updateCutaway(true); notify(`Walls: ${{ cut: 'Cutaway', down: 'Down', up: 'Up' }[W3.wallMode]}`, '🧱'); };
  $('cFocus').onclick = () => { const s = simById(G.selId); if (s && s.lotId === G.lotId && !s.offlot) { W3.cam.tx = s.x; W3.cam.tz = s.y; W3.cam.dist = 9; } };
  $('selpt').onclick = () => { const s = simById(G.selId); if (s && s.lotId === G.lotId && !s.offlot) { W3.cam.tx = s.x; W3.cam.tz = s.y; } };
}
function setupInput(c) {
  const P = new Map(); let gesture = null;
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    if (P.size === 1) { gesture = { type: 'one', moved: false, start: { x: e.clientX, y: e.clientY }, t0: performance.now() };
      if (UI.mode === 'build' && ['room', 'wall', 'floor', 'delwall', 'delfloor'].includes(UI.buildTool)) { gesture.build = W3.groundPoint(e.clientX, e.clientY); }
      if (UI.mode === 'buy' && UI.placing) { const gp = W3.groundPoint(e.clientX, e.clientY); const [w, d] = objDims(UI.placing.o); const cx = UI.placing.o.x + w / 2, cz = UI.placing.o.y + d / 2; if (gp && Math.abs(gp.x - cx) < w / 2 + .7 && Math.abs(gp.z - cz) < d / 2 + .7) gesture.dragGhost = { dx: gp.x - UI.placing.o.x, dz: gp.z - UI.placing.o.y }; }
    }
    if (P.size === 2) { const [a, b] = [...P.values()]; gesture = { type: 'two', d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2, moved: true }; W3.preview(null); }
  });
  c.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p) return; const px = p.x, py = p.y; p.x = e.clientX; p.y = e.clientY;
    if (!gesture) return;
    if (gesture.type === 'one') {
      if (Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > 9) gesture.moved = true; if (!gesture.moved) return;
      if (CAS.on) { CAS.yaw += (p.x - px) * .01; return; }
      if (gesture.build) { const gp = W3.groundPoint(p.x, p.y); if (gp) { gesture.buildEnd = gp; UI.buildDrag(gesture.build, gp, false); } return; }
      if (gesture.dragGhost) { const gp = W3.groundPoint(p.x, p.y); if (gp) { UI.placing.o.x = Math.round(gp.x - gesture.dragGhost.dx); UI.placing.o.y = Math.round(gp.z - gesture.dragGhost.dz); UI.updateGhost(); } return; }
      const g0 = W3.groundPoint(px, py), g1 = W3.groundPoint(p.x, p.y); if (g0 && g1) { W3.cam.tx -= g1.x - g0.x; W3.cam.tz -= g1.z - g0.z; }
    } else if (gesture.type === 'two' && P.size >= 2) {
      const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), my = (a.y + b.y) / 2;
      if (CAS.on) { if (d / gesture.d > 1.25) CAS.zoom = 'face'; if (d / gesture.d < .8) CAS.zoom = 'body'; return; }
      W3.cam.dist *= gesture.d / Math.max(1, d); let da = ang - gesture.ang; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; W3.cam.yaw -= da; W3.cam.pitch += (my - gesture.my) * .004;
      gesture.d = d; gesture.ang = ang; gesture.my = my;
    }
  });
  const end = e => {
    const p = P.get(e.pointerId); P.delete(e.pointerId); if (!gesture) return;
    if (gesture.type === 'one' && p) {
      if (gesture.build && gesture.moved && gesture.buildEnd) UI.buildDrag(gesture.build, gesture.buildEnd, true);
      else if (!gesture.moved && performance.now() - gesture.t0 < 600) onTap(p.x, p.y);
      gesture = null;
    } else if (gesture.type === 'two' && P.size === 0) gesture = null;
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('wheel', e => { if (CAS.on) { CAS.zoom = e.deltaY < 0 ? 'face' : 'body'; return; } W3.cam.dist *= e.deltaY > 0 ? 1.1 : .9; }, { passive: true });
  addEventListener('keydown', e => { if (!G || !G.lotId || CAS.on) return; const k = e.key; if (k === 'q') W3.cam.yaw -= .2; if (k === 'e') W3.cam.yaw += .2; if ('0123'.includes(k)) G.speed = +k; });
}
function onTap(x, y) {
  if (CAS.on || !G || !G.lotId) return;
  if (UI.pieEl) { UI.closePie(); return; }
  if (UI.mode === 'live') UI.tapLive(x, y); else if (UI.mode === 'buy') UI.tapBuy(x, y); else if (UI.mode === 'build') UI.tapBuild(x, y);
}
window.onBackButton = function () {
  if (UI.pieEl) { UI.closePie(); return 'handled'; }
  if (UI.ov) { UI.closeModal(); return 'handled'; }
  if (UI.placing) { W3.clearGhost(); UI.placing = null; const pb = $('placebar'); if (pb) pb.remove(); return 'handled'; }
  if (CAS.on && CAS.mode !== 'new') { UI.casDone(); return 'handled'; }
  if (UI.mode !== 'live' && G && G.lotId) { UI.setMode('live'); return 'handled'; }
  return 'exit';
};
window.onAppPause = function () { if (G && G.lotId && G.settings.autosave) saveGame(G.slot || 0, true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAppPause(); });
window.addEventListener('error', e => { console.error('ERR', e.message, e.filename, e.lineno); });
window.addEventListener('load', () => { try { boot(); } catch (e) { $('loadtxt').textContent = 'Error: ' + e.message; console.error(e); } });
