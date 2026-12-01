// What an old screen's EGL connections (its <SCREEN>Connections handler, from the middleware's screen bundle) say, in short:
// which record field each widget shows, what fills each list / table, what every button and event runs, opens or closes,
// and what enables / disables widgets. For binding a clean page to the layout and checking its API against the old screen.
//   node tools/egl-connections.mjs VHCCS06I [more codes]
import fs from 'fs';
const BUNDLE = new URL('../../maris-middleware/src/main/resources/egl-screens/', import.meta.url);
const screens = JSON.parse(fs.readFileSync(new URL('screens.json', BUNDLE)));
const fnDir = new URL('functions/', BUNDLE);
const id = x => x && typeof x === 'object' && 'id' in x ? String(x.id) : JSON.stringify(x);
const short = s => s.replace(/^screen\./, '').replace(/__reference$/, '()').replace(/^(VH|MR|AF)[A-Z0-9_-]+?_-_.*$/, '<window>');
const args = ps => (Array.isArray(ps) ? ps : ps ? [ps] : []).map(p => p.call === 'cm.createConstantParameter' ? `${p.args[0]}=${JSON.stringify(p.args[1])}` : p.call === 'cm.createAttributeParameter' ? `${p.args[0]}=${id(p.args[1])}.${p.args[2]}` : JSON.stringify(p)).join(', ');
// statement group -> the server programs it calls (call "Package.PROGRAM"(…) in its EGL body), from the bundle's function files
const programsOf = (() => {
  const map = {};
  if (fs.existsSync(fnDir)) for (const f of fs.readdirSync(fnDir)) {
    const t = fs.readFileSync(new URL(f, fnDir), 'utf8');
    for (const m of t.matchAll(/^\s*Function\s+([A-Za-z0-9_-]+)\s*\(([\s\S]*?)^end\b/gm)) {
      const calls = [...new Set([...m[2].matchAll(/\bcall\s+"(?:[A-Za-z0-9_]+\.)?([A-Za-z0-9_-]+)"/g)].map(x => x[1]))];
      if (calls.length) map[m[1]] = calls;
    }
  }
  return name => map[name] || [];
})();
for (const raw of process.argv.slice(2)) {
  const code = Object.keys(screens).find(k => k.toUpperCase() === raw.toUpperCase());
  if (!code) { console.log(`\n${raw}: not in the screen bundle`); continue; }
  const s = screens[code];
  console.log(`\n=== ${code}  (${s.handler}, package ${s.pkg})`);
  const shows = [], fills = [], events = [], toggles = [], other = [];
  s.connections.forEach((c, i) => {
    const [a, b, d, e, ps] = c.a || [];
    const A = short(id(a)), D = short(id(d));
    if (c.m === 'connectAttributes' || c.m === 'connectReadOnlyAttributeToAttribute') {
      if (/^screen\./.test(id(d)) || /^screen\./.test(id(a))) {
        const [w, wAttr, rec, recAttr] = /^screen\./.test(id(d)) ? [D, e, A, b] : [A, b, D, e];
        shows.push(`${w}.${wAttr} <-> ${rec}.${String(recAttr).replace(/ data$/, '')}${c.m.startsWith('connectReadOnly') ? ' (read only)' : ''}`);
      } else other.push(`#${i} ${A}.${b} <-> ${D}.${e}`);
    } else if (c.m === 'connectConnectionToAction') fills.push(`#${a} result -> ${D}.${e}`);
    else if (/^connectEventToAction/.test(c.m)) {
      const line = `${A} ${b} -> ${D}${e && e !== 'execute' ? '.' + e : ''}${ps ? `(${args(ps)})` : ''}`;
      if (/^(enable|enabled|disable|show|hide|setFocus)$/.test(e)) toggles.push(line); else events.push(`#${i} ${line}`);
    } else if (c.m === 'promoteAttribute') other.push(`promote ${A}.${b} as ${e}`);
    else other.push(`#${i} ${c.m} ${JSON.stringify(c.a).slice(0, 160)}`);
  });
  const camel = n => n.toLowerCase().replace(/[-_]+([a-z0-9])/g, (_, c) => c.toUpperCase());
  for (const [wn, w] of Object.entries(s.widgets || {})) if (w.type === 'HptContainerDetailsView') {
    const cols = (w.props.children || []).map(c => s.widgets[c.id]?.props).filter(Boolean);
    console.log(`-- table ${wn}: column heading = record attribute (JSON key)`);
    cols.forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)}. ${JSON.stringify(c.heading ?? '')} = ${c.attributeName} (${camel(String(c.attributeName || ''))})`));
  }
  console.log('-- widgets show / edit record fields:'); shows.forEach(x => console.log('  ' + x));
  if (fills.length) { console.log('-- lists / tables filled by:'); fills.forEach(x => console.log('  ' + x)); }
  console.log('-- events (buttons, opening, selection):'); events.forEach(x => console.log('  ' + x));
  if (toggles.length) { console.log('-- enable / disable / focus:'); toggles.forEach(x => console.log('  ' + x)); }
  const groups = [...new Set(s.connections.flatMap(c => (c.a || []).map(id)).filter(x => /__reference$/.test(x)).map(x => x.replace(/__reference$/, '')))];
  if (groups.length) { console.log('-- statement groups run:'); groups.forEach(g => console.log(`  ${g}${programsOf(g).length ? '  calls ' + programsOf(g).join(' ') : ''}`)); }
  if (other.length) { console.log('-- other:'); other.slice(0, 40).forEach(x => console.log('  ' + x)); }
}
