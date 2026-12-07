/* A pure model of where a captured old screen's widgets land on the page, in CSS px from the desk's left edge. jsdom lays nothing out,
 * so this repeats the arithmetic of src/features/screens/ScreenFrame.tsx and spread.ts (zoom, fit zoom for forms, spread / stretch,
 * alignCards, cardFit) on the layout JSON + frames.json entry. It cannot know real font widths (a label's width is guessed at
 * CHAR px per character), real scroll bars, or where the page heading really starts (assumed at the desk's padding, 24px). */
export type Node = { t?: string; h?: number; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: (Node | string)[] };
export type Layout = { cw: number; ch: number; cls: string; code: string; body: Node[] };
export type Frame = { zoom: number; win: string; cv: string; cls: string; deskW: number; winW: number };
export type Kind = "grp" | "tbl" | "btn" | "lbl" | "inp" | "sel" | "chk" | "sep" | "leg" | "other";
export type Env = { deskW: number; side?: number; innerH?: number; userZoom: number; foot?: number; top?: number };
export type Placed = { name: string; kind: Kind; left: number; right: number; top: number };
export type Result = {
  z: number; sx: number; spreads: boolean; mode: "align" | "cardFit-center" | "cardFit-scroll"; dx: number; winLeft: number; winW: number;
  boxes: Placed[]; minLeft: number; minRight: number; maxRightAtScroll: number;
};

export const CHAR = 6.3, PAD = 24, LH = 15;
const px = (v: string | undefined) => parseFloat(v ?? "");
const num = (v: string | undefined) => (Number.isFinite(px(v)) ? px(v) : 0);
const text = (n: Node | string): string => (typeof n === "string" ? n : (n.k ?? []).map(text).join(""));

type El = { n: Node; cls: Set<string>; kind: Kind; name: string; l: number; t: number; wd: number; ow: number; anchor: "l" | "r" | "c"; kids: El[]; txt: string; nl: number; nw: number; legend?: string };
const kindOf = (n: Node, cls: Set<string>): Kind => cls.has("k-grp") || cls.has("group") ? "grp" : cls.has("k-tbl") ? "tbl" : cls.has("btn") ? "btn" : cls.has("k-chk") ? "chk"
  : cls.has("k-lbl") ? "lbl" : cls.has("sep") ? "sep" : n.t === "select" ? "sel" : cls.has("k-inp") || n.t === "textarea" ? "inp" : cls.has("k-sel") ? "sel" : "other";
const GROWS = (e: El) => e.kind === "grp" || e.kind === "tbl" || e.kind === "sep" || cls(e, "statusbar") || e.n.t === "textarea" || cls(e, "grid-frame");
const cls = (e: El, c: string) => e.cls.has(c);

/** the positioned items of a node list; wrappers without a position (the client div, a card's .gc) pass their children up */
function build(list: (Node | string)[], out: El[]): void {
  for (const n of list) {
    if (typeof n === "string") continue;
    const cs = new Set((n.c ?? "").split(/\s+/).filter(Boolean));
    if (cs.has("msg-gone") || n.h || n.s?.display === "none") continue;   // drawn hidden (display: none)
    if (n.s?.position === "absolute" && /px$/.test(n.s.left ?? "") && /px$/.test(n.s.top ?? "")) {
      const kind = kindOf(n, cs), wd = num(n.s.width), txt = text(n);
      const ow = wd || (kind === "lbl" ? txt.length * CHAR : kind === "chk" ? txt.length * CHAR + 22 : 0);
      const e: El = { n, cls: cs, kind, name: n.a?.["data-w"] ?? n.c ?? n.t ?? "?", l: px(n.s.left), t: px(n.s.top), wd, ow, anchor: "c", kids: [], txt, nl: 0, nw: 0 };
      if (kind === "grp") { const leg = (n.k ?? []).find(x => typeof x !== "string" && x.c?.includes("k-leg")); if (leg) e.legend = text(leg); }
      build(n.k ?? [], e.kids); out.push(e);
    } else if (n.t !== "table" && n.t !== "tbody") build(n.k ?? [], out);
  }
}

function anchors(list: El[]) {
  list.forEach(e => {
    const sib = list.filter(o => o !== e && o.ow);
    if (["mi", "ms", "sq3d", "k-chk", "ln", "st-new"].some(c => cls(e, c))) e.anchor = "l";
    else if (e.kind === "lbl") e.anchor = "l";
    else if (e.kind === "btn") {
      const gr = sib.filter(o => o.kind === "grp" || o.kind === "tbl" || cls(o, "statusbar"));
      e.anchor = gr.some(g => Math.abs(g.l + g.ow - (e.l + e.ow)) <= 4) ? "r" : gr.some(g => Math.abs(g.l - e.l) <= 4) ? "l" : "c";
    }
    anchors(e.kids);
  });
}

