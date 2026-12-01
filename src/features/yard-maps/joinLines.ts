/* Concord Shop (2D): the captured track lines stop a few pixels short of the car boxes they lead to. Each line end that points
 * at a car box close by is carried on, in the direction it was going, until it meets that box's edge – so every track touches
 * its car, as the other shop maps draw it. The added pieces are plain lines in the same colour, in the line's own group. */
const JOIN = "data-join";
const REACH = 22;                                   // how far (drawing units) a line end may be carried to meet a box

type Rect = { x0: number; y0: number; x1: number; y1: number };

/** where the ray p + t·d (t > 0) first meets the rectangle's outline, or null */
function hit(px: number, py: number, dx: number, dy: number, r: Rect): number | null {
  let t0 = 0, t1 = Infinity;
  for (const [p, d, lo, hi] of [[px, dx, r.x0, r.x1], [py, dy, r.y0, r.y1]] as const) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return null; continue; }
    let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return null;
  }
  return t0 > 0 ? t0 : null;                         // t0 = 0: the end is already inside the box
}

export function joinLinesToCars(cv: HTMLElement, stroke: string) {
  cv.querySelectorAll(`[${JOIN}]`).forEach(e => e.remove());
  const cells = [...cv.querySelectorAll<HTMLElement>(".cell")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect());
  const words = [...cv.querySelectorAll<HTMLElement>(".mtxt, .tlabel, .tag")].filter(e => e.offsetWidth && (e.textContent ?? "").trim()).map(e => e.getBoundingClientRect());
  if (!cells.length) return;
  cv.querySelectorAll<SVGPathElement>(`.map-svg path[stroke="${stroke}"]`).forEach(path => {
    const L = path.getTotalLength?.(), M = path.getScreenCTM?.();
    if (!L || L < 4 || !M) return;
    const inv = M.inverse();
    const local = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(inv);
    const rect = (c: DOMRect): Rect => { const a = local(c.left, c.top), b = local(c.right, c.bottom);
      return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) }; };
    const boxes = cells.map(rect), caps = words.map(rect);
    for (const [at, from] of [[0, Math.min(3, L)], [L, Math.max(0, L - 3)]]) {
      const p = path.getPointAtLength(at), q = path.getPointAtLength(from);
      let dx = p.x - q.x, dy = p.y - q.y; const n = Math.hypot(dx, dy); if (n < 1e-6) continue; dx /= n; dy /= n;
      // only a line end running straight at a box (level or upright): a slanting end would add a diagonal stub the map does not draw
      if (Math.min(Math.abs(dx), Math.abs(dy)) > .26) continue;
      let best: number | null = null;
      for (const r of boxes) { const t = hit(p.x, p.y, dx, dy, r); if (t != null && t <= REACH && (best == null || t < best)) best = t; }
      if (best == null || best < .3) continue;
      // never through a caption (a track name, a label)
      const t = best;
      if (caps.some(r => { const h = hit(p.x, p.y, dx, dy, { x0: r.x0 - 1, y0: r.y0 - 1, x1: r.x1 + 1, y1: r.y1 + 1 }); return (h != null && h < t) || (p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1); })) continue;
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ln.setAttribute("x1", String(p.x)); ln.setAttribute("y1", String(p.y));
      ln.setAttribute("x2", String(p.x + dx * best)); ln.setAttribute("y2", String(p.y + dy * best));
      ln.setAttribute("stroke", stroke); ln.setAttribute("stroke-width", path.getAttribute("stroke-width") || "1");
      ln.setAttribute("stroke-linecap", "round"); ln.setAttribute(JOIN, "1");
      path.parentNode?.insertBefore(ln, path.nextSibling);
    }
  });
}
