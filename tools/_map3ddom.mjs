import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader-webgl'] });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } }); r.on('dialog', d => d.dismiss());
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', 'MAXADMIN'); await r.evaluate(() => document.querySelector('.lg-go').click());
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
await r.evaluate(() => Screens.yardMap(Menus.root(), 'HY')); await r.waitForTimeout(3000);
await r.evaluate(() => { const b = document.querySelector('.mvx-view [data-mv-mode="3d"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }); await r.waitForTimeout(6000);
console.log(await r.evaluate(() => {
  const q = s => { const e = document.querySelector(s); if (!e) return s + ': none'; const r = e.getBoundingClientRect(); return `${s}: parent=${e.parentElement.className} hidden=${e.hidden} rect=${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} disp=${getComputedStyle(e).display}`; };
  return [q('.mv-mode'), q('.x3d-reset'), q('.mv-bar'), q('.mv-leg'), q('.mv-size'), q('.mv-hd'), q('.mv.is3d') , '.mv class=' + document.querySelector('.mvx-view .mv').className].join('\n');
}));
console.log('tools:', await r.evaluate(() => [...document.querySelector('.mv-tools').children].map(e => e.className + (e.hidden ? '[hidden]' : '')).join(' | ')));
console.log('acts:', await r.evaluate(() => [...document.querySelector('.mv-acts').children].map(e => e.className + ':' + e.textContent.trim() + (e.hidden ? '[hidden]' : '') + ':' + getComputedStyle(e).display).join(' | ')));
await r.evaluate(() => document.querySelector('[data-mv-mode="2d"]').click()); await r.waitForTimeout(2500);
console.log('2D:', await r.evaluate(() => { const g = s => { const e = document.querySelector(s); const q = e.getBoundingClientRect(); return s + ' ' + getComputedStyle(e).display + ' ' + Math.round(q.x) + ',' + Math.round(q.y) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height) + ' parent=' + e.parentElement.className; }; return [g('.mv-bar'), g('.mv-leg'), g('.mv-size'), g('.mv-mode'), g('.x3d-reset'), g('.mv-hd')].join('\n'); }));
await b.close();
