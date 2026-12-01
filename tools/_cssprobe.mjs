import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage();
const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 200)); });
await p.goto('http://localhost:5173'); await p.waitForTimeout(2500);
console.log(await p.evaluate(() => {
  const out = [];
  for (const sh of document.styleSheets) { let n = 0, tb = 0, lay = []; const walk = l => { for (const r of l) { n++; if (r.cssText && r.cssText.startsWith('.taskbar')) tb++; if (r.constructor.name === 'CSSLayerBlockRule') lay.push(r.name + ':' + r.cssRules.length); if (r.cssRules) walk(r.cssRules); } };
    try { walk(sh.cssRules); } catch (e) {} out.push((sh.href || sh.ownerNode?.dataset?.viteDevId || 'inline').slice(-60) + ' rules=' + n + ' taskbar=' + tb + ' layers=' + lay.join(',')); }
  return out.join('\n');
}));
console.log(errs.slice(0, 10).join('\n'));
await b.close();
