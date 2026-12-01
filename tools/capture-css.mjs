// Collects the reference UI's own CSS that the React app needs: every rule that matches something in the page in at least
// one of the states visited (sign on, Home, every application menu, every captured screen, a toast), in light and dark
// theme and with the side bar expanded and collapsed. Rules keep their order (the cascade depends on it).
//   node tools/capture-css.mjs SCREENS_DIR OUT.css [FRAMES.json]
// SCREENS_DIR: the captured screens (tools/capture-screens.mjs output) whose keys are opened one by one.
// FRAMES.json: for every screen, how the reference sized its window after its layout passes (zoom, the window's and the
// canvas's inline style, the page width it was laid out for), so the React page can show it the same way.
import { chromium } from 'playwright-core';
import { REF } from './_ref.mjs';
import fs from 'fs';
const [, , SCREENS, OUT, FRAMES] = process.argv;
const frames = {};
const frameOf = () => p.evaluate(() => {
  const w = WM.list.filter(x => !x.frame.classList.contains('nav-hidden') && !x.win.classList.contains('minimized')).sort((a, b) => +b.frame.style.zIndex - +a.frame.style.zIndex)[0];
  if (!w || w === Menus.root()) return null;
  return { key: w.key, zoom: w.zoom || 1, win: w.win.getAttribute('style') || '', cv: w.cv.getAttribute('style') || '', frame: w.frame.getAttribute('style') || '',
    cls: w.win.className, deskW: WM.desk().clientWidth, winW: w.win.offsetWidth, top: Math.round(w.frame.getBoundingClientRect().top) };
});
const keys = fs.readdirSync(SCREENS).map(f => JSON.parse(fs.readFileSync(SCREENS + '/' + f)).key);
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on('dialog', d => d.dismiss());

const COLLECTOR = () => {
  // pseudo-classes / elements that depend on interaction or are not elements: dropped before testing a selector
  const DYN = /::?(hover|focus-within|focus-visible|focus|active|visited|link|before|after|placeholder|selection|first-line|first-letter|marker|backdrop|file-selector-button|-webkit-[a-z-]+|-moz-[a-z-]+)(?![\w-])(\([^()]*\))?/g;
  const split = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()).filter(Boolean); };
  const strip = sel => { let s = sel.replace(DYN, '').trim(); if (!s || /[>+~]\s*$/.test(s)) s += '*'; return s; };
  const all = [];          // every style rule, with an id
  const index = (list, path) => [...list].forEach((r, i) => {
    const id = path + '.' + i;
    if (r instanceof CSSStyleRule) all.push({ id, r, sels: split(r.selectorText).map(strip) });
    else if (r.cssRules) index(r.cssRules, id);
  });
  [...document.styleSheets].forEach((sh, i) => { try { index(sh.cssRules, 's' + i); } catch (e) { /* cross-origin (Google Fonts) */ } });
  const used = new Set();
  window.__cssMark = () => {
    const html = document.documentElement, body = document.body;
    const theme = html.getAttribute('data-theme'), mini = body.classList.contains('wv-mini');
    for (const t of ['light', 'dark']) for (const m of [false, true]) {
      if (t === 'dark') html.setAttribute('data-theme', 'dark'); else html.removeAttribute('data-theme');
      body.classList.toggle('wv-mini', m);
      for (const x of all) { if (used.has(x.id)) continue;
        for (const s of x.sels) { let hit; try { hit = !!document.querySelector(s); } catch (e) { hit = true; } if (hit) { used.add(x.id); break; } } }
    }
    if (theme == null) html.removeAttribute('data-theme'); else html.setAttribute('data-theme', theme);
    body.classList.toggle('wv-mini', mini);
    return used.size;
  };
  // the used rules as CSS text, in sheet order; at-rules keep only their used children; font faces and keyframes are kept
  window.__cssOut = () => {
    const emit = (list, path) => [...list].map((r, i) => {
      const id = path + '.' + i;
      if (r instanceof CSSStyleRule) return used.has(id) ? r.cssText : '';
      if (r instanceof CSSKeyframesRule) return r.cssText;
      if (r instanceof CSSFontFaceRule) return "";   // the app serves its fonts itself (Roboto: public/fonts)
      if (r.cssRules) {
        const inner = emit(r.cssRules, id).filter(Boolean);
        if (!inner.length) return '';
        const head = r instanceof CSSMediaRule ? '@media ' + r.conditionText : r instanceof CSSSupportsRule ? '@supports ' + r.conditionText : r.cssText.slice(0, r.cssText.indexOf('{')).trim();
        return head + ' {\n' + inner.join('\n') + '\n}';
      }
      return '';
    }).filter(Boolean);
    const out = [];
    [...document.styleSheets].forEach((sh, i) => { try { const t = emit(sh.cssRules, 's' + i); if (t.length) out.push('/* ' + (sh.ownerNode && sh.ownerNode.id || 'sheet ' + i) + ' */\n' + t.join('\n')); } catch (e) { /* cross-origin */ } });
    return { css: out.join('\n\n'), used: used.size, total: all.length };
  };
};

