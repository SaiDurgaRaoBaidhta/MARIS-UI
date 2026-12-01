// The reference's redesigned forms (statveh, repair, incd:shop …: a menu entry opens them instead of the old EGL screen)
// carry no EGL widget names, so a page bound by EGL names could not draw them. This gives each redesigned form the names
// of its EGL screen (the code its title starts with), by matching what the user sees:
//   a field / drop-down -> the EGL field with the same caption; a push button -> the one with the same caption;
//   a table -> the one with the most column headings in common; a radio option -> the EGL radio set holding that option
//   (data-w = the set, data-opt = the option's place in it).
// Run after build-screens.mjs.   node tools/name-redesigns.mjs
import fs from 'fs';
const DIR = new URL('../public/screens/', import.meta.url);
const px = v => parseFloat(v) || 0;
const txt = n => typeof n === 'string' ? n : (n.k || []).map(txt).join('');
const norm = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
const flat = body => {               // every element with its place on the screen
  const all = [];
  const walk = (n, ox, oy, parent) => { if (typeof n === 'string') return; const x = ox + px(n.s?.left), y = oy + px(n.s?.top);
    const o = { n, x, y, parent }; all.push(o); (n.k || []).forEach(k => walk(k, x, y, o)); };
  (body || []).forEach(n => walk(n, 0, 0, null));
  return all;
};
const isField = n => (n.t === 'input' && !/checkbox|radio/.test(n.a?.type || '')) || n.t === 'select' || n.t === 'textarea';
const isButton = n => n.t === 'button' || /\bbtn\b/.test(n.c || '');
const isTable = n => /\bk-tbl\b|\btbl\b/.test(n.c || '');
const heads = n => { const out = []; const w = m => { if (typeof m === 'string') return; if (m.t === 'th') out.push(norm(txt(m))); (m.k || []).forEach(w); }; w(n); return out.filter(Boolean); };
/** the caption beside a field: the label left of it on its line, else the one just above it */
function captionOf(all, o) {
  const labels = all.filter(l => /\bk-lbl\b/.test(l.n.c || '') && txt(l.n).trim());
  const left = labels.filter(l => Math.abs(l.y - o.y) < 14 && l.x < o.x && o.x - l.x < 300).sort((a, b) => b.x - a.x)[0];
  const above = labels.filter(l => o.y - l.y > 0 && o.y - l.y < 26 && Math.abs(l.x - o.x) < 60).sort((a, b) => b.y - a.y)[0];
  return norm(txt((left || above || { n: '' }).n));
}
/** a field with no caption beside it: the column heading above it (same column, up to 140px higher) */
function headingOf(all, o) {
  if (px(o.n.s?.width) > 400) return '';            // a wide box (a narrative) has no column heading
  const labels = all.filter(l => /\bk-lbl\b/.test(l.n.c || '') && txt(l.n).trim() && l.y < o.y && o.y - l.y < 140 && (Math.abs(l.x - o.x) < 45 || Math.abs(l.x - (o.x + px(o.n.s?.width) / 2)) < 30));   // left-aligned, or centred over it
  const h = labels.sort((a, b) => (o.y - a.y) - (o.y - b.y))[0];
  return h ? norm(txt(h.n)) : '';
}
/** a caption worded a little differently ("symptom code" / "symptom", "incident no" / "incd no"): the unused EGL caption
 *  sharing the most words (a word may be the other's first letters), at least half of the shorter one's words */
