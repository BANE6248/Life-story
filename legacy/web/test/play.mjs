import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2 });
const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errs.push(m.type()+': '+m.text().slice(0,300)); }); p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
const shot = async n => { await p.screenshot({ path: `test/${n}.png` }); console.log('shot', n); };
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(3000);
await shot('t0_title');
await p.click('#btnNew'); await p.waitForTimeout(3500); await shot('t1_cas');
await p.evaluate(() => { CAS.tab = 'hair'; UI.renderCAS(); }); await p.waitForTimeout(6000); await shot('t2_cas_hair');
await p.evaluate(() => { CAS.tab = 'outfits'; UI.renderCAS(); }); await p.waitForTimeout(1500); await shot('t3_cas_outfits');
// add a husband
await p.evaluate(() => { const d = makeDraft('m', 'ya'); d.last = CAS.sims[0].last; d.relTo = 'spouse'; CAS.sims.push(d); UI.casDone(); });
await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('.modal button.pri').click()); await p.waitForTimeout(800);
await shot('t4_lots');
await p.evaluate(() => { const cards = [...document.querySelectorAll('.modal .card')]; cards[0].click(); }); await p.waitForTimeout(9000);
await shot('t5_live');
const info = await p.evaluate(() => ({ lot: curLot().name, funds: hhById(G.activeHH).funds, sims: hhMembers({hh:G.activeHH}).map(s=>[s.first,s.x.toFixed(1),s.y.toFixed(1)]), objs: W3.lot.objects.length }));
console.log(JSON.stringify(info));
// run simulation for 1.5 days in chunks, collecting stats
const r = await p.evaluate(async () => { const log = []; for (let i = 0; i < 36; i++) { for (let k = 0; k < 60; k++) simulate(1); const ss = hhMembers({hh:G.activeHH}); log.push(clockStr(G.t) + ' ' + ss.map(s => `${s.first}:${s.cur ? s.cur.id : (s.atWork?'WORK':'idle')} h${s.needs.hunger|0} e${s.needs.energy|0} b${s.needs.bladder|0} hy${s.needs.hygiene|0} f${s.needs.fun|0} so${s.needs.social|0} ${s.emotion}`).join(' | ')); await new Promise(r => setTimeout(r, 30)); } return log; });
console.log(r.join('\n'));
await p.waitForTimeout(2000); await shot('t6_after');
await p.evaluate(() => { G.t = Math.floor(G.t / DAY) * DAY + 21.5 * 60; }); await p.waitForTimeout(1500); await shot('t7_night');
console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 40).join('\n'));
await b.close();
