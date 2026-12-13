import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | '))); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errs.push(m.text().slice(0, 240)); });
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2500);
await p.click('#btnNew'); await p.waitForTimeout(800);
await p.evaluate(() => { const s = CAS.sims[0]; for (const [g,a,r] of [['m','ya','spouse'],['f','child','child'],['m','teen','child']]) { const d = makeDraft(g,a); d.last = s.last; d.relTo = r; CAS.sims.push(d); } UI.casDone(); });
await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('.modal button.pri').click()); await p.waitForTimeout(300);
await p.evaluate(() => document.querySelectorAll('.modal .card')[0].click()); await p.waitForTimeout(5000);
const out = await p.evaluate(async () => {
  const L = []; const hhh = hhById(G.activeHH); hhh.funds += 100000;
  const ss = hhMembers({ hh: G.activeHH }); ss[0].job = { id: 'tech', lvl: 0, perf: 0 }; ss[1].job = { id: 'athlete', lvl: 0, perf: 0 };
  // build: room + door + window + wallpaper + floor
  UI.setMode('build'); UI.buildTool = 'room'; UI.buildDrag({ x: 16.1, z: 1.1 }, { x: 18.9, z: 6.9 }, true); UI.buildTool = 'door'; UI.tapBuild && 0; door(W3.lot, false, 16, 4); win(W3.lot, true, 17, 1); rebuildOcc(W3.lot); W3.buildWalls(W3.lot); UI.setMode('live');
  // buy several items through commitPlace
  UI.setMode('buy'); for (const [t, x, y, r] of [['car_suv', 16, 10, 0], ['weights', 17, 2, 0], ['easel', 18, 5, 2], ['garden', 1, 13, 0], ['hottub', 1, 5, 0], ['crib', 12, 3, 0], ['pet_bowl', 9, 13, 0], ['grill', 4, 14, 0]]) { UI.startPlace(t); Object.assign(UI.placing.o, { x, y, rot: r }); UI.updateGhost(); L.push(t + ':' + (UI.placing.err || 'ok')); UI.commitPlace(); W3.clearGhost(); UI.placing = null; } UI.setMode('live');
  makePet('cat', { hh: G.activeHH, lotId: G.lotId, x: 8.5, y: 12.5 });
  // romance & baby attempt
  const [a, bb] = ss; Object.assign(rel(a.id, bb.id), { r: 80, f: 80, married: true, partner: true });
  const bed = W3.lot.objects.find(o => o.type === 'bed_double'); queueAct(a, 'try_baby', { objId: bed.id, target: bb.id });
  queueAct(ss[2], 'paint', { objId: W3.lot.objects.find(o => o.type === 'easel').id });
  queueAct(ss[3], 'lift_weights', { objId: W3.lot.objects.find(o => o.type === 'weights').id });
  for (let d = 0; d < 4; d++) { for (let i = 0; i < 24 * 60; i++) simulate(1); L.push(`Day ${dayOf(G.t)}: funds ${hhh.funds | 0} members ${hhh.members.length} ` + hhMembers({ hh: G.activeHH }).map(s => `${s.first}(${s.age}) ${s.emotion} fat${s.fat | 0} mus${s.muscle | 0}${s.job ? ' job' + s.job.lvl : ''}${s.school ? ' gr' + gradeOf(s) : ''}${s.pregnant ? ' PREG' : ''}`).join(', ')); await new Promise(r => setTimeout(r, 5)); }
  // travel round trip & clubs
  const park = G.lots.find(l => l.type === 'park'); goTo(park, [ss[0].id]); for (let i = 0; i < 120; i++) simulate(1);
  const c = G.clubs[0]; c.members.push(ss[0].id); startGathering(c); for (let i = 0; i < 240; i++) simulate(1);
  goTo(lotById(hhh.lotId), hhh.members.filter(id => simById(id).age !== 'baby')); for (let i = 0; i < 60; i++) simulate(1);
  L.push('accidents: ' + G.log.filter(n => n.text.includes('accident')).length + ', passed out: ' + G.log.filter(n => n.text.includes('passed out')).length);
  L.push('recent: ' + G.log.slice(0, 14).map(n => n.text).join(' || '));
  saveGame(0, true); L.push('save bytes ' + localStorage.getItem(SAVE_KEY + 0).length);
  return L; });
console.log(out.join('\n'));
await p.waitForTimeout(2500); await p.evaluate(() => { W3.cam.tx = 12; W3.cam.tz = 8; W3.cam.dist = 20; G.speed = 1; }); await p.waitForTimeout(2500); await p.screenshot({ path: 'test/z_final.png' });
console.log('ERRORS\n' + [...new Set(errs)].slice(0, 20).join('\n'));
await b.close();