/** a button row that stands inside the cards keeps its distance from the cards' edges and shares the stretched card width (rowsOfButtons in spread.ts) */
function rowsOfButtons(list: El[], sx: number) {
  const done = new Set<El>();
  list.forEach(b => {
    if (done.has(b) || b.kind !== "btn") return;
    const row = list.filter(x => x.kind === "btn" && x.ow && Math.abs(x.t - b.t) <= 2).sort((p, q) => p.l - q.l);
    row.forEach(x => done.add(x));
    const cards = list.filter(g => (g.kind === "grp" || g.kind === "tbl" || cls(g, "statusbar")) && g.ow && g.wd);
    if (row.length < 2 || !cards.length) return;
    const first = row[0], last = row[row.length - 1];
    const cL = Math.min(...cards.map(g => g.l)), cR = Math.max(...cards.map(g => g.l + g.wd)), ml = first.l - cL, mr = cR - (last.l + last.ow);
    const gaps = row.slice(1).map((x, i) => x.l - (row[i].l + row[i].ow));
    if (ml < 0 || mr < 0 || Math.max(...gaps) - Math.min(...gaps) > 2) return;
    const nL = Math.round(cL * sx), nR = Math.max(...cards.map(g => Math.round(g.l * sx) + Math.round(g.wd * sx)));
    const gap = ((nR - mr) - (nL + ml) - row.reduce((a, x) => a + x.ow, 0)) / (row.length - 1);
    if (gap < 2) return;
    let x = nL + ml;
    row.forEach(r => { r.nl = Math.round(x); x += r.ow + gap; });
  });
}

/** stretch by sx: every item's new left / width in its parent's coordinates (stretch() in spread.ts) */
function stretch(list: El[], sx: number) {
  list.forEach(e => {
    const grows = GROWS(e) || ((e.kind === "inp" || e.kind === "sel") && e.wd >= 140);
    if (sx === 1) { e.nl = e.l; e.nw = e.wd; }
    else {
      e.nl = Math.round(grows && e.wd || e.anchor === "l" ? e.l * sx : e.anchor === "r" ? (e.l + e.ow) * sx - e.ow : (e.l + e.ow / 2) * sx - e.ow / 2);
      e.nw = grows && e.wd ? Math.round(e.wd * sx) : e.wd;
    }
    stretch(e.kids, sx);
  });
  if (sx === 1) return;
  rowsOfButtons(list, sx);
  // a caption goes with its field (fieldOf): beside it at the same gap, or centred above it
  list.forEach(l => {
    if (l.kind !== "lbl" || l.cls.has("k-chk")) return;
    const w0 = l.ow, tr = l.n.s?.transform ?? "", L = l.l - (/-100%/.test(tr) ? w0 : /-50%/.test(tr) ? w0 / 2 : 0), R = L + w0, T = l.t, M = T + LH / 2;
    const fs = list.filter(o => (o.kind === "inp" || o.kind === "sel") && o.ow);
    let best: { f: El; side: "l" | "t"; gap: number; dx: number } | null = null, bd = 1e9;
    fs.forEach(f => {
      const fm = f.t + Math.min(28, 32) / 2, gap = f.l - R;
      if (gap >= -2 && gap <= 40 && Math.abs(fm - M) <= 12 && gap < bd) { bd = gap; best = { f, side: "l", gap, dx: 0 }; }
    });
    if (!best) fs.forEach(f => {
      const gap = f.t - (T + LH), dx = (L + R) / 2 - (f.l + f.ow / 2);
      if (gap >= -2 && gap <= 30 && Math.abs(dx) <= Math.max(20, f.ow / 2) && L >= f.l - 40 && gap + Math.abs(dx) < bd) { bd = gap + Math.abs(dx); best = { f, side: "t", gap, dx }; }
    });
    const b = best as { f: El; side: "l" | "t"; gap: number; dx: number } | null; if (!b) return;
    const vl = b.side === "l" ? b.f.nl - b.gap - w0 : b.f.nl + b.f.nw / 2 + b.dx - w0 / 2;
    l.nl = Math.round(/-100%/.test(tr) ? vl + w0 : /-50%/.test(tr) ? vl + w0 / 2 : vl);
  });
}

function flatten(list: El[], base: number, out: Placed[]) {
  list.forEach(e => {
    const left = base + e.nl, w = e.nw || e.ow;
    out.push({ name: e.name, kind: e.kind, left, right: left + w, top: e.t });
    if (e.legend) out.push({ name: e.name + ":legend", kind: "leg", left: left + 7, right: left + 7 + e.legend.length * CHAR + 4, top: e.t - 9 });
    flatten(e.kids, left + 1, out);   // the card's own 1px border
  });
}

const parseW = (s: string) => px(/(?:^|;)\s*width\s*:\s*([\d.]+)px/.exec(s)?.[1]);

