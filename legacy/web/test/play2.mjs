import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2 });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0,300)); }); p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
p.on('requestfailed', r => errs.push('REQFAIL ' + r.url())); p.on('response', r => { if (r.status() >= 400) errs.push('HTTP' + r.status() + ' ' + r.url()); });
const shot = async n => { await p.screenshot({ path: `test/${n}.png` }); console.log('shot', n); };
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2500);
await p.click('#btnNew'); await p.waitForTimeout(1500);
await p.evaluate(() => { const s = CAS.sims[0]; s.look.hair.style = 'long_waves'; s.look.hair.c1 = '#4a2c18'; s.look.skin = '#c58a5c'; s.outfits.everyday = { full: { id: 'tea_dress', c1: '#f4c0cc', c2: '#e8689a', pat: 'floral' }, shoes: { id: 'sandals', c1: '#c8a888' }, ears: { id: 'hoops', c1: '#d4af37' } }; s.look.lip = '#e0607a'; s.look.shadow = '#a87aa0'; s.look.shadowAmt = .6; CAS.rebuild(); const d = makeDraft('f', 'child'); d.last = s.last; d.relTo = 'child'; CAS.sims.push(d); const p2 = makeDraft('m','ya'); p2.last = s.last; p2.relTo='spouse'; CAS.sims.push(p2); UI.casDone(); });
await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('.modal button.pri').click()); await p.waitForTimeout(500);
await p.evaluate(() => document.querySelectorAll('.modal .card')[0].click()); await p.waitForTimeout(7000);
// zoom on sims
await p.evaluate(() => { const s = simById(G.selId); W3.cam.tx = 7; W3.cam.tz = 9; W3.cam.dist = 8; W3.cam.pitch = .6; G.speed = 0; const ss = hhMembers({hh:G.activeHH}); ss[0].x = 6.5; ss[0].y = 9.5; ss[1].x = 7.5; ss[1].y = 9.2; ss[2].x = 8.3; ss[2].y = 9.6; ss.forEach(s => { s.face = 0.6; cancelAll(s); }); });
await p.waitForTimeout(2500); await shot('u1_closeup');
// social interaction
await p.evaluate(() => { const ss = hhMembers({hh:G.activeHH}); queueSocial(ss[0], ss[2], 'kiss'); queueAct(ss[1], 'sit', { objId: W3.lot.objects.find(o => o.type === 'sofa').id }); G.speed = 1; });
for (let i = 0; i < 30; i++) await p.evaluate(() => simulate(.5));
await p.waitForTimeout(1500); await shot('u2_social');
// pie menu on fridge
await p.evaluate(() => { G.speed = 0; const f = W3.lot.objects.find(o => o.type === 'fridge'); const c = objCenter(f); const sc = W3.toScreen(c[0], 1, c[1]); UI.objMenu(sc[0], sc[1], simById(G.selId), f); });
await p.waitForTimeout(600); await shot('u3_pie');
await p.evaluate(() => UI.closePie());
// buy mode
await p.evaluate(() => { UI.setMode('buy'); }); await p.waitForTimeout(5000); await shot('u4_buy');
await p.evaluate(() => { UI.startPlace('car_sports'); UI.placing.o.x = 16; UI.placing.o.y = 11; UI.updateGhost(); UI.commitPlace(); UI.startPlace('treadmill'); UI.placing.o.x = 17; UI.placing.o.y = 3; UI.updateGhost(); UI.commitPlace(); UI.setMode('live'); });
await p.waitForTimeout(3000); await p.evaluate(() => { W3.cam.tx = 15; W3.cam.tz = 10; W3.cam.dist = 12; }); await p.waitForTimeout(1500); await shot('u5_car');
// build mode: add a room
await p.evaluate(() => { UI.setMode('build'); UI.buildTool = 'room'; UI.buildDrag({x:16.2,z:1.2},{x:19.8,z:5.8},true); UI.setMode('live'); W3.cam.tx = 17; W3.cam.tz = 4; });
await p.waitForTimeout(1500); await shot('u6_build');
// phone & map
await p.evaluate(() => UI.openPhone('contacts')); await p.waitForTimeout(800); await shot('u7_phone'); await p.evaluate(() => UI.closeModal());
await p.evaluate(() => UI.openMap()); await p.waitForTimeout(800); await shot('u8_map'); await p.evaluate(() => UI.closeModal());
// travel to gym
await p.evaluate(() => { const gym = G.lots.find(l => l.type === 'gym'); goTo(gym, [G.selId]); G.speed = 1; });
await p.waitForTimeout(6000);
for (let i = 0; i < 60; i++) await p.evaluate(() => simulate(1));
await p.evaluate(() => { const s = simById(G.selId); W3.cam.tx = 12; W3.cam.tz = 7; W3.cam.dist = 16; });
await p.waitForTimeout(2500); await shot('u9_gym');
const st = await p.evaluate(() => G.sims.filter(s => s.lotId === G.lotId && !s.offlot).map(s => `${s.first} ${s.cur ? s.cur.id : '-'} ${s.outfitCat}`));
console.log(st.join('\n'));
await p.evaluate(() => { const club = G.lots.find(l => l.type === 'club'); goTo(club, [G.selId]); G.t = Math.floor(G.t / DAY) * DAY + 22 * 60; });
await p.waitForTimeout(5000); for (let i = 0; i < 40; i++) await p.evaluate(() => simulate(1));
await p.evaluate(() => { W3.cam.tx = 11; W3.cam.tz = 8; W3.cam.dist = 15; }); await p.waitForTimeout(2500); await shot('u10_club');
console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 40).join('\n'));
await b.close();
