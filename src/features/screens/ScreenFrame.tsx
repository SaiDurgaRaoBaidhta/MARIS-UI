/* The window a screen sits in, as the reference has it on a page (#desk > .frame > .win > .canvas), so the reference CSS
 * draws it exactly. The reference sizes each window with several layout passes after it is drawn; tools/capture-css.mjs
 * records the result (zoom, the window's and the canvas's inline style, the page width it was laid out for) in
 * public/data/frames.json, and this frame takes it over, scaled to the page width the user has now. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { alignCards, fillsCard, spread, unspread, webHeight, webWidth } from "./spread";
import { visiblePart } from "./tableFit";
import type { ScreenDef } from "./types";

export type FrameInfo = { key: string; zoom: number; win: string; cv: string; cls: string; deskW: number; winW: number };
let frames: Promise<Record<string, FrameInfo>> | null = null;
const loadFrames = (): Promise<Record<string, FrameInfo>> => frames ??= fetch("/data/frames.json")
  .then(r => (r.ok ? r.json() : {}) as Promise<Record<string, FrameInfo>>).catch(() => ({}));

/** "width: 1210px; position: relative; zoom: 1.12" -> { width: "1210px", position: "relative" } (zoom is worked out here) */
function parseStyle(s: string): CSSProperties {
  const o: Record<string, string> = {};
  for (const d of s.split(";")) {
    const i = d.indexOf(":"); if (i < 0) continue;
    const k = d.slice(0, i).trim(), v = d.slice(i + 1).trim(); if (!k || k === "zoom") continue;
    o[k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  return o as CSSProperties;
}

/** the page area's width (#desk), kept up to date */
function useDeskWidth() {
  const [w, setW] = useState(() => document.getElementById("desk")?.clientWidth || 0);
  useEffect(() => {
    const d = document.getElementById("desk"); if (!d) return;
    const ro = new ResizeObserver(() => setW(d.clientWidth)); ro.observe(d); return () => ro.disconnect();
  }, []);
  return w;
}

/** The reference's cardFit: the screen's contents (its fields, buttons and words, not the boxes that only frame them) sit with
 *  an even margin left and right inside the card; wider than the card, they start 8px in and the rest scrolls sideways.
 *  It moves the canvas's children with `translate`, measured on the screen as drawn (so it follows real data and zoom). */
function cardFit(win: HTMLElement, cv: HTMLElement) {
  const kids = [...cv.children] as HTMLElement[];
  kids.forEach(k => { k.style.translate = ""; });
  if (fillsCard(win)) return;           // a web page fills its window: nothing to centre (see spread.ts)
  const cr = cv.getBoundingClientRect(); let l = 1e9, r = -1e9;
  cv.querySelectorAll<HTMLElement>("input, select, textarea, button, .btn, span, div, label, td, th").forEach(e => {
    const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) return;
    if (!/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.tagName) && !e.classList.contains("btn") && ![...e.childNodes].some(x => x.nodeType === 3 && x.textContent?.trim())) return;
    const cs = getComputedStyle(e); if ((cs.visibility === "hidden" && !cs.getPropertyValue("--live-hidden")) || cs.display === "none") return;   // a widget the page hides still counts
    // a table scrolls inside its own box: its cells beyond the box are not on the page (they would make the page scroll instead of the table)
    const v = e.tagName === "TD" || e.tagName === "TH" ? visiblePart(q, e.closest(".k-tbl")?.getBoundingClientRect()) : q;
    if (v.right - v.left < 1) return;
    l = Math.min(l, v.left); r = Math.max(r, v.right);
  });
  if (!(r > l)) return;
  const dkE = document.getElementById("desk") || document.body, dk = dkE.getBoundingClientRect(), pad = parseFloat(getComputedStyle(dkE).paddingLeft) || 24;
  const k = cr.width / (cv.offsetWidth || 1) || 1, VL = Math.max(0, (dk.left + pad - cr.left) / k), VR = Math.min(cv.clientWidth, (dk.right - pad - cr.left) / k);
  const L = (l - cr.left) / k - VL, R = (r - cr.left) / k - VL, inner = VR - VL;
  if (R - L <= inner - 4) { const dx = Math.round((inner - (R - L)) / 2 - L); if (Math.abs(dx) > 2) kids.forEach(c => { c.style.translate = dx + "px 0"; }); cv.style.overflowX = "hidden"; }
  else { const dx = Math.round(8 - L); if (dx) kids.forEach(c => { c.style.translate = dx + "px 0"; }); cv.style.overflowX = "auto"; }
  void win;
}

