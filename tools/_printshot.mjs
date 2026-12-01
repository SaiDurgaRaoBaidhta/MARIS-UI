// What the reference puts on paper for a map's Print: stubs the native print, clicks Print, shows the page as print media.
//   node tools/_printshot.mjs OUT_DIR
import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const OUT = process.argv[2];
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader-webgl'] });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } }); r.on('dialog', d => d.dismiss());
await r.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', 'MAXADMIN'); await r.evaluate(() => document.querySelector('.lg-go').click());
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
for (const [yard, shop, mode] of [['CY', true, '2d'], ['CY', true, '3d'], ['HY', false, '2d']]) {
  await r.emulateMedia({ media: 'screen' });
  await r.evaluate(([y, s]) => { const rt = Menus.root(); [...WM.list].reverse().forEach(x => { if (x !== rt) WM.close(x); }); s ? Screens.shopMap(rt, y) : Screens.yardMap(rt, y); }, [yard, shop]);
  await r.waitForTimeout(3000);
  await r.evaluate(m => { const t = document.querySelector(`.mvx-view [data-mv-mode="${m}"]`); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); }, mode);
  await r.waitForTimeout(mode === '3d' ? 6000 : 1500);
  await r.emulateMedia({ media: 'print' });
  const info = await r.evaluate(async () => {
    const btn = [...document.querySelectorAll('.mvx-view .mv-acts .mv-b')].find(e => /print/i.test(e.textContent)); btn.click();
    await new Promise(res => setTimeout(res, 800));
    const pr = document.getElementById('print-root');
    return { printed: window.__printed, root: !!pr, head: pr && pr.querySelector('.pr-head')?.textContent, html: pr && pr.innerHTML.length, page: document.getElementById('print-page')?.textContent,
      kids: pr && [...pr.querySelectorAll('.pr-screen > .canvas > *')].slice(0, 6).map(e => e.className || e.tagName), shot: !!(pr && pr.querySelector('.m3d-shot')), shotIn: document.querySelector('.m3d-shot')?.parentElement?.className };
  });
  console.log(yard, shop, mode, JSON.stringify(info));
  await r.screenshot({ path: `${OUT}/ref-${yard}${shop ? '-shop' : ''}-${mode}.png`, fullPage: true });
  await r.evaluate(() => window.dispatchEvent(new Event('afterprint')));
}
await b.close();
