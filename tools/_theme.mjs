// screenshots of reference and React: login and Home, light and dark
import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const OUT = process.argv[2];
const b = await chromium.launch({ channel: 'chrome' });
for (const theme of ['light', 'dark']) {
  const r = await b.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
  r.on('dialog', d => d.dismiss());
  await r.goto(REF); await r.waitForSelector('.lg-go'); await r.waitForTimeout(1500);
  if (theme === 'dark' && (await r.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') await r.click('.wv-theme, #wv-login .lg-theme').catch(() => {});
  await r.screenshot({ path: `${OUT}/ref-login-${theme}.png` });
  await r.selectOption('.lg-user', 'MAXADMIN'); await r.click('.lg-go');
  await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(2000);
  if ((await r.evaluate(() => document.documentElement.dataset.theme)) !== theme) { await r.click('.wv-theme'); await r.waitForTimeout(500); }
  await r.screenshot({ path: `${OUT}/ref-home-${theme}.png` });
  const n = await b.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
  await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user'); await n.waitForTimeout(1000);
  await n.screenshot({ path: `${OUT}/new-login-${theme}.png` });
  await n.fill('#lg-user', 'BRIGHTCO'); await n.fill('#lg-pw', process.env.MARIS_PASSWORD); await n.click('button[type=submit]');
  await n.waitForFunction(() => window.__maris, null, { timeout: 90000 }); await n.waitForTimeout(3000);
  if ((await n.evaluate(() => document.documentElement.dataset.theme)) !== theme) { await n.click('.wv-theme'); await n.waitForTimeout(500); }
  await n.screenshot({ path: `${OUT}/new-home-${theme}.png` });
  await r.close(); await n.close();
}
await b.close();
