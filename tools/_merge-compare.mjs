// Scores every <key>.ref.png / <key>.new.png pair found in the given compare folders (same rule as compare-screens.mjs:
// best of the 1px shifts, against the screen's content) and writes one report.  node tools/_merge-compare.mjs OUT.json DIR…
import fs from 'fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
const [, , OUT, ...dirs] = process.argv;
const rows = new Map();
for (const dir of dirs) for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  const m = /^(.*)\.ref\.png$/.exec(f); if (!m || !fs.existsSync(`${dir}/${m[1]}.new.png`)) continue;
  const A = PNG.sync.read(fs.readFileSync(`${dir}/${f}`)), B = PNG.sync.read(fs.readFileSync(`${dir}/${m[1]}.new.png`));
  const w = Math.max(A.width, B.width), h = Math.max(A.height, B.height);
  const pad = P => { const o = new PNG({ width: w, height: h }); o.data.fill(255); PNG.bitblt(P, o, 0, 0, P.width, P.height, 0, 0); return o; };
  const shift = (P, dx, dy) => { const o = new PNG({ width: w, height: h }); o.data.fill(255); PNG.bitblt(P, o, Math.max(0, -dx), Math.max(0, -dy), P.width - Math.abs(dx), P.height - Math.abs(dy), Math.max(0, dx), Math.max(0, dy)); return o; };
  const a = pad(A); let best = Infinity;
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) best = Math.min(best, pixelmatch(a.data, shift(B, dx, dy).data, null, w, h, { threshold: 0.2 }));
  const bg = new PNG({ width: w, height: h }); for (let i = 0; i < bg.data.length; i += 4) { bg.data[i] = a.data[0]; bg.data[i + 1] = a.data[1]; bg.data[i + 2] = a.data[2]; bg.data[i + 3] = 255; }
  const ink = Math.max(1, pixelmatch(a.data, bg.data, null, w, h, { threshold: 0.3 }));
  rows.set(m[1], { key: m[1], dir, ratio: +(best / ink).toFixed(4), ref: [A.width, A.height], new: [B.width, B.height] });
}
const list = [...rows.values()].sort((x, y) => y.ratio - x.ratio);
fs.writeFileSync(OUT, JSON.stringify(list, null, 1));
console.log('screens', list.length, 'over 15%:', list.filter(x => x.ratio > .15).length, 'over 5%:', list.filter(x => x.ratio > .05).length, 'over 2%:', list.filter(x => x.ratio > .02).length);
