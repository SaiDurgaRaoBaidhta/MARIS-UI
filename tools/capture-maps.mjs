// Captures the reference's yard and shop map drawings into src/features/yard-maps/data/maps/<YARD>[-shop].json: the map
// canvas as the reference's map view draws it in 2D (its SVG track art, track tags, captions, legend and car boxes, with their
// exact places, sizes and fitted fonts), and the crop / fit it is shown with. The header data the React map keeps from the
// existing file (acts, links, exit, legend) is left as it is unless the file is new.
//   node tools/capture-maps.mjs OUT_DIR [user]        (user: the sign-on group the reference opens the maps for; default MAXADMIN)
import { chromium } from 'playwright-core';
import fs from 'fs';
import { REF } from './_ref.mjs';
const [, , OUT, USER = 'MAXADMIN'] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on('dialog', d => d.dismiss());
await p.goto(REF); await p.waitForSelector('.lg-go'); await p.selectOption('.lg-user', USER); await p.click('.lg-go');
await p.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0, null, { timeout: 30000 }); await p.waitForTimeout(1500);
const list = await p.evaluate(() => [...Object.keys(MAPS).map(y => [y, false]), ...Object.keys(SHOPS).map(y => [y, true])]);
for (const [yard, shop] of list) {
  const d = await p.evaluate(async ([yard, shop]) => {
    const root = Menus.root(); [...WM.list].reverse().forEach(x => { if (x !== root && WM.list.includes(x)) WM.close(x); });
    shop ? Screens.shopMap(root, yard) : Screens.yardMap(root, yard);
    await new Promise(r => setTimeout(r, 3500));
    // 2D: the map view's flat drawing
    const two = document.querySelector('.mvx-view [data-mv-mode="2d"]'); if (two && two.getAttribute('aria-pressed') !== 'true') { two.click(); await new Promise(r => setTimeout(r, 1200)); }
    const cv = document.querySelector('.mvx-view .bxroot .canvas'); if (!cv) return null;
    const ser = e => {
      if (e.tagName.toLowerCase() === 'svg') return { svg: e.outerHTML };
      const o = { tag: e.tagName.toLowerCase() };
      if (e.className && typeof e.className === 'string') o.cls = e.className;
      const st = e.getAttribute('style'); if (st) o.style = st;
      if (e.innerHTML) o.html = e.innerHTML;
      const data = { ...e.dataset }; if (Object.keys(data).length) o.data = data;
      if (e.classList.contains('cell')) o.cell = true;
      if (e.title) o.title = e.title;
      return o;
    };
    const card = cv.closest('.mv'), ttl = card && card.querySelector('.mv-ttl b');
    return {
      title: ttl ? ttl.childNodes[0].textContent.trim() : '', code: (card && card.querySelector('.mv-code') || {}).textContent || '',
      kind: (card && card.querySelector('.mv-ttl small') || {}).textContent || '',
      canvasClass: cv.className, canvasStyle: cv.getAttribute('style') || '',
      mvwinStyle: (cv.closest('.mvwin') || cv.parentElement).getAttribute('style') || '', bxStyle: (cv.closest('.bxroot') || {}).getAttribute?.('style') || '',
      els: [...cv.children].map(ser),
    };
  }, [yard, shop]);
  if (!d) { console.log('no canvas', yard, shop); continue; }
  const f = `${OUT}/${yard}${shop ? '-shop' : ''}.json`;
  const old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {};
  const keep = ['acts', 'links', 'exit', 'legend', 'legendHead', 'title', 'code', 'kind', 'canvasClass'];
  const out = { ...d, ...Object.fromEntries(keep.filter(k => k in old).map(k => [k, old[k]])) };
  out.els = d.els; out.canvasStyle = d.canvasStyle; out.mvwinStyle = d.mvwinStyle; out.bxStyle = d.bxStyle;
  fs.writeFileSync(f, JSON.stringify(out));
  console.log(yard, shop ? 'shop' : 'yard', 'els', d.els.length, d.canvasClass, (JSON.stringify(d).length / 1024).toFixed(0) + ' KB');
}
await b.close();