export function model(layout: Layout, frame: Frame, env: Env): Result {
  const D = env.deskW, innerH = env.innerH ?? 800, u = env.userZoom;
  const clsAll = frame.cls || layout.cls;
  const fit = !/\b(map|maximized)\b/.test(clsAll) && !/signon/i.test("egl:" + layout.code);
  const spreads = fit && u === 1 && /\bform\b/.test(clsAll) && !/\b(menu|webwin)\b/.test(clsAll);
  const baseW = parseW(frame.cv) || layout.cw, cvH = px(/height\s*:\s*([\d.]+)px/.exec(frame.cv)?.[1]) || layout.ch;
  const shift = /position\s*:\s*relative/.test(frame.win) ? num(/left\s*:\s*(-?[\d.]+)px/.exec(frame.win)?.[1]) : 0;
  const els: El[] = []; build(layout.body, els); anchors(els);
  const place = (sx: number) => { stretch(els, sx); const o: Placed[] = []; flatten(els, 0, o); return o; };
  const cardsW = (o: Placed[], z: number) => {
    let r = o.filter(b => b.kind === "grp");
    if (!r.length) r = o.filter(b => ["tbl", "inp", "sel", "btn", "lbl"].includes(b.kind));
    return r.length ? (Math.max(...r.map(b => b.right)) - Math.min(...r.map(b => b.left))) * z : 0;
  };
  let z: number, sx = 1, cvW = baseW, winW = parseW(frame.win) || baseW + 2;
  if (spreads) {
    const availH = innerH - (env.top ?? 150) - 14 - (env.foot ?? 40), zH = availH / (cvH + 2);
    const zW = Math.min(1.15, (D - 48) / (baseW + 2));
    const zFit = zH < .92 && zH >= .74 ? zH : Math.max(.92, Math.min(1.15, zH));
    z = Math.round(Math.max(.3, Math.min(zW, zFit)) * 1000) / 1000;
    const want = D - 2 * Math.max(8, PAD), w0 = cardsW(place(1), z);
    if (w0 > 0 && want >= 300 && Math.abs(w0 - want) >= 3 && els.some(e => e.kind === "grp" || e.kind === "tbl" || e.kind === "inp" || e.kind === "sel")) {
      sx = Math.max(.6, Math.min(3.5, want / w0)); place(sx);
      for (let i = 0; i < 2; i++) {
        const w1 = cardsW(place(sx), z); if (Math.abs(w1 - want) <= 3 || Math.abs(w1 - w0) < 4) break;
        const s2 = Math.max(.6, Math.min(3.5, 1 + (want - w0) * (sx - 1) / (w1 - w0))); if (Math.abs(s2 - sx) < .003) break;
        sx = s2;
      }
      cvW = Math.round(baseW * sx); winW = cvW + 2;
    }
  } else z = Math.max(.1, frame.zoom * (frame.deskW && D ? Math.min(1.3, D / frame.deskW) : 1) * u);
  const boxes = place(sx === 1 ? 1 : sx);
  const wide = !spreads && winW * z > D - 2 * PAD + 1;                // wider than the page: starts at its left edge, the page scrolls (.frame.r22-z)
  const winLeft = (wide ? PAD : PAD + (D - 2 * PAD - winW * z) / 2) + shift * z;     // .frame is a flex row, justify-content: center (overflow goes both ways)
  const cvLeft = winLeft + z;                                        // the window's 1px border
  const sc = (x: number, dx: number) => cvLeft + (x + dx) * z;
  let dx = 0, mode: Result["mode"] = "align";
  const cards = boxes.filter(b => b.kind === "grp");
  if (spreads && cards.length) dx = Math.round((PAD - sc(Math.min(...cards.map(b => b.left)), 0)) / z);   // alignCards
  else {
    const c = boxes.filter(b => ["inp", "sel", "btn", "lbl", "chk", "leg", "tbl"].includes(b.kind));
    const l = Math.min(...c.map(b => sc(b.left, 0))), r = Math.max(...c.map(b => sc(b.right, 0)));
    const VL = Math.max(0, (PAD - cvLeft) / z), VR = Math.min(cvW, (D - PAD - cvLeft) / z), L = (l - cvLeft) / z - VL, R = (r - cvLeft) / z - VL, inn = VR - VL;
    if (R - L <= inn - 4) { const d = Math.round((inn - (R - L)) / 2 - L); dx = Math.abs(d) > 2 ? d : 0; mode = "cardFit-center"; }
    else { dx = Math.round(8 - L); mode = "cardFit-scroll"; }
  }
  const placed = boxes.filter(b => b.kind !== "sep").map(b => ({ ...b, left: sc(b.left, dx), right: sc(b.right, dx) }));
  const right = Math.max(...placed.map(b => b.right)), contentRightL = (right - cvLeft) / z;
  const smax = mode === "cardFit-scroll" ? Math.max(0, contentRightL - cvW) : 0;     // the canvas scrolls (overflow-x: auto) by up to this
  return { z, sx, spreads, mode, dx, winLeft, winW: winW * z, boxes: placed, minLeft: Math.min(...placed.map(b => b.left)), minRight: D - right, maxRightAtScroll: right - smax * z };
}

export const DESKS = [760, 900, 1124, 1366, 1424, 1600, 1920];
export const ZOOMS = Array.from({ length: 26 }, (_, i) => (50 + i * 10) / 100).filter(v => v <= 3);
