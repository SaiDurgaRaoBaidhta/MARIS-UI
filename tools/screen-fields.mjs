// Lists an old screen's widgets as its captured layout has them: every named widget (data-w = the EGL widget name) with its
// kind, the caption next to it, a table's column headings, a drop-down's items, a button's caption and what the EGL wiring
// says it does (open a screen, close, ask, call server programs). For binding a clean page to the layout (BoundScreen).
//   node tools/screen-fields.mjs VHCCS04I [VHCCS05I …]
import fs from 'fs';
const dir = new URL('../public/screens/', import.meta.url);
const px = v => parseFloat(v) || 0;
const txt = n => typeof n === 'string' ? n : (n.k || []).map(txt).join('');
for (const code of process.argv.slice(2)) {
  const f = ['egl_' + code, 'egl_' + code.toUpperCase(), 'mf_' + code].map(x => new URL(x + '.json', dir)).find(u => fs.existsSync(u));
  if (!f) { console.log(`\n${code}: no layout`); continue; }
  const s = JSON.parse(fs.readFileSync(f));
  console.log(`\n=== ${s.key}  "${s.title}"  ${s.cw}x${s.ch}  programs: ${(s.meta?.progs || []).join(' ')}`);
  const all = [];
  const walk = (n, ox, oy, grp) => {
    if (typeof n === 'string') return;
    const x = ox + px(n.s?.left), y = oy + px(n.s?.top);
    const g = /\bk-grp\b/.test(n.c || '') ? txt((n.k || []).find(k => typeof k !== 'string' && /\bk-leg\b/.test(k.c || '')) || '').trim() || grp : grp;
    all.push({ n, x, y, w: px(n.s?.width), h: px(n.s?.height), grp: g });
    (n.k || []).forEach(k => walk(k, x, y, g));
  };
  (s.body || []).forEach(n => walk(n, 0, 0, ''));
  const labels = all.filter(o => /\bk-lbl\b/.test(o.n.c || '') && txt(o.n).trim());
  // the caption left of a field on its line, else the one just above it
  const capOf = o => {
    const left = labels.filter(l => Math.abs(l.y - o.y) < 14 && l.x < o.x && o.x - l.x < 260).sort((a, b) => b.x - a.x)[0];
    const above = labels.filter(l => o.y - l.y > 0 && o.y - l.y < 26 && Math.abs(l.x - o.x) < 60).sort((a, b) => b.y - a.y)[0];
    return txt((left || above || { n: '' }).n).replace(/\s+/g, ' ').trim();
  };
  for (const o of all) {
    const a = o.n.a || {}, wn = a['data-w']; if (!wn) continue;
    const c = o.n.c || '', t = o.n.t;
    let kind = t === 'select' ? 'drop-down' : t === 'textarea' ? 'text area' : t === 'input' ? (a.type === 'checkbox' ? 'check box' : a.type === 'radio' ? 'radio' : a.readonly ? 'field (read-only)' : 'field') : t === 'button' || /\bbtn\b/.test(c) ? 'button' : /\bk-tbl\b|\btbl\b/.test(c) ? 'table' : /\bk-lbl\b/.test(c) ? 'label' : /\bk-chk\b|\bradio/.test(c) ? 'set' : t;
    let extra = '';
    if (kind === 'table') {
      const ths = []; const w = n => { if (typeof n === 'string') return; if (n.t === 'th') ths.push(txt(n).trim()); (n.k || []).forEach(w); }; w(o.n);
      extra = `columns: ${JSON.stringify(ths)}`;
    } else if (kind === 'drop-down') extra = `items: ${JSON.stringify((o.n.o || []).map(x => x[1]).slice(0, 12))}${(o.n.o || []).length > 12 ? '…' : ''}`;
    else if (kind === 'button') { const wi = s.wiring?.[wn]; extra = `"${txt(o.n).trim() || a.title || ''}"` + (wi ? `  wiring: ${JSON.stringify({ to: wi.to, p: wi.p, x: wi.x, it: wi.it, m: wi.m, off: wi.off })}` : ''); }
    else if (kind === 'label') extra = `"${txt(o.n).trim()}"`;
    else if (kind === 'set') { const opts = []; const w = n => { if (typeof n === 'string') return; if (/\bk-chk\b/.test(n.c || '')) opts.push(txt(n).trim()); (n.k || []).forEach(w); }; w(o.n); extra = `options: ${JSON.stringify(opts)}`; }
    if (/field|area|drop|check/.test(kind)) extra = `caption: "${capOf(o)}"` + (a.maxlength ? ` max ${a.maxlength}` : '') + (extra ? '  ' + extra : '') + (a.value ? `  value: "${a.value}"` : '');
    console.log(`${wn.padEnd(26)} ${kind.padEnd(18)} ${o.grp ? `[${o.grp}] ` : ''}${extra}${o.n.h ? '  (hidden)' : ''}`);
  }
  const fieldsMeta = s.meta?.inputs ? Object.keys(s.meta.inputs).length : 0;
  if (fieldsMeta) console.log(`(meta.inputs: ${fieldsMeta} widget definitions from the EGL source)`);
}
