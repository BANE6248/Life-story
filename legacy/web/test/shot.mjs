import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const [,, url, out, w, h, wait] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: +w || 1400, height: +h || 800 } });
const logs=[]; p.on('console', m => logs.push(m.type()+': '+m.text())); p.on('pageerror', e => logs.push('PAGEERR: '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));
await p.goto(url); await p.waitForTimeout(+wait || 4000);
console.log('TITLE', await p.title()); await p.screenshot({ path: out }); console.log(logs.slice(0,30).join('\n')); await b.close();
