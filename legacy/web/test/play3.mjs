import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2 });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0,300)); }); p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
p.on('response', r => { if (r.status() >= 400) errs.push('HTTP' + r.status() + ' ' + r.url()); });
const shot = async n => { await p.screenshot({ path: `test/${n}.png` }); console.log('shot', n); };
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2500);
await p.click('#btnNew'); await p.waitForTimeout(1000);
await p.evaluate(() => { const s = CAS.sims[0]; const p2 = makeDraft('m','ya'); p2.last = s.last; p2.relTo='spouse'; CAS.sims.push(p2); UI.casDone(); });
await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('.modal button.pri').click()); await p.waitForTimeout(300);
await p.evaluate(() => document.querySelectorAll('.modal .card')[0].click()); await p.waitForTimeout(5000);
const info = await p.evaluate(() => { W3.render(); const i = W3.renderer.info; let meshes = 0; for (const e of W3.simMeshes.values()) e.root.traverse(o => { if (o.isMesh) meshes++; }); return { calls: i.render.calls, tris: i.render.triangles, simMeshes: meshes, sims: W3.simMeshes.size }; });
console.log('RENDER', JSON.stringify(info));
const r = await p.evaluate(async () => {
  const out = []; const [a, b] = hhMembers({ hh: G.activeHH });
  // job
  a.job = { id: 'business', lvl: 0, perf: 0, tone: 'hard' };
  // pregnancy
  a.gender = 'f'; b.gender = 'm'; a.pregnant = { t0: G.t - 3 * DAY + 30, partner: b.id };
  // pet
  const pet = makePet('dog', { hh: G.activeHH, lotId: G.lotId, x: 8.5, y: 12.5 }); const bowl = addObj(W3.lot, 'pet_bowl', 9, 13, 0, 0); bowl.state.food = 100; W3.addObj(bowl);
  for (let i = 0; i < 24 * 3; i++) { for (let k = 0; k < 60; k++) simulate(1); if (i % 6 === 0) out.push(`${clockStr(G.t)} D${dayOf(G.t)} ${a.first}:${a.atWork ? 'WORK' : a.cur ? a.cur.id : 'idle'} job:${a.job ? a.job.lvl + '/' + Math.round(a.job.perf) : '-'} fat:${a.fat.toFixed(1)} mus:${a.muscle.toFixed(1)} funds:${hhById(G.activeHH).funds} hh:${hhById(G.activeHH).members.length} pet:${pet.cur ? pet.cur.anim : 'idle'} ${Object.values(pet.needs).map(v => v | 0).join(',')} bills:${hhById(G.activeHH).bills.length}`); await new Promise(r => setTimeout(r, 10)); }
  out.push('SKILLS ' + JSON.stringify(a.skills)); out.push('LOG ' + G.log.slice(0, 25).map(n => n.text).join(' || '));
  return out; });
console.log(r.join('\n'));
await p.waitForTimeout(1500); await shot('v1_home_after');
// save/load roundtrip
const sl = await p.evaluate(() => { const ok = saveGame(0, true); const size = localStorage.getItem(SAVE_KEY + 0).length; const t = G.t; const n = G.sims.length; loadGame(0); W3.buildLot(curLot()); return { ok, size, same: G.t === t && G.sims.length === n }; });
console.log('SAVE', JSON.stringify(sl));
// club at night
await p.evaluate(() => { G.t = Math.floor(G.t / DAY) * DAY + 22 * 60; const club = G.lots.find(l => l.type === 'club'); const [a] = hhMembers({ hh: G.activeHH }).filter(s => s.age !== 'baby'); a.atWork = false; goTo(club, [a.id]); G.speed = 1; });
await p.waitForTimeout(5000); for (let i = 0; i < 40; i++) await p.evaluate(() => simulate(1));
await p.evaluate(() => { W3.cam.tx = 11; W3.cam.tz = 7; W3.cam.dist = 14; W3.cam.pitch = .7; }); await p.waitForTimeout(3000); await shot('v2_club');
const ri = await p.evaluate(() => { W3.render(); const i = W3.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, sims: W3.simMeshes.size }; });
console.log('CLUB RENDER', JSON.stringify(ri));
// park daytime
await p.evaluate(() => { G.t = Math.floor(G.t / DAY) * DAY + DAY + 14 * 60; const park = G.lots.find(l => l.type === 'park'); const [a] = hhMembers({ hh: G.activeHH }).filter(s => s.age !== 'baby'); goTo(park, [a.id]); });
await p.waitForTimeout(5000); for (let i = 0; i < 30; i++) await p.evaluate(() => simulate(1));
await p.evaluate(() => { W3.cam.tx = 12; W3.cam.tz = 9; W3.cam.dist = 20; }); await p.waitForTimeout(3000); await shot('v3_park');
// cafe
await p.evaluate(() => { const l = G.lots.find(l => l.type === 'cafe'); const [a] = hhMembers({ hh: G.activeHH }).filter(s => s.age !== 'baby'); goTo(l, [a.id]); });
await p.waitForTimeout(5000); for (let i = 0; i < 30; i++) await p.evaluate(() => simulate(1));
await p.evaluate(() => { W3.cam.tx = 11; W3.cam.tz = 8; W3.cam.dist = 17; }); await p.waitForTimeout(3000); await shot('v4_cafe');
console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 40).join('\n'));
await b.close();
