import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' }); const n = await b.newPage({ viewport: { width: 1440, height: 900 } });
n.on('console', m => console.log('console', m.type(), m.text().slice(0, 150)));
await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user, .taskbar');
console.log('login?', await n.locator('#lg-user').count(), 'env', !!process.env.MARIS_USER);
await n.fill('#lg-user', process.env.MARIS_USER || ''); await n.fill('#lg-pw', process.env.MARIS_PASSWORD || ''); await n.click('button[type=submit]');
await n.waitForFunction(() => window.__maris, null, { timeout: 60000 }).catch(e => console.log("timeout")); await n.screenshot({ path: process.argv[2] });
console.log('maris', await n.evaluate(() => !!window.__maris));
await b.close();
