/* Zooming by hand (trackpad pinch, Ctrl/Cmd + wheel, Ctrl/Cmd + plus / minus / 0) does exactly what the − / + beside the page title
 * does, as the reference does (its maris-pinch-zoom): the page's own zoom changes in whole 10 % steps (90, 100, 110, never 99),
 * and the browser page does not zoom. Chrome sends a pinch as a wheel event with ctrlKey set and zooms the page unless the
 * listener cancels it, so the listeners are not passive. */
import { useEffect, useRef } from "react";

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3;
/** one pinch of this size (summed wheel distance) is one 10 % step; a steady pinch moves step by step */
export const PINCH_STEP = 40;
/** the sum starts over after this long without a pinch */
export const PINCH_IDLE_MS = 400;
/** the maps keep their own pinch zoom */
const OWN_ZOOM = ".mvx-view, .x3d, .m3d";

/** one step in or out from `zoom` (dir 1 or -1): a whole 10 %, kept between 50 % and 300 % (what the − and + buttons do) */
export function stepZoom(zoom: number, dir: 1 | -1): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round((zoom + dir * 0.1) * 10) / 10));
}

/** sums the wheel distance of a pinch; returns the whole steps it has earned (positive: zoom in, negative: zoom out) */
export function createPinchStepper() {
  let acc = 0, last = -Infinity;
  return (deltaY: number, deltaMode: number, now: number): number => {
    if (now - last > PINCH_IDLE_MS) acc = 0;
    last = now;
    acc += deltaY * (deltaMode === 1 ? 16 : 1);
    let steps = 0;
    while (acc <= -PINCH_STEP) { acc += PINCH_STEP; steps++; }
    while (acc >= PINCH_STEP) { acc -= PINCH_STEP; steps--; }
    return steps;
  };
}

/** the zoom controls on screen, the one mounted last (the page in front) is the only one that answers, so two never step at once */
const active: symbol[] = [];

const ZOOM_KEYS = /^[-+=_0]$/;
const onMap = (t: EventTarget | null) => t instanceof Element && !!t.closest(OWN_ZOOM);

/** while `enabled` (the page shows a zoom control): a pinch or Ctrl/Cmd + wheel, Ctrl/Cmd + plus / minus, and Safari's pinch
 *  step the zoom like the control's buttons; Ctrl/Cmd + 0 puts it back to 100 %. A plain wheel still scrolls. */
export function usePinchZoom(value: number, set: (zoom: number) => void, enabled = true) {
  const now = useRef(value);          // events arrive faster than renders: step from the last zoom we set
  const out = useRef(set);
  now.current = value; out.current = set;
  useEffect(() => {
    if (!enabled) return;
    const me = Symbol("pinchZoom"); active.push(me);
    const mine = () => active[active.length - 1] === me;
    const step = (dir: 1 | -1) => { const z = stepZoom(now.current, dir); if (z !== now.current) { now.current = z; out.current(z); } };
    const stepper = createPinchStepper();
    const onWheel = (e: WheelEvent) => {
      if (!mine() || !(e.ctrlKey || e.metaKey)) return;                         // a plain wheel scrolls
      if (onMap(e.target)) { e.preventDefault(); return; }                      // a map zooms itself; the browser page must not
      e.preventDefault(); e.stopPropagation();
      let n = stepper(e.deltaY, e.deltaMode, performance.now());
      while (n > 0) { step(1); n--; } while (n < 0) { step(-1); n++; }
    };
    const onKey = (e: KeyboardEvent) => {
      if (!mine() || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (onMap(document.activeElement)) { if (ZOOM_KEYS.test(e.key)) e.preventDefault(); return; }   // the map zooms itself; the browser page must not
      if (e.key === "+" || e.key === "=") { e.preventDefault(); e.stopPropagation(); step(1); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); e.stopPropagation(); step(-1); }
      else if (e.key === "0") { e.preventDefault(); e.stopPropagation(); now.current = 1; out.current(1); }
    };
    // Safari's pinch arrives as gesture events (scale 1 = no change): one step per 10 % of change
    let g0 = 1;
    const gStart = (e: Event) => { if (!mine()) return; e.preventDefault(); if (!onMap(e.target)) g0 = 1; };
    const gChange = (e: Event) => {
      if (!mine()) return; e.preventDefault(); if (onMap(e.target)) return;
      const scale = (e as Event & { scale: number }).scale;
      while (scale / g0 > 1.1) { g0 *= 1.1; step(1); }
      while (scale / g0 < 1 / 1.1) { g0 /= 1.1; step(-1); }
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("gesturestart", gStart, { passive: false });
    window.addEventListener("gesturechange", gChange, { passive: false });
    return () => {
      active.splice(active.indexOf(me), 1);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("gesturestart", gStart);
      window.removeEventListener("gesturechange", gChange);
    };
  }, [enabled]);
}

/** A page that is a map (its own zoom: the 2D plan zooms itself, the 3D view too): the browser's page zoom must never answer there,
 *  and no other page's zoom control may step meanwhile. A pinch / Ctrl + wheel over the map, Safari's pinch, and Ctrl/Cmd + plus,
 *  minus, 0 are cancelled (not stopped: the map's own handlers still hear them); the page zoom does not change. */
export function useOwnZoomGuard(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const me = Symbol("ownZoomGuard"); active.push(me);
    const mine = () => active[active.length - 1] === me;
    const nobody = () => !document.activeElement || document.activeElement === document.body;   // no focus: the map page in front takes the keys
    const onWheel = (e: WheelEvent) => { if (mine() && (e.ctrlKey || e.metaKey) && onMap(e.target)) e.preventDefault(); };
    const onKey = (e: KeyboardEvent) => {
      if (!mine() || !(e.ctrlKey || e.metaKey) || e.altKey || !ZOOM_KEYS.test(e.key)) return;
      if (onMap(document.activeElement) || onMap(e.target) || nobody()) e.preventDefault();
    };
    const onGesture = (e: Event) => { if (mine() && onMap(e.target)) e.preventDefault(); };
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("gesturestart", onGesture, { passive: false });
    window.addEventListener("gesturechange", onGesture, { passive: false });
    return () => {
      active.splice(active.indexOf(me), 1);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("gesturestart", onGesture);
      window.removeEventListener("gesturechange", onGesture);
    };
  }, [enabled]);
}
