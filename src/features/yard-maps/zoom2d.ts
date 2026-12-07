/* The old map viewer's 2D zoom (its zoom2d): the wheel or a trackpad pinch (Ctrl + wheel) zooms toward the pointer, a drag
 * pans, two fingers pinch, + / - / 0 zoom in, out and back. The page itself never zooms, so the map's buttons stay on screen. */
import { useEffect, type RefObject } from "react";

/** on: the 2D map is shown and may zoom (not in 3D, not in the 100 % size); full: full screen (no zoom below 100 %) */
export function useZoom2d(body: RefObject<HTMLElement | null>, on: boolean, full: boolean, reset: unknown, fitSel = ".fit") {
  useEffect(() => {
    const b = body.current, f = b?.querySelector<HTMLElement>(fitSel);
    if (!b || !f || !on) return;
    const Zs = { z: 1, x: 0, y: 0 };
    let still = 0;                       // while it moves the map stays one composited layer (no re-draw flash each step)
    const apply = () => {
      f.style.transformOrigin = "0 0";
      f.style.transform = Zs.z === 1 && !Zs.x && !Zs.y ? "" : `translate(${Zs.x}px, ${Zs.y}px) scale(${Zs.z})`;
      f.style.willChange = "transform"; clearTimeout(still); still = window.setTimeout(() => { f.style.willChange = ""; }, 250);
    };
    const clamp = () => {
      const bw = b.clientWidth, bh = b.clientHeight, fw = f.offsetWidth * Zs.z, fh = f.offsetHeight * Zs.z, fx = f.offsetLeft, fy = f.offsetTop;
      const minX = Math.min(0, bw - fx - fw - 20), maxX = Math.max(0, -fx + 20), minY = Math.min(0, bh - fy - fh - 20), maxY = Math.max(0, -fy + 20);
      Zs.x = Math.max(minX, Math.min(maxX, Zs.x)); Zs.y = Math.max(minY, Math.min(maxY, Zs.y));
    };
    const zoomAt = (cx: number, cy: number, nz: number) => {
      nz = Math.max(full ? 1 : .5, Math.min(6, nz)); const r = f.getBoundingClientRect();
      const px = cx - r.left, py = cy - r.top, k = nz / Zs.z; Zs.x -= px * (k - 1); Zs.y -= py * (k - 1); Zs.z = nz;
      if (nz === 1) { Zs.x = 0; Zs.y = 0; }
      clamp(); apply();
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      zoomAt(e.clientX, e.clientY, Zs.z * Math.exp(-Math.max(-60, Math.min(60, dy)) * (e.ctrlKey ? .012 : .0022)));
    };
    let drag: { x: number; y: number; ox: number; oy: number } | null = null, moved = false, pinch: { d: number; z: number } | null = null;
    const pts = new Map<number, [number, number]>();
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), z: Zs.z }; drag = null; return; }
      drag = { x: e.clientX, y: e.clientY, ox: Zs.x, oy: Zs.y }; moved = false;
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size === 2) { const [p, q] = [...pts.values()]; zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, pinch.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / pinch.d); moved = true; return; }
      if (!drag || Zs.z <= 1.001) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return; moved = true; b.classList.add("z2-drag");
      Zs.x = drag.ox + dx; Zs.y = drag.oy + dy; clamp(); apply();
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; drag = null; b.classList.remove("z2-drag"); };
    const click = (e: MouseEvent) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } };   // a drag is not a click on a car
    const key = (e: KeyboardEvent) => {
      if (/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName) || e.altKey) return;
      // Ctrl/Cmd + plus / minus / 0 zoom the map (not the browser page) when the focus is on the map or nowhere
      if (e.ctrlKey || e.metaKey) { const a = document.activeElement; if (a && a !== document.body && !b.closest(".mvx-view")?.contains(a)) return; }
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(cx, cy, Zs.z * 1.35); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomAt(cx, cy, Zs.z / 1.35); }
      else if (e.key === "0") { e.preventDefault(); Zs.z = 1; Zs.x = 0; Zs.y = 0; apply(); }
    };
    b.addEventListener("wheel", wheel, { passive: false });
    b.addEventListener("pointerdown", down); b.addEventListener("pointermove", move);
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    b.addEventListener("click", click, true);
    // Safari's pinch (gesture events, scale 1 = no change)
    let gs = 1;
    const gStart = (e: Event) => { e.preventDefault(); gs = (e as Event & { scale: number }).scale || 1; };
    const gChange = (e: Event) => {
      e.preventDefault(); const q = (e as Event & { scale: number }).scale || 1, r = b.getBoundingClientRect();
      zoomAt(r.left + r.width / 2, r.top + r.height / 2, Zs.z * q / gs); gs = q;
    };
    b.addEventListener("gesturestart", gStart); b.addEventListener("gesturechange", gChange);
    addEventListener("keydown", key);
    return () => {
      b.removeEventListener("wheel", wheel); b.removeEventListener("pointerdown", down); b.removeEventListener("pointermove", move);
      b.removeEventListener("pointerup", up); b.removeEventListener("pointercancel", up); b.removeEventListener("click", click, true);
      b.removeEventListener("gesturestart", gStart); b.removeEventListener("gesturechange", gChange);
      removeEventListener("keydown", key); clearTimeout(still);
      f.style.transform = ""; f.style.willChange = "";            // Fit, a new size, 3D or another map: back to the fitted map
    };
  }, [body, on, full, reset, fitSel]);
}
