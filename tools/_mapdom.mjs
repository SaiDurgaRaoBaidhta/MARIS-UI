import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
import fs from 'fs';
const b = await chromium.launch({ channel: 'chrome' });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } }); r.on('dialog', d => d.dismiss());
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', 'MAXADMIN'); await r.click('.lg-go');
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
await r.evaluate(() => Screens.yardMap(Menus.root(), 'HY')); await r.waitForTimeout(4000);
const html = await r.evaluate(() => {
  const v = document.querySelector('.mvx-view') || document.querySelector('[class*=mvx]'); const clone = v.cloneNode(true);
  clone.querySelectorAll('svg').forEach(s => { s.innerHTML = '…'; });
  clone.querySelectorAll('canvas').forEach(c => c.replaceWith(document.createComment('canvas')));
  return clone.outerHTML.replace(/data:[a-z/+-]+;base64,[A-Za-z0-9+/=]+/g, 'data:B64');
});
fs.writeFileSync(process.argv[2], html);
console.log(html.length, await r.evaluate(() => document.body.dataset.page + ' ' + document.body.className + ' ' + WM.list.at(-1).win.className));
await b.close();
