import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | '))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
const shot = async n => { await p.screenshot({ path: `test/${n}.png` }); console.log('shot', n); };
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2500);
await p.tap('#btnNew'); await p.waitForTimeout(1200);
await p.evaluate(() => { const s = CAS.sims[0]; s.look.hair.style = 'high_pony'; s.look.hair.c1 = '#a83020'; s.outfits.everyday = { top: { id: 'crop_sweater', c1: '#b8a0e8', pat: 'knit' }, bottom: { id: 'pleated_mini', c1: '#1a2448', c2: '#c8203c', pat: 'plaid' }, shoes: { id: 'knee_boots', c1: '#16161a' }, socks: { id: 'tights', c1: '#16161a' }, bag: { id: 'crossbody', c1: '#8a5a3a' } }; CAS.rebuild(); });
await p.tap('text=✔ Done'); await p.waitForTimeout(400); await p.tap('.modal button.pri'); await p.waitForTimeout(400);
await p.tap('.modal .card >> nth=0'); await p.waitForTimeout(6000);
// tap the selected sim with a real touch → self menu
const pos = await p.evaluate(() => { const s = simById(G.selId); cancelAll(s); s.x = 6.5; s.y = 8.5; G.speed = 0; W3.cam.tx = 6.5; W3.cam.tz = 8.5; W3.cam.dist = 8; W3.render(); const sc = W3.toScreen(s.x, 1.0, s.y); return sc; });
await p.waitForTimeout(1500);
const pos2 = await p.evaluate(() => { const s = simById(G.selId); return W3.toScreen(s.x, 1.0, s.y); });
await p.touchscreen.tap(pos2[0], pos2[1]); await p.waitForTimeout(700); await shot('x1_selfmenu');
const pieN = await p.evaluate(() => document.querySelectorAll('.pieb').length); console.log('pie items', pieN);
await p.evaluate(() => UI.closePie());
// tap fridge
const fp = await p.evaluate(() => { const f = W3.lot.objects.find(o => o.type === 'fridge'); const c = objCenter(f); return W3.toScreen(c[0], .9, c[1]); });
await p.touchscreen.tap(fp[0], fp[1]); await p.waitForTimeout(600); await shot('x2_fridgemenu');
const items = await p.evaluate(() => [...document.querySelectorAll('.pieb')].map(e => e.textContent)); console.log('fridge pie', items.join(' | '));
// choose Cook → menu
if (items.some(t => t.includes('Cook'))) { await p.tap('.pieb.cat'); await p.waitForTimeout(500); const m = await p.evaluate(() => [...document.querySelectorAll('.pieb')].map(e => e.textContent)); console.log('cook menu', m.slice(0, 6).join(' | ')); await p.tap('.pieb >> nth=0'); }
await p.evaluate(() => { G.speed = 2; }); for (let i = 0; i < 25; i++) await p.evaluate(() => simulate(2));
console.log('queue/cur', await p.evaluate(() => { const s = simById(G.selId); return (s.cur ? s.cur.id : '-') + ' ' + s.queue.map(q => q.id).join(','); }));
// drag pan
await p.evaluate(() => G.speed = 0);
// CAS edit + boutique
await p.evaluate(() => { hhById(G.activeHH).funds += 5000; UI.openBoutique(simById(G.selId)); }); await p.waitForTimeout(500); await shot('x3_boutique');
await p.tap('.modal .card >> nth=3'); await p.waitForTimeout(300); await p.evaluate(() => UI.closeModal());
await p.evaluate(() => UI.openCAS({ mode: 'edit', simId: G.selId })); await p.waitForTimeout(600); await p.evaluate(() => { CAS.tab = 'outfits'; CAS.slot = 'full'; UI.renderCAS(); }); await p.waitForTimeout(800); await shot('x4_cas_edit');
await p.evaluate(() => { CAS.tab = 'makeup'; UI.renderCAS(); }); await p.waitForTimeout(1500); await shot('x5_cas_makeup');
await p.evaluate(() => UI.casDone()); await p.waitForTimeout(500);
// phone shop adopt cat
await p.evaluate(() => UI.openPhone('shop')); await p.waitForTimeout(400); await shot('x6_phone_shop'); await p.tap('.modal .flex button >> nth=1'); await p.waitForTimeout(500);
await p.evaluate(() => { const b = addObj(W3.lot, 'pet_bowl', 9, 12, 0, 0); W3.addObj(b); b.state.food = 100; });
// clubs
await p.evaluate(() => UI.openPhone('clubs')); await p.waitForTimeout(400); await shot('x7_clubs'); await p.evaluate(() => UI.closeModal());
// night, high quality
await p.evaluate(() => { G.settings.quality = 2; W3.setQuality(2); G.t = Math.floor(G.t / DAY) * DAY + DAY + 21 * 60; W3.cam.tx = 8; W3.cam.tz = 7; W3.cam.dist = 18; W3.cam.yaw = 2.2; G.speed = 1; });
for (let i = 0; i < 10; i++) await p.evaluate(() => simulate(1));
await p.waitForTimeout(3000); await shot('x8_night_high');
console.log('ERRORS\n' + [...new Set(errs)].slice(0, 20).join('\n'));
await b.close();
