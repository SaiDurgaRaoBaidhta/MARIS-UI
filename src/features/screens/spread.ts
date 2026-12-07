/* The reference's page spread (WM.scale → spread / __mStretch): a screen is drawn at its own zoom (the words keep their size)
 * and, when the page is wider than the screen, its cards and gaps stretch sideways until the cards run from the heading's left
 * edge to the Back / zoom buttons' right edge. Every placed item moves in proportion; cards, tables and long fields also grow;
 * a field's caption stays beside its field at the same gap (or centred above it). Ported from the reference's stretch(),
 * fieldOf() and anchorOf(), so a screen comes out the size the reference shows it at. */

type Orig = { left: string; top: string; width: string; height: string; l: number; t: number; wd: number; ht: number; ow: number; oh: number; a: "l" | "r" | "c" };
type Fld = { e: HTMLElement; side: "l" | "t"; gap: number; dx: number; dy: number };
const orig = new WeakMap<HTMLElement, Orig>();
const fld = new WeakMap<HTMLElement, Fld | null>();
const sq = new WeakMap<HTMLElement, { q: HTMLElement; gap: number }>();

const GROWS = ".k-grp, .group, .k-tbl, .statusbar, .sep, textarea, .grid-frame";
const TALL = ".k-grp, .group, .k-tbl, textarea, .grid-frame";

/** the field a caption names: the one just right of it on its line, or the one just under it */
function fieldOf(l: HTMLElement): Fld | null {
  if (sq.has(l) || l.closest(".k-chk") || !l.parentElement) return null;
  const tr = l.style.transform || "", w0 = l.offsetWidth, h0 = l.offsetHeight;
  const L = l.offsetLeft - (/-100%/.test(tr) ? w0 : /-50%/.test(tr) ? w0 / 2 : 0), R = L + w0, T = l.offsetTop, M = T + h0 / 2;
  const fs = ([...l.parentElement.children] as HTMLElement[]).filter(o => o.offsetWidth && o.matches("input.k-inp, select.k-sel, textarea.k-inp"));
  let best: Fld | null = null, bd = 1e9;
  fs.forEach(f => {
    const fm = f.offsetTop + Math.min(f.offsetHeight, 32) / 2, gap = f.offsetLeft - R;
    if (gap >= -2 && gap <= 40 && Math.abs(fm - M) <= 12 && gap < bd) { bd = gap; best = { e: f, side: "l", gap, dx: 0, dy: T - f.offsetTop }; }
  });
  if (best) return best;
  fs.forEach(f => {
    const gap = f.offsetTop - (T + h0), dx = (L + R) / 2 - (f.offsetLeft + f.offsetWidth / 2);
    if (gap >= -2 && gap <= 30 && Math.abs(dx) <= Math.max(20, f.offsetWidth / 2) && L >= f.offsetLeft - 40 && gap + Math.abs(dx) < bd) { bd = gap + Math.abs(dx); best = { e: f, side: "t", gap, dx, dy: T - f.offsetTop }; }
  });
  return best;
}

/** which edge an item keeps when the screen is stretched: l (left), r (right) or c (centre) */
function anchorOf(e: HTMLElement, l: number, w0: number): "l" | "r" | "c" {
  if (e.matches(".mi, .ms, .sq3d, .k-chk, .ln, .st-new")) return "l";
  const sib = ([...(e.parentElement?.children ?? [])] as HTMLElement[]).filter(o => o !== e && o.offsetWidth);
  if (e.matches(".k-lbl")) {
    const s = sib.find(o => o.matches(".sq3d") && Math.abs((o.offsetTop + o.offsetHeight / 2) - (e.offsetTop + e.offsetHeight / 2)) < 10
      && e.offsetLeft - (o.offsetLeft + o.offsetWidth) >= -2 && e.offsetLeft - (o.offsetLeft + o.offsetWidth) <= 14);
    if (s) sq.set(e, { q: s, gap: e.offsetLeft - (s.offsetLeft + s.offsetWidth) });
    return "l";
  }
  if (e.matches(".btn")) {
    const growers = sib.filter(o => o.matches(".k-grp, .group, .k-tbl, .statusbar"));
    if (growers.some(g => Math.abs(g.offsetLeft + g.offsetWidth - (l + w0)) <= 4)) return "r";
    if (growers.some(g => Math.abs(g.offsetLeft - l) <= 4)) return "l";
  }
  return "c";
}

