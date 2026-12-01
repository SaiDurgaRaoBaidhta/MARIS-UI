import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
for (const u of ['TRBLDESK', 'MAXADMIN']) {
  await p.goto(REF); await p.waitForSelector('.lg-go'); await p.selectOption('.lg-user', u); await p.evaluate(() => document.querySelector('.lg-go').click());
  for (const t of [1, 3, 6, 10]) { await p.waitForTimeout(t === 1 ? 1000 : 2000); console.log(u, t + 's', await p.evaluate(() => document.querySelectorAll('.sd-sec').length)); }
}
await b.close();
