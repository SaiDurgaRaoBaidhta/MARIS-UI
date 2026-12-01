import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const [, , OUT, PW] = process.argv;
const b = await chromium.launch({ channel: 'chrome' });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } });
r.on('dialog', d => d.dismiss()); r.on('pageerror', e => console.log('REFERR', e.message.slice(0,150)));
await r.goto(REF); await r.waitForSelector('.lg-go', { timeout: 30000 }); await r.waitForTimeout(1500);
if (!process.env.NOREF) await r.screenshot({ path: OUT + '/ref-login.png' });
console.log('ref login users', await r.evaluate(() => [...document.querySelectorAll('.lg-user option')].map(o=>o.value).join(',')));
await r.selectOption('.lg-user', 'MAXADMIN'); await r.click('.lg-go');
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0, null, { timeout: 30000 }); await r.waitForTimeout(1500);
await r.screenshot({ path: OUT + '/ref-home.png' });
for (const c of (process.env.CODES || 'VHCCS04I,VHIC30I').split(',')) {
  await r.evaluate(c => { const root = Menus.root(); [...WM.list].reverse().forEach(x => { if (x !== root && WM.list.includes(x)) WM.close(x); }); EglScreens.open(root, c); }, c);
  await r.waitForTimeout(2000); await r.screenshot({ path: OUT + `/ref-${c}.png` });
}
const n = await b.newPage({ viewport: { width: 1440, height: 900 } });
n.on('pageerror', e => console.log('NEWERR', e.message.slice(0,150)));
await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user'); await n.waitForTimeout(1000);
await n.screenshot({ path: OUT + '/new-login.png' });
await n.fill('#lg-user', 'BRIGHTCO'); await n.fill('#lg-pw', PW); await n.click('button[type=submit]');
await n.waitForFunction(() => window.__maris, null, { timeout: 30000 }); await n.waitForTimeout(3000);
await n.screenshot({ path: OUT + '/new-home.png' });
for (const c of (process.env.CODES || 'VHCCS04I,VHIC30I').split(',')) {
  await n.evaluate(c => window.__maris.go({ kind: 'screen', key: 'egl:' + c, label: c }), c);
  await n.waitForTimeout(4000); await n.screenshot({ path: OUT + `/new-${c}.png` });
}
await b.close();
