import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2500);
await p.click('#btnNew'); await p.waitForTimeout(1000);
for (const [slot, n] of [['full', 'y1_full'], ['shoes', 'y2_shoes'], ['top', 'y3_tops'], ['ears', 'y4_ears']]) {
  await p.evaluate(sl => { CAS.tab = 'outfits'; CAS.slot = sl; UI.renderCAS(); document.querySelector('#casbody').scrollTop = 400; }, slot); await p.waitForTimeout(9000); await p.screenshot({ path: `test/${n}.png` });
}
console.log(errs.join('\n')); await b.close();
