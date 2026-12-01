// The React app's map Print in a browser: signs on, opens a shop / yard map from the search box, stubs the native print,
// clicks Print and shows the page as print media.   MARIS_USER=.. MARIS_PASSWORD=.. node tools/_printapp.mjs OUT_DIR
import { chromium } from 'playwright-core';
const OUT = process.argv[2], BASE = process.env.BASE || 'http://localhost:5173';
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader-webgl'] });
const n = await b.newPage({ viewport: { width: 1440, height: 900 } }); n.on('dialog', d => d.dismiss());
await n.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; window.__url = location.href; }; });
await n.goto(BASE); await n.waitForSelector('#lg-user, .taskbar');
if (await n.locator('#lg-user').count()) { await n.fill('#lg-user', process.env.MARIS_USER || ''); await n.fill('#lg-pw', process.env.MARIS_PASSWORD || ''); await n.click('button[type=submit]'); }
await n.waitForSelector('.taskbar', { timeout: 60000 }); await n.waitForTimeout(3000);
for (const [q, mode] of [['Concord Shop', '2d'], ['Concord Shop', '3d'], ['Hayward Yard', '2d']]) {
  await n.emulateMedia({ media: 'screen' });
  await n.evaluate(m => localStorage.setItem('maris.mv.map3d', m), mode);
  await n.fill('.tb-search input', q); await n.waitForTimeout(600); await n.keyboard.press('Enter');
  await n.waitForSelector('.ym-scope .mv-hd .mv-acts', { timeout: 60000 }); await n.waitForTimeout(mode === '3d' ? 6000 : 3000);
  const before = await n.evaluate(() => document.querySelector('.mv-ttl')?.textContent);
  await n.emulateMedia({ media: 'print' });
  const info = await n.evaluate(async () => {
    const btn = [...document.querySelectorAll('.ym-scope .mv-acts .mv-b')].find(e => /print/i.test(e.textContent)); btn.click();
    await new Promise(res => setTimeout(res, 800));
    const pr = document.getElementById('print-root');
    return { printed: window.__printed, root: !!pr, head: pr?.querySelector('.pr-head')?.textContent, cells: pr?.querySelectorAll('.cell').length, page: document.getElementById('print-page')?.textContent, ttl: document.querySelector('.mv-ttl')?.textContent };
  });
  console.log(q, mode, 'before', before, JSON.stringify(info));
  await n.screenshot({ path: `${OUT}/app-${q.replace(/\s/g, '-')}-${mode}.png`, fullPage: true });
  await n.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await n.emulateMedia({ media: 'screen' });
  console.log('after print: root gone', await n.evaluate(() => !document.getElementById('print-root') && !document.body.classList.contains('printing')));
  await n.keyboard.press('Escape');
}
await b.close();
