import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const b = await chromium.launch({ channel: 'chrome' });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } }); r.on('dialog', d => { console.log('dialog:', d.message()); d.dismiss(); });
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', process.argv[2] || 'MAXADMIN'); await r.evaluate(() => document.querySelector('.lg-go').click());
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
for (const [yard, shop] of [['CY', true], ['HY', true], ['HY', false], ['DY', true]]) {
  await r.evaluate(([y, s]) => { const rt = Menus.root(); [...WM.list].reverse().forEach(x => { if (x !== rt) WM.close(x); }); s ? Screens.shopMap(rt, y) : Screens.yardMap(rt, y); }, [yard, shop]);
  await r.waitForTimeout(3000);
  const out = await r.evaluate(async () => {
    window.__printed = 0; const np = window.print; window.print = () => { window.__printed++; };
    const before = WM.list.length, top0 = WM.list.at(-1).key;
    const btn = [...document.querySelectorAll('.mvx-view .mv-acts .mv-b, .mvx-view .mv-pop [data-mv-act]')].find(e => /print/i.test(e.textContent));
    if (!btn) return 'no print button';
    btn.click(); await new Promise(res => setTimeout(res, 1500));
    const top = WM.list.at(-1); window.print = np;
    return `printed=${window.__printed} windows ${before}->${WM.list.length} front=${top.key} (was ${top0}) title=${(top.win.querySelector('.titlebar .ttl') || {}).textContent}`;
  });
  console.log(yard, shop ? 'shop' : 'yard', out);
}
await b.close();
