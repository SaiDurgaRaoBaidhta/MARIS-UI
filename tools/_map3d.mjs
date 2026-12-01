// the 3D map in both apps, software WebGL
import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const [, , OUT, yard = 'RY', shop = '1'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader-webgl'] });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } }); r.on('dialog', d => d.dismiss());
if (!process.env.NOREF) {
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', 'MAXADMIN'); await r.evaluate(() => document.querySelector('.lg-go').click());
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
await r.evaluate(([y, s]) => s === '1' ? Screens.shopMap(Menus.root(), y) : Screens.yardMap(Menus.root(), y), [yard, shop]); await r.waitForTimeout(3000);
await r.evaluate(() => { const b = document.querySelector('.mvx-view [data-mv-mode="3d"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
await r.waitForTimeout(9000);
console.log('ref webgl', await r.evaluate(() => !!document.createElement('canvas').getContext('webgl')));
}
if (!process.env.NOREF) await r.screenshot({ path: `${OUT}/m3d-ref-${yard}${shop}.png`, timeout: 60000 });
const n = await b.newPage({ viewport: { width: 1440, height: 900 } });
await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user'); await n.fill('#lg-user', 'BRIGHTCO'); await n.fill('#lg-pw', 'MARIS1'); await n.click('button[type=submit]');
await n.waitForFunction(() => window.__maris, null, { timeout: 90000 });
await n.evaluate(([y, s]) => window.__maris.go({ kind: 'map', yard: y, shop: s === '1', label: y }), [yard, shop]); await n.waitForTimeout(5000);
await n.evaluate(() => { const b = document.querySelector('[data-mv-mode="3d"], .mv-mode button'); if (b) b.click(); }); await n.waitForTimeout(10000);
await n.screenshot({ path: `${OUT}/m3d-new-${yard}${shop}.png`, timeout: 60000 });
await b.close();
