// opens every screen in the React app and lists fields / table cells still showing ISO dates (yyyy-MM-dd)
import { chromium } from 'playwright-core';
import fs from 'fs';
const keys = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean);
const b = await chromium.launch({ channel: 'chrome' });
const n = await b.newPage({ viewport: { width: 1440, height: 900 } });
const signIn = async () => { await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user, .taskbar');
  if (await n.locator('#lg-user').count()) { await n.fill('#lg-user', 'BRIGHTCO'); await n.fill('#lg-pw', 'MARIS1'); await n.click('button[type=submit]'); }
  await n.waitForFunction(() => window.__maris, null, { timeout: 90000 }); };
await signIn();
for (const key of keys) {
  if (!(await n.evaluate(() => !!window.__maris).catch(() => false))) await signIn();   // a dev-server reload signs the page out
  await n.evaluate(k => window.__maris.go({ kind: 'screen', key: k, label: k }), key).catch(() => null);
  await n.waitForSelector('.frame .canvas', { timeout: 15000 }).catch(() => null);
  await n.waitForTimeout(800);
  await n.waitForFunction(() => !document.querySelector('.wv-busy'), null, { timeout: 20000 }).catch(() => null);
  const hits = await n.evaluate(() => {
    const out = [];
    document.querySelectorAll('.frame input, .frame textarea').forEach(e => { if (/\b\d{4}-\d{2}-\d{2}\b/.test(e.value)) out.push((e.getAttribute('name') || '?') + '=' + e.value.slice(0, 20)); });
    document.querySelectorAll('.frame td').forEach(e => { if (/^\s*\d{4}-\d{2}-\d{2}\s*$/.test(e.textContent)) out.push('td=' + e.textContent.trim()); });
    return [...new Set(out)].slice(0, 6);
  });
  if (hits.length) console.log(key, hits.join(' | '));
}
console.log('done', keys.length);
await b.close();
