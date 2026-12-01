import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' });
for (const scheme of ['light', 'dark']) {
  const n = await b.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
  await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user'); await n.waitForTimeout(2500);
  console.log(scheme, await n.evaluate(() => { const r = document.getElementById('root'); const f = r.firstElementChild; const cs = f && getComputedStyle(f);
    return JSON.stringify({ body: document.body.className, html: document.documentElement.dataset.theme, root: r.getBoundingClientRect().height, first: f && f.tagName + '.' + f.className.slice(0, 60), vis: cs && cs.visibility, op: cs && cs.opacity, disp: cs && cs.display }); }));
  await n.screenshot({ path: `${process.argv[2]}/new-login-${scheme}.png` });
}
await b.close();