export function ScreenFrame({ def, userZoom = 1, children, overlay, live }: { def: ScreenDef; userZoom?: number; children: ReactNode; overlay?: ReactNode; live?: string }) {
  const [info, setInfo] = useState<FrameInfo | null | undefined>(undefined);
  useEffect(() => { let on = true; loadFrames().then(f => { if (on) setInfo(f[def.key] || null); }); return () => { on = false; }; }, [def.key]);
  const deskW = useDeskWidth();
  const winRef = useRef<HTMLDivElement>(null), cvRef = useRef<HTMLDivElement>(null);
  const [fitZ, setFitZ] = useState<number | null>(null);
  const [capH, setCapH] = useState<number | null>(null);     // a zoomed-in web page's canvas height (see webHeight)
  const fit = !/\b(map|maximized)\b/.test(info?.cls || def.cls || "") && !/signon/i.test(def.key);
  // a form (not a menu) spreads to the page width as the reference does: same zoom, its cards and gaps stretch sideways
  const spreads = fit && userZoom === 1 && /\bform\b/.test(info?.cls || def.cls || "") && !/\b(menu|webwin)\b/.test(info?.cls || def.cls || "");
  const baseW = info ? parseFloat(parseStyle(info.cv).width as string) || def.cw : def.cw;
  const baseH = info ? parseFloat(parseStyle(info.cv).height as string) || def.ch : def.ch;
  useLayoutEffect(() => {
    const win = winRef.current, cv = cvRef.current; if (!fit || !win || !cv) return;
    const lay = () => {
      if (def.flow && userZoom > 1) {
        // zoomed in, the card is as tall as the screen below it and scrolls inside, so both scroll bars stay on screen
        const z = parseFloat(win.style.zoom) || 1, top = (win.parentElement?.getBoundingClientRect().top ?? 0) + (document.scrollingElement?.scrollTop || 0);
        const foot = (document.querySelector(".mm-foot") as HTMLElement | null)?.offsetHeight || 0, chrome = (win.querySelector<HTMLElement>(".titlebar")?.offsetHeight || 0) + 18;   // title bar + bottom bar + borders
        const h = webHeight(baseH, z, window.innerHeight - Math.max(0, top) - 14 - foot, chrome);
        if (h !== capH) { setCapH(h); return; }
      }
      // zoomed in, a window wider than the page starts at the page's left edge and the page scrolls sideways (the reference's r22-z / r22-zoomed):
      // centred, half the overflow went off the left edge where nothing can scroll to it and the right edge was hidden
      const desk = document.getElementById("desk"), wide = !spreads && !!desk && win.getBoundingClientRect().width > desk.clientWidth - 48 + 1;
      win.parentElement?.classList.toggle("r22-z", wide); desk?.classList.toggle("r22-zoomed", wide);
      if (spreads) {
        // the reference's zoom (WM.scale): as big as 115%, smaller only when the window would not fit the page's height or width
        const fr = win.parentElement?.getBoundingClientRect(), foot = (document.querySelector(".mm-foot") as HTMLElement | null)?.offsetHeight || 0;
        const availH = window.innerHeight - Math.max(0, fr?.top ?? 0) - 14 - foot, zH = availH / (win.offsetHeight || 1);
        const dkW = document.getElementById("desk")?.clientWidth, zW = Math.min(1.15, (dkW ? dkW - 48 : window.innerWidth - 16) / (baseW + 2));   // the page's own room (desk less its 24px sides), as the reference's avail / W
        const zFit = zH < .92 && zH >= .74 ? zH : Math.max(.92, Math.min(1.15, zH)), z = Math.round(Math.max(.3, Math.min(zW, zFit)) * 1000) / 1000;
        if (z !== fitZ) { setFitZ(z); return; }
        spread(win, cv, baseW); if (alignCards(cv)) return;
      } else unspread(win, cv, baseW);
      cardFit(win, cv);
    };
    lay();
    // the contents change (data arrives, a window of the page opens): fit again, once things settle
    let t = 0; const later = () => { clearTimeout(t); t = window.setTimeout(lay, 80); };
    const mo = new MutationObserver(later); mo.observe(cv, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", later);
    return () => { mo.disconnect(); clearTimeout(t); window.removeEventListener("resize", later); document.getElementById("desk")?.classList.remove("r22-zoomed"); };
  });
  if (info === undefined) return null;
  const cls = (info?.cls || def.cls || "win").replace(/\b(inactive|minimized|maximized)\b/g, "").replace(/\s+/g, " ").trim();
  // the reference's zoom at the page width it was captured with; a narrower or wider page scales it the same way
  const avail = deskW - 48;
  // a form keeps the reference's own zoom and spreads sideways instead (spread.ts); anything else scales with the page width
  const base = info ? (spreads ? (fitZ ?? info.zoom) : info.zoom * (info.deskW && deskW ? Math.min(1.3, deskW / info.deskW) : 1)) : spreads && fitZ ? fitZ : Math.min(1.15, Math.max(.4, avail / (def.cw + 2)));
  const zoom = Math.max(.1, base * userZoom);   // very wide screens (VHYT11I, 6992px) are drawn as small as the reference draws them
  const winStyle: CSSProperties = { ...(info ? parseStyle(info.win) : { width: def.cw + 2 }), zoom };
  const cvStyle: CSSProperties = info ? parseStyle(info.cv) : { width: def.cw, height: def.ch };
  // a web page reflows (the reference's cardFit): the card keeps the page's width at every zoom step and its window gets
  // as many CSS px as that is at the zoom, so what is inside wraps (and scrolls inside the card when it cannot) instead of running off (spread.ts: webWidth)
  if (def.flow && avail > 0) {
    const w = webWidth(parseFloat(String(winStyle.width)) || def.cw + 2, base, userZoom, avail);
    winStyle.width = w + "px"; cvStyle.width = (w - 2) + "px";
    if (userZoom > 1 && capH != null) cvStyle.height = capH + "px";
  }
  return (
    <div className="frame" data-screen={def.key} data-live={live}>
      <div ref={winRef} className={/\bwin\b/.test(cls) ? cls : "win " + cls} style={winStyle}>
        <div className="titlebar"><span className="ttl">{def.title}</span>{def.ver && <span className="ver">{def.ver}</span>}</div>
        <div ref={cvRef} className="canvas" style={cvStyle}>{children}</div>
        <div className="bottombar" style={{ height: 16 }} />
      </div>
      {overlay}
    </div>
  );
}
