/* Print, as the reference does it (its preparePrint): only the page in front goes to the printer. A copy of its drawing goes
 * into #print-root under a "MARIS · title / Printed date" line, body.printing hides everything else (print.css), the page is
 * landscape when the drawing is wider than a portrait page, and all of it is removed once the print dialog closes. */

/** a copy that keeps what was typed / selected */
function snapshot(node: HTMLElement): HTMLElement {
  const c = node.cloneNode(true) as HTMLElement;
  const src = node.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea");
  const dst = c.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea");
  src.forEach((e, i) => {
    const d = dst[i]; if (!d) return;
    if (e instanceof HTMLSelectElement) [...(d as HTMLSelectElement).options].forEach((o, j) => j === e.selectedIndex ? o.setAttribute("selected", "") : o.removeAttribute("selected"));
    else if (e instanceof HTMLInputElement && (e.type === "checkbox" || e.type === "radio")) { if (e.checked) d.setAttribute("checked", ""); else d.removeAttribute("checked"); }
    else if (e instanceof HTMLTextAreaElement) d.textContent = e.value;
    else d.setAttribute("value", e.value);
  });
  return c;
}

const SVGP = ["stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "fill", "fill-opacity", "opacity", "visibility", "display", "filter"];
const HTMLP = SVGP.concat(["color", "background-color", "background-image", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
  "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-top-style", "border-right-style", "border-bottom-style", "border-left-style",
  "border-radius", "box-shadow", "font-family", "font-weight", "font-size"]);
const SHOW = ["opacity", "visibility", "display", "stroke-opacity", "fill-opacity", "stroke-width", "stroke-dasharray"];

/** builds the print copy of `canvas` (a page's drawing area); returns the clean-up */
export function preparePrint(canvas: HTMLElement, title: string, opts: { keepLook?: boolean; boxClass?: string } = {}): () => void {
  const root = document.createElement("div"); root.id = "print-root";
  const head = document.createElement("div"); head.className = "pr-head";
  const left = document.createElement("div"); const b = document.createElement("b"); b.textContent = "MARIS"; left.append(b, " · " + title);
  const stamp = document.createElement("span"); stamp.textContent = "Printed " + new Date().toLocaleString();
  head.append(left, stamp); root.appendChild(head);

  const box = document.createElement("div"); box.className = "pr-screen" + (opts.boxClass ? " " + opts.boxClass : "");
  const cv = snapshot(canvas); cv.style.overflow = "visible"; cv.style.height = "auto"; cv.style.transform = "none";
  // arrow heads etc.: the copy's markers get their own ids (url(#id) must find the copy's, the screen's are hidden on paper)
  cv.querySelectorAll("marker[id], linearGradient[id], radialGradient[id], clipPath[id], mask[id], filter[id]").forEach(m => {
    const id = m.id, nid = id + "-pr"; m.id = nid;
    cv.querySelectorAll("[marker-end], [marker-start], [marker-mid], [fill], [stroke], [clip-path], [mask], [filter]").forEach(x =>
      ["marker-end", "marker-start", "marker-mid", "fill", "stroke", "clip-path", "mask", "filter"].forEach(k => {
        const v = x.getAttribute(k); if (v && v.includes("#" + id + ")")) x.setAttribute(k, v.replace("#" + id + ")", "#" + nid + ")")); }));
  });
  // a 2D map prints exactly as the screen shows it: its lines, hidden helper lines, boxes and legend keep their on-screen look
  // (in the dark theme only what shows, and how thick, is taken from the screen: the colours stay the dark palette's)
  if (opts.keepLook) {
    const S = [...canvas.querySelectorAll("*")], T = [...cv.querySelectorAll("*")] as (HTMLElement | SVGElement)[];
    const dark = document.documentElement.dataset.theme === "dark";
    if (S.length === T.length) S.forEach((e, i) => {
      const cs = getComputedStyle(e), d = T[i];
      (dark ? SHOW : e instanceof SVGElement ? SVGP : HTMLP).forEach(k => d.style.setProperty(k, cs.getPropertyValue(k), "important"));
    });
  }
  const width = canvas.scrollWidth || canvas.offsetWidth, height = canvas.scrollHeight || canvas.offsetHeight;
  const landscape = width > 720, avail = landscape ? 980 : 720;
  box.style.width = width + "px"; box.style.height = height + "px";
  if (width > avail) box.style.setProperty("zoom", (avail / width).toFixed(3));
  cv.querySelectorAll(".report-bar, .wbtns").forEach(x => x.remove());
  box.appendChild(cv); root.appendChild(box);

  const page = document.createElement("style"); page.id = "print-page";
  page.textContent = `@page { size: ${landscape ? "landscape" : "portrait"}; margin: 12mm; }`;
  document.head.appendChild(page); document.body.appendChild(root); document.body.classList.add("printing");
  return () => { root.remove(); page.remove(); document.body.classList.remove("printing"); };
}

/** prints `canvas` (the browser's print dialog), then removes the print copy */
export function printCanvas(canvas: HTMLElement, title: string, opts?: { keepLook?: boolean; boxClass?: string }): void {
  document.getElementById("print-root")?.remove();
  const done = preparePrint(canvas, title, opts);
  let over = false; const end = () => { if (!over) { over = true; done(); } };
  window.addEventListener("afterprint", end, { once: true });
  window.print();
  setTimeout(() => { if (document.body.classList.contains("printing") && !window.matchMedia?.("print").matches) end(); }, 1500);
}
