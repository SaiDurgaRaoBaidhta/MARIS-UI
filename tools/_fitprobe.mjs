import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
const code = process.argv[2] || 'VHCCS04I';
const probe = () => {
  const cv = [...document.querySelectorAll('.frame .canvas')].filter(c => c.offsetWidth).at(-1), win = cv.closest('.win');
  const cr = cv.getBoundingClientRect(), dkE = document.getElementById('desk'), dk = dkE.getBoundingClientRect();
  let l = 1e9, r = -1e9;
  cv.querySelectorAll('input, select, textarea, button, .btn, span, div, label, td, th').forEach(e => { const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) return;
    if (!/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.tagName) && !e.classList.contains('btn') && ![...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim())) return;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return; l = Math.min(l, q.left); r = Math.max(r, q.right); });
  return JSON.stringify({ cv: [cr.left, cr.width, cv.offsetWidth, cv.clientWidth].map(Math.round), desk: [dk.left, dk.right, getComputedStyle(dkE).paddingLeft].map(x => typeof x === 'number' ? Math.round(x) : x), lr: [l, r].map(Math.round),
    win: win.getAttribute('style'), kids: [...cv.children].slice(0, 2).map(k => k.className + ':' + (k.style.translate || '-')), frame: Math.round(cv.closest('.frame').getBoundingClientRect().left) });
};
const b = await chromium.launch({ channel: 'chrome' });
const r = await b.newPage({ viewport: { width: 1440, height: 900 } }); r.on('dialog', d => d.dismiss());
await r.goto(REF); await r.waitForSelector('.lg-go'); await r.selectOption('.lg-user', 'MAXADMIN'); await r.click('.lg-go');
await r.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0); await r.waitForTimeout(1500);
await r.evaluate(c => EglScreens.open(Menus.root(), c), code); await r.waitForTimeout(3000);
console.log('REF', await r.evaluate(probe));
const n = await b.newPage({ viewport: { width: 1440, height: 900 } });
await n.goto('http://localhost:5173'); await n.waitForSelector('#lg-user'); await n.fill('#lg-user', 'BRIGHTCO'); await n.fill('#lg-pw', 'MARIS1'); await n.click('button[type=submit]');
await n.waitForFunction(() => window.__maris, null, { timeout: 90000 });
await n.evaluate(c => window.__maris.go({ kind: 'screen', key: 'egl:' + c, label: c }), code); await n.waitForSelector('.frame .canvas'); await n.waitForTimeout(4000);
console.log('NEW', await n.evaluate(probe));
await b.close();