function fuzzy(c, eField, used) {
  const words = t => t.split(' ').filter(Boolean), like = (a, b) => a === b || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)));
  const cw = words(c); let best = null, bestS = 0;
  for (const [cap, wn] of eField) { if (used.has(wn)) continue; const ew = words(cap);
    const s = cw.filter(x => ew.some(y => like(x, y))).length / Math.min(cw.length, ew.length);
    if (s >= .5 && s > bestS) { best = wn; bestS = s; } }
  return best;
}
const files = fs.readdirSync(DIR);
const eglFile = code => files.find(f => f.toLowerCase() === ('egl_' + code + '.json').toLowerCase());
let total = 0, named = 0;
for (const f of files) {
  if (/^(egl|web)_/.test(f)) continue;
  const d = JSON.parse(fs.readFileSync(new URL(f, DIR)));
  const code = (/^\s*([A-Za-z]{2,}[0-9][A-Za-z0-9]*)/.exec(d.title || '') || [])[1];
  const ef = code && eglFile(code); if (!ef || !d.body) continue;
  const e = JSON.parse(fs.readFileSync(new URL(ef, DIR)));
  const E = flat(e.body), R = flat(d.body);
  // the EGL screen's named widgets, by what the user sees
  const eField = new Map(), eButton = new Map(), eTables = [], eOption = new Map(), eBare = [];
  for (const o of E) { const wn = o.n.a?.['data-w']; if (!wn) continue;
    if (isField(o.n)) { const c = captionOf(E, o); if (c && !eField.has(c)) eField.set(c, wn); else if (!c) eBare.push(o); }
    else if (isButton(o.n)) { const c = norm(txt(o.n) || o.n.a?.title || ''); if (c && !eButton.has(c)) eButton.set(c, wn); }
    else if (isTable(o.n)) eTables.push({ wn, h: heads(o.n) });
    else { // a radio set: its options in order
      const opts = []; const w = m => { if (typeof m === 'string') return; if (/\bk-chk\b/.test(m.c || '')) opts.push(norm(txt(m))); (m.k || []).forEach(w); }; w(o.n);
      if (opts.length && JSON.stringify(o.n).includes('"radio"')) opts.forEach((t, i) => { if (t && !eOption.has(t)) eOption.set(t, [wn, i + 1]); });
    }
  }
  const used = new Set(), miss = [], rBare = [], fields = [];
  for (const o of R) {
    const n = o.n; if (n.a?.['data-w']) continue;
    let wn = null, opt = null;
    if (isField(n)) { fields.push(o); continue; }
    else if (isButton(n)) { const c = norm(txt(n) || n.a?.title || ''); wn = eButton.get(c) || null; if (!wn) miss.push('button "' + c + '"'); }
    else if (isTable(n)) { const h = heads(n); const best = eTables.map(t => ({ t, s: t.h.filter(x => h.includes(x)).length })).sort((a, b) => b.s - a.s)[0];
      if (best && best.s >= Math.max(1, Math.ceil(Math.min(h.length, best.t.h.length) / 2))) wn = best.t.wn; else miss.push('table [' + h.slice(0, 3) + ']'); }
    else if (/\bk-chk\b/.test(n.c || '') && JSON.stringify(n).includes('"radio"')) { const hit = eOption.get(norm(txt(n))); if (hit) [wn, opt] = hit; else miss.push('option "' + norm(txt(n)) + '"'); }
    else continue;
    total++;
    if (!wn || (used.has(wn) && !opt)) continue;
    used.add(wn); named++;
    n.a = { ...(n.a || {}), 'data-w': wn, ...(opt ? { 'data-opt': String(opt) } : {}) };
  }
  // fields, in order of how sure the match is: the caption beside it, then the column heading above, then similar wording
  const give = (o, wn) => { used.add(wn); named++; total++; o.n.a = { ...(o.n.a || {}), 'data-w': wn }; };
  let todo = fields;
  for (const pass of [o => eField.get(captionOf(R, o)), o => eField.get(headingOf(R, o)), o => { const c = captionOf(R, o) || headingOf(R, o); return c ? fuzzy(c, eField, used) : null; }]) {
    const next = [];
    for (const o of todo) { const wn = pass(o); if (wn && !used.has(wn)) give(o, wn); else next.push(o); }
    todo = next;
  }
  for (const o of todo) { total++; const c = captionOf(R, o) || headingOf(R, o); if (!c) rBare.push(o); else miss.push('field "' + c + '"'); }
  // fields with no caption beside them: by the column heading above, then (same count left) in reading order
  const free = eBare.filter(x => !used.has(x.n.a['data-w']));
  const byHead = new Map(); free.forEach(x => { const h = headingOf(E, x); if (h) (byHead.get(h) || byHead.set(h, []).get(h)).push(x); });
  const rest = [];
  for (const o of rBare) { const h = headingOf(R, o), list = h && byHead.get(h);
    const hit = list && list.find(x => !used.has(x.n.a['data-w']));
    if (hit) { used.add(hit.n.a['data-w']); named++; o.n.a = { ...(o.n.a || {}), 'data-w': hit.n.a['data-w'] }; } else rest.push(o); }
  const left = free.filter(x => !used.has(x.n.a['data-w']));
  const order = (a, b) => (Math.round(a.y / 10) - Math.round(b.y / 10)) || (a.x - b.x);
  // the one field of the same kind left on both sides (the narrative text box …)
  for (const kind of ['textarea', 'select', 'input']) {
    const r = rest.filter(o => o.n.t === kind && !o.n.a?.['data-w']), l = left.filter(x => x.n.t === kind && !x.n.h && !used.has(x.n.a['data-w']));
    if (r.length === 1 && l.length === 1) { const wn = l[0].n.a['data-w']; used.add(wn); named++; r[0].n.a = { ...(r[0].n.a || {}), 'data-w': wn }; rest.splice(rest.indexOf(r[0]), 1); left.splice(left.indexOf(l[0]), 1); }
  }
  if (rest.length && rest.length === left.length) { rest.sort(order); left.sort(order);
    rest.forEach((o, i) => { const wn = left[i].n.a['data-w']; used.add(wn); named++; o.n.a = { ...(o.n.a || {}), 'data-w': wn }; }); }
  else if (rest.length) miss.push(rest.length + ' uncaptioned field(s) (' + left.length + ' left on the EGL screen)');
  d.namedFrom = e.key;                 // the EGL screen whose names it now carries
  fs.writeFileSync(new URL(f, DIR), JSON.stringify(d));
  console.log(`${d.key.padEnd(14)} <- ${e.key.padEnd(14)} named ${used.size}${miss.length ? '  unmatched: ' + miss.join(', ') : ''}`);
}
console.log('widgets', total, 'named', named);