/** Buttons in one evenly spaced row that stands inside the cards keep their distance from the cards' left and right edges and share the
 *  stretched card width between them, so the row runs from the same left edge to the same right edge as the cards at every width (moving
 *  each button by its centre made the row's margins grow or shrink with the stretch and pushed the last button past the card edge). */
function rowsOfButtons(all: HTMLElement[], sx: number) {
  const done = new Set<HTMLElement>();
  all.forEach(b => {
    if (done.has(b) || !b.matches(".btn") || !orig.has(b)) return;
    const sibs = [...(b.parentElement?.children ?? [])] as HTMLElement[], o = orig.get(b)!;
    const row = sibs.filter(x => x.matches(".btn") && orig.has(x) && x.offsetWidth && Math.abs(orig.get(x)!.t - o.t) <= 2).sort((p, q) => orig.get(p)!.l - orig.get(q)!.l);
    row.forEach(x => done.add(x));
    const cards = sibs.filter(g => g.matches(".k-grp, .group, .k-tbl, .statusbar") && orig.has(g) && g.offsetWidth && orig.get(g)!.wd);
    if (row.length < 2 || !cards.length) return;
    const first = orig.get(row[0])!, last = orig.get(row[row.length - 1])!;
    const cL = Math.min(...cards.map(g => orig.get(g)!.l)), cR = Math.max(...cards.map(g => orig.get(g)!.l + orig.get(g)!.wd));
    const ml = first.l - cL, mr = cR - (last.l + last.ow);
    const gaps = row.slice(1).map((x, i) => orig.get(x)!.l - (orig.get(row[i])!.l + orig.get(row[i])!.ow));
    if (ml < 0 || mr < 0 || Math.max(...gaps) - Math.min(...gaps) > 2) return;     // outside the cards, or not an even row: moves as it did
    const nL = Math.round(cL * sx), nR = Math.max(...cards.map(g => Math.round(orig.get(g)!.l * sx) + Math.round(orig.get(g)!.wd * sx)));
    const free = (nR - mr) - (nL + ml) - row.reduce((a, x) => a + orig.get(x)!.ow, 0), gap = free / (row.length - 1);
    if (gap < 2) return;                                                             // too narrow to keep a gap: moves as it did
    let x = nL + ml;
    row.forEach(r => { r.style.left = Math.round(x) + "px"; x += orig.get(r)!.ow + gap; });
  });
}

