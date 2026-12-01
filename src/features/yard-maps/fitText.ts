/* The old map viewer's word sizing for a drawn map (its mapText) and its 2D caption placement (enhanceMap's nudge). */
/** the old viewer's word sizing (mapText): words in a box fit inside it, car boxes and track tags share one size (the size
 * three in four of them can take), captions keep near their drawn size; sized for the scale the map is shown at.
 * Daly City shop and Millbrae yard keep their captions (Millbrae also its tags) at the MARIS screen's own size, so they
 * never grow over arrows and boxes; a copy of the client's screen (map-exact) keeps every caption at its drawn size. */
let measure: CanvasRenderingContext2D | null | undefined;
function ctx() {
  if (measure === undefined) {
    // jsdom (the tests) has no canvas: words keep their drawn size there
    try { measure = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent) ? null : document.createElement("canvas").getContext("2d"); } catch { measure = null; }
  }
  return measure;
}
export function fitText(cv: HTMLElement, z: number) {
  const measure = ctx();
  if (!measure) return;
  // Millbrae: every word has its exact size and place in the reference's own rules (reference.css, keyed on data-map)
  if (cv.matches('[data-map="yard:MB"]')) return;
  const exact = cv.classList.contains("map-exact");
  const els = [...cv.querySelectorAll<HTMLElement>(".cell, .tlabel, .tag, .mbox, .mtxt:not(.gothic)")]
    .filter(e => e.offsetWidth && (e.textContent ?? "").trim() && !e.closest(".legend-box")
      && !(e.matches(".mtxt") && e.closest('[data-map="shop:DY"]')) && !(e.matches(".mtxt, .tag, .mbox") && e.closest('[data-map="yard:MB"]')));
  if (!els.length || !z) return;
  // the scale the words are seen at, measured on screen as the viewer does (its exact sub-pixel scale, not the computed one)
  const ref = els[0], seen = ref.getBoundingClientRect().width / ref.offsetWidth;
  if (seen > 0 && isFinite(seen)) z = seen;
  els.forEach(e => {
    const cs = getComputedStyle(e), boxed = !e.matches(".mtxt, .tag");
    if (!e.dataset.f0) e.dataset.f0 = String(parseFloat(cs.fontSize));
    const T = (e.matches(".mtxt") ? 11 : e.matches(".cell, .tlabel") && exact ? 13 : 12) / z;     // the client's screen writes its car numbers a size larger
    // a map opens in 3D, where the viewer sizes its words once; its boxed words (END …) were measured in the 3D view's Roboto
    // and keep that size when the 2D view writes them in Courier
    measure.font = cs.fontWeight + " 10px " + (e.matches(".mbox") ? "Roboto, Arial, sans-serif" : cs.fontFamily);
    const lines = e.innerHTML.split(/<br\s*\/?>/i).map(t => t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(exact ? /&lt;/g : /$^/, "<").trim());
    const w10 = Math.max(...lines.map(t => measure.measureText(t).width)) || 1;
    let f = T;
    if (boxed) { const room = e.clientWidth - (exact ? 2 : 8); if (room > 0) f = Math.min(f, room / w10 * 10); f = Math.min(f, (e.clientHeight - 2) / (lines.length * 1.15)); }
    else if (exact) f = +e.dataset.f0;          // a copy of the client's screen: captions keep the original's size, so they sit in the gaps between tracks as there
    else f = Math.min(f, +e.dataset.f0 * (e.matches(".tag") ? 1.25 : 1.6));
    e.style.setProperty("font-size", (boxed || exact ? f : Math.max(7 / z, f)).toFixed(2) + "px", "important");
    if (boxed) { e.style.paddingLeft = e.style.paddingRight = "0"; e.style.justifyContent = "center"; e.style.textAlign = "center"; }
  });
  const boxes = els.filter(e => !e.matches(".mtxt, .tag"));
  if (boxes.length > 3) {
    const bs = boxes.map(e => parseFloat(e.style.fontSize)).sort((a, b) => a - b), q = bs[Math.floor(bs.length / 4)];
    boxes.forEach(e => { const own = parseFloat(e.style.fontSize); e.style.setProperty("font-size", Math.min(q, own).toFixed(2) + "px", "important"); });
  }
}

type Box = { l: number; t: number; r: number; b: number };
/** 2D: a caption that would sit on a car box, a track tag, another caption or a drawn track line moves to the nearest free
 * spot (as --nx/--ny, which only the 2D view applies). A copy of the client's screen (map-exact) keeps every caption where
 * the original has it. Run after fitText, on the words' final sizes. */
export function nudgeLabels(cv: HTMLElement) {
  if (!ctx() || cv.classList.contains("map-exact")) return;
  const R = (e: HTMLElement): Box => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight });
  const hit = (a: Box, o: Box) => a.l < o.r + 1 && a.r > o.l - 1 && a.t < o.b + 1 && a.b > o.t - 1;
  const labels = [...cv.querySelectorAll<HTMLElement>(".mtxt:not(.gothic):not(.map-title)")].filter(e => e.offsetWidth && e.style.textAlign !== "center");   // centred captions are placed exactly (between the rails, in the gap)
  labels.forEach(e => { e.style.removeProperty("--nx"); e.style.removeProperty("--ny"); });          // placed again for the sizes shown now
  const fixed = [...cv.querySelectorAll<HTMLElement>(".cell, .tag, .tlabel, .k-inp, .legend-box")].filter(e => e.offsetWidth).map(R);
  const placed: Box[] = [];
  // the drawn track lines, as short pieces in the same canvas pixels: a caption keeps off them when there is room
  const cb = cv.getBoundingClientRect(), k = cv.offsetWidth ? cb.width / cv.offsetWidth : 1, rails: Box[] = [];
  cv.querySelectorAll<SVGGeometryElement>('.map-svg path[stroke="#4ba6ea"], .map-svg .trk').forEach(e => {
    const M = e.getScreenCTM?.(); if (!M || !e.getTotalLength) return;
    const L = e.getTotalLength(), n = Math.min(400, Math.ceil(L / 3));
    for (let i = 0; i <= n; i++) {
      const q = e.getPointAtLength(L * i / n), x = ((q.x * M.a + q.y * M.c + M.e) - cb.left) / k, y = ((q.x * M.b + q.y * M.d + M.f) - cb.top) / k;
      rails.push({ l: x - .5, r: x + .5, t: y - .5, b: y + .5 });
    }
  });
  const tries: [number, number][] = [];
  for (let dy = -10; dy <= 10; dy++) for (let dx = -18; dx <= 18; dx++) tries.push([dx, dy]);
  tries.sort((p, q) => (Math.abs(p[0]) + Math.abs(p[1]) * 1.4) - (Math.abs(q[0]) + Math.abs(q[1]) * 1.4));
  labels.forEach(e => {
    const r0 = R(e), around = (o: Box) => o.r > r0.l - 30 && o.l < r0.r + 30 && o.b > r0.t - 20 && o.t < r0.b + 20;
    const near = fixed.concat(placed).filter(around), lines = rails.filter(around);
    const at = ([dx, dy]: [number, number]): Box => ({ l: r0.l + dx, t: r0.t + dy, r: r0.r + dx, b: r0.b + dy });
    const ok = tries.find(d => !near.some(o => hit(at(d), o)) && !lines.some(o => hit(at(d), o))) || tries.find(d => !near.some(o => hit(at(d), o))) || [0, 0];
    if (ok[0] || ok[1]) { e.style.setProperty("--nx", ok[0] + "px"); e.style.setProperty("--ny", ok[1] + "px"); }
    placed.push(at(ok));
  });
}