await p.goto(REF); await p.waitForSelector('.lg-go'); await p.waitForTimeout(1500);
await p.evaluate(COLLECTOR);
console.log('sign on', await p.evaluate(() => __cssMark()));
await p.selectOption('.lg-user', 'MAXADMIN'); await p.evaluate(() => document.querySelector('.lg-go').click());
await p.waitForFunction(() => document.querySelectorAll('.sd-sec').length > 0, null, { timeout: 30000 }); await p.waitForTimeout(1500);
console.log('home', await p.evaluate(() => { toast('Saved.'); return __cssMark(); }));
await p.evaluate(() => { toast('Select a car first.'); __cssMark(); });

const home = () => p.evaluate(() => { const r = Menus.root(); [...WM.list].reverse().forEach(x => { if (x !== r && WM.list.includes(x)) WM.close(x); }); });
// every application in the side bar (its menu page), opened and expanded
const nsec = await p.evaluate(() => document.querySelectorAll('.sd-sec').length);
for (let i = 0; i < nsec; i++) {
  await home();
  await p.evaluate(i => { const s = document.querySelectorAll('.sd-sec')[i]; s.querySelector('.sd-row').click(); s.classList.add('open'); }, i);
  await p.waitForTimeout(500); await p.evaluate(() => __cssMark());
}
console.log('menus', await p.evaluate(() => __cssMark()));
const WEB = { 'web:print': 'Web.marisPrint(r)', 'web:cf': 'Web.coldFusion(r)', 'web:nogo': 'Web.nogo(r)', 'web:train': 'Web.trainSummary(r)', 'web:avail': 'Web.availability(r)',
  'web:wdms': 'Web.wdms(r)', 'web:clean': 'Web.carCleaner(r, "CY")', 'web:move': 'Web.carMove(r, "CY")', 'web:inv': 'Web.inventory(r, "CY")', screenindex: 'Screens.screenIndex(r)' };
let n = 0;
for (const key of keys) {
  const call = WEB[key] || (key.startsWith('egl:') ? `EglScreens.open(r, ${JSON.stringify(key.slice(4))})` : null);
  if (!call) continue;
  await home();
  const ok = await p.evaluate(call => { try { const r = Menus.root(); new Function('r', call)(r); return true; } catch (e) { return false; } }, call);
  if (!ok) continue;
  await p.waitForTimeout(1700);
  const fr = await frameOf(); if (fr) frames[fr.key] = fr;
  await p.evaluate(() => __cssMark()); n++;
  if (n % 25 === 0) console.log('screens', n, await p.evaluate(() => __cssMark()));
}
// the hand-made screens only open from their menu item
const menus = JSON.parse(fs.readFileSync(SCREENS + '/../menus.json'));
for (const [si, s] of menus.sections.entries()) for (const g of s.groups || []) for (const it of g.list) {
  if (!it.key || /^(egl|web):/.test(it.key)) continue;
  await home();
  await p.evaluate(([si, i]) => { const a = document.querySelectorAll('.sd-sec')[si]?.querySelector(`.sd-it[data-i="${i}"]`); if (a) a.click(); }, [si, it.i]);
  await p.waitForTimeout(1700); const fr = await frameOf(); if (fr && !frames[fr.key]) frames[fr.key] = fr;
  await p.evaluate(() => __cssMark()); n++;
}
console.log('screens', n);
const r = await p.evaluate(() => __cssOut());
fs.writeFileSync(OUT, '/* The reference UI\'s own CSS (MARIS-UPDATED_WEB), only the rules the app uses. Generated by tools/capture-css.mjs: do not edit. */\n' + r.css + '\n');
if (FRAMES) fs.writeFileSync(FRAMES, JSON.stringify(frames));
console.log('frames', Object.keys(frames).length);
console.log('rules used', r.used, 'of', r.total, '->', OUT, (r.css.length / 1024).toFixed(0) + ' KB');
await b.close();