/** stretch the drawing by sx (sideways) from the layout it had first; sx = 1 puts it back */
export function stretch(root: HTMLElement, sx: number) {
  const all = [...root.querySelectorAll<HTMLElement>("*")];
  // first time: remember every placed item's layout (and each caption's field) before anything moves
  all.forEach(e => {
    if (orig.has(e)) return;
    const st = e.style; if (st.position !== "absolute" || !/px$/.test(st.left) || !/px$/.test(st.top)) return;
    const l = parseFloat(st.left), t = parseFloat(st.top), wd = parseFloat(st.width) || 0, ht = parseFloat(st.height) || 0;
    orig.set(e, { left: st.left, top: st.top, width: st.width, height: st.height, l, t, wd, ht, ow: e.offsetWidth, oh: e.offsetHeight, a: anchorOf(e, l, e.offsetWidth) });
  });
  all.forEach(e => { if (e.matches(".k-lbl") && !fld.has(e)) fld.set(e, fieldOf(e)); });
  all.forEach(e => {
    const o = orig.get(e); if (!o) return;
    const st = e.style;
    if (sx === 1) { st.left = o.left; st.top = o.top; st.width = o.width; st.height = o.height; return; }
    const grows = e.matches(GROWS) || (e.matches(".k-inp, .k-sel") && o.wd >= 140);
    const moved = /translate/.test(st.transform || "");
    st.left = Math.round(grows && o.wd || moved || o.a === "l" ? o.l * sx : o.a === "r" ? (o.l + o.ow) * sx - o.ow : (o.l + o.ow / 2) * sx - o.ow / 2) + "px";
    if (grows && o.wd) st.width = Math.round(o.wd * sx) + "px";
    if (e.matches(TALL) && o.ht) st.height = o.height;
  });
  if (sx === 1) return;
  rowsOfButtons(all, sx);
  // a field's caption goes with its field: beside it at the same gap, or centred above it
  all.forEach(l => {
    if (!l.matches(".k-lbl")) return;
    const f = fld.get(l); if (!f || !f.e.offsetWidth) return;
    const w0 = l.offsetWidth, tr = l.style.transform || "";
    const vl = f.side === "l" ? f.e.offsetLeft - f.gap - w0 : f.e.offsetLeft + f.e.offsetWidth / 2 + f.dx - w0 / 2;
    l.style.left = Math.round(/-100%/.test(tr) ? vl + w0 : /-50%/.test(tr) ? vl + w0 / 2 : vl) + "px";
  });
  // a square's caption stays just right of its square
  all.forEach(l => { const s = sq.get(l); if (s) l.style.left = (s.q.offsetLeft + s.q.offsetWidth + s.gap) + "px"; });
}

/** the cards' left and right edge on the screen (all the drawn content when the screen has no cards) */
function cardsWidth(cv: HTMLElement) {
  // the cards, plus any table or button that stands outside them (VHCF16I's List button sits right of its cards): stretched to the page
  // by the cards alone, such an item was pushed past the page's right edge and cut off
  const cards = [...cv.querySelectorAll<HTMLElement>(".k-grp, .group")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect());
  let r = cards.length ? [...cards, ...[...cv.querySelectorAll<HTMLElement>(".k-tbl, .tbl, .grid-frame, .btn")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect())] : [];
  if (!r.length) r = [...cv.querySelectorAll<HTMLElement>(".k-tbl, .tbl, input.k-inp, select.k-sel, textarea, .btn, .k-lbl")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect());
  return r.length ? Math.max(...r.map(q => q.right)) - Math.min(...r.map(q => q.left)) : 0;
}

/** undo a spread: the drawing as first laid out, the window its own width */
export function unspread(win: HTMLElement, cv: HTMLElement, baseW: number, force = false) {
  if (!force && !cv.dataset.spread) return;
  stretch(cv, 1); cv.style.width = baseW + "px"; win.style.width = (baseW + 2) + "px"; delete cv.dataset.spread;
}

/** spread the screen to the page width: its cards run from the heading's left edge to the heading buttons' right edge.
 *  baseW: the canvas's own width before any spread; returns the factor used */
