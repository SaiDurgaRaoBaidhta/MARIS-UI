import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
import fs from 'fs';
const code = process.argv[2] || 'VHIC30I';
const b = await chromium.launch({ channel: 'chrome' });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } });
r.on('dialog', d => d.dismiss());
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', 'MAXADMIN'); await r.click('.lg-go');
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
await r.evaluate(c => EglScreens.open(Menus.root(), c), code);
for (const t of [700, 1700, 3500]) {
  await r.waitForTimeout(t === 700 ? 700 : t - 700);
  console.log(t, await r.evaluate(() => { const w = WM.list.at(-1), g = w.cv.querySelector('.k-grp'), cvr = w.cv.getBoundingClientRect(), gr = g.getBoundingClientRect();
    return JSON.stringify({ inlineLeft: g.style.left, firstChild: w.cv.firstElementChild.className + ' ' + w.cv.firstElementChild.getAttribute('style'), relLeft: ((gr.left - cvr.left) / (w.zoom || 1)).toFixed(1), win: w.win.getAttribute('style') }); }));
}
const j = JSON.parse(fs.readFileSync(`public/screens/egl_${code}.json`));
const find = n => { if (typeof n === 'string') return null; if (/\bk-grp\b/.test(n.c || '')) return n; for (const k of n.k || []) { const x = find(k); if (x) return x; } return null; };
console.log('captured first child', j.body[0].c, JSON.stringify(j.body[0].s), 'k-grp', JSON.stringify(find({ k: j.body }).s));
await b.close();