export function spread(win: HTMLElement, cv: HTMLElement, baseW: number): number {
  unspread(win, cv, baseW, true); cv.dataset.spread = "1";
  if (!cv.querySelector(".k-grp, .group, .k-tbl, .tbl, .grid-frame, input.k-inp, select.k-sel, textarea")) return 1;
  const desk = document.getElementById("desk"); if (!desk) return 1;
  const dk = desk.getBoundingClientRect(), hh = document.querySelector<HTMLElement>("#wv-head .wv-title h1");
  const Lh = hh && hh.offsetWidth ? hh.getBoundingClientRect().left : dk.left + 24;
  const want = (dk.right - dk.left) - 2 * Math.max(8, Lh - dk.left);
  const w0 = cardsWidth(cv); if (!(w0 > 0) || want < 300 || Math.abs(w0 - want) < 3) return 1;
  let sx = Math.max(.6, Math.min(3.5, want / w0));
  stretch(cv, sx);
  // small boxes move but keep their size, so the cards grow a little less (or more) than the factor: corrected passes
  for (let i = 0; i < 2; i++) {
    const w1 = cardsWidth(cv); if (Math.abs(w1 - want) <= 3 || Math.abs(w1 - w0) < 4) break;
    const s2 = Math.max(.6, Math.min(3.5, 1 + (want - w0) * (sx - 1) / (w1 - w0))); if (Math.abs(s2 - sx) < .003) break;
    sx = s2; stretch(cv, sx);
  }
  const nw = Math.round(baseW * sx); cv.style.width = nw + "px"; win.style.width = (nw + 2) + "px";
  return sx;
}

/** a spread screen's cards start exactly under the heading's left edge, as the reference places them (its centre()) */
export function alignCards(cv: HTMLElement) {
  const kids = [...cv.children] as HTMLElement[];
  kids.forEach(k => { k.style.translate = ""; });
  const r = [...cv.querySelectorAll<HTMLElement>(".k-grp, .group")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect());
  const hh = document.querySelector<HTMLElement>("#wv-head .wv-title h1");
  if (!r.length || !hh || !hh.offsetWidth) return false;
  const k = cv.getBoundingClientRect().width / (cv.offsetWidth || 1) || 1;
  const dx = Math.round((hh.getBoundingClientRect().left - Math.min(...r.map(q => q.left))) / k);
  if (dx) kids.forEach(c => { c.style.translate = dx + "px 0"; });
  cv.style.overflowX = "hidden";
  return true;
}

/** A web page (a report or JSP page the old system showed in a browser window, class "webwin") is one white page that fills its
 *  window edge to edge. cardFit slides a window's contents sideways to give them an even margin inside the card; applied to such a
 *  page it moves the whole white page, leaving the window's blue tint as a bar on one side and pushing the other edge out. */
export const fillsCard = (win: HTMLElement) => win.classList.contains("webwin");

/** A web page reflows, so zoomed in its window is only as wide as the page has room for at that zoom (the reference's cardFit caps
 *  the card to the page): `natural` px wide at 100 %, `avail` px of room, drawn at `zoom`. Never wider than it is, never under 200. */
export const fitWidth = (natural: number, zoom: number, avail: number) => Math.min(natural, Math.max(200, Math.floor(avail / zoom)));



/** The page-width model of a web window at the page's own zoom (the reference's cardFit, see ScreenFrame): `natural` px wide at 100 %,
 *  drawn at `base` x `mul` (`mul` is the - 100 % + control), `room` px of page to put it in.
 *  At 100 % it is as wide as it is (capped to the room). At any other step the card keeps the width it has at 100 % on screen
 *  (natural x base, capped to the room) and the CONTENTS change size: the window is that width / zoom CSS px wide, so a zoomed-in page reflows
 *  into fewer CSS px (the way a browser's zoom does) and a zoomed-out one into more. Never under 200 px. */
export function webWidth(natural: number, base: number, mul: number, room: number): number {
  const z = Math.max(.1, base * mul);
  if (!(room > 0)) return natural;
  if (Math.abs(mul - 1) < .001) return fitWidth(natural, z, room);
  return Math.max(200, Math.floor(Math.min(natural * base, room) / z));
}

/** A zoomed-in web page card is never taller than the page's room (its scroll bars, inside the card, stay on screen):
 *  `natural` px tall canvas, `zoom` drawing zoom, `availH` px of screen below the card's top, `chrome` px of title / bottom bar (CSS px). */
export const webHeight = (natural: number, zoom: number, availH: number, chrome: number) =>
  Math.min(natural, Math.max(Math.ceil(160 / zoom), Math.floor(availH / zoom) - chrome));
