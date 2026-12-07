/* A yard or shop map in React (it replaces the iframe viewer public/legacy/maris-map.html): the old drawing with MARIS's cars
 * (fleet VHSW01A + the clean map APIs' orientation marks), the map's own buttons, 2D / 3D, full screen and Return.
 * Every car of the yard is shown: a car no drawn box can hold is listed under "Other cars on this yard". */
import { createPortal } from "react-dom";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fetchConditions, fetchFleet, fetchLabels } from "@/features/yard-tracking/api";
import { KNOWN } from "@/features/screens/registry";
import { useApp } from "@/shared/lib/app-state";
import { printCanvas } from "@/shared/lib/print";
import { useOwnZoomGuard } from "@/shared/lib/pinchZoom";
import { PageHead } from "@/shared/ui/PageHead";
import { MapButtons, useMapActions, type MapMode } from "./actions";
import { mapScreen } from "./actions/screens";
import { drawnCells, loadDrawing, loadSpec, type Drawing } from "./drawing";
import { MapHeader } from "./MapHeader";
import { MapPlan2D } from "./MapPlan2D";
import { useZoom2d } from "./zoom2d";
import { buildModel,colourByCondition, type FleetTrack } from "./model";
import type { MapCar, MapModel, YardCode } from "./types";

const Map3D = lazy(() => import("./three/Map3D"));

export interface MapTarget { yard: YardCode; shop: boolean; mode?: MapMode }

interface Loaded { drawing: Drawing; model: MapModel }

/** reads the map and its cars; `fresh` asks the backend again */
async function load(t: MapTarget, fresh: boolean): Promise<Loaded> {
  const update = t.mode === "update";
  const [drawing, spec, other, fleet, labels, conditions] = await Promise.all([
    loadDrawing(t.yard, t.shop), loadSpec(t.yard, t.shop), loadDrawing(t.yard, !t.shop),
    fetchFleet(fresh), fetchLabels(t.yard),
    // a yard's update map colours its cars by condition, as the old update screens do: the middleware's GiveAColor
    colourByCondition(t.yard, t.shop, update) ? fetchConditions(t.yard) : Promise.resolve({}),
  ]);
  if (!drawing || !spec) throw new Error(`There is no ${t.shop ? "shop" : "yard"} map for ${t.yard}.`);
  const drawnAll = new Set([...drawnCells(drawing), ...drawnCells(other)]);
  const tracks = (fleet.fleet?.[t.yard] ?? []) as unknown as FleetTrack[];
  return { drawing, model: buildModel(t.yard, t.shop, spec, tracks, labels, drawnAll, { update, conditions }) };
}

/** the map view the user last chose: 3D unless 2D was picked (the reference's rule) */
const want3d = () => { try { return window.localStorage.getItem("maris.mv.map3d") !== "2d"; } catch { return true; } };

export function YardMapPage({ map, navWidth }: { map: MapTarget; navWidth: number }) {
  const app = useApp();
  const mode: MapMode = map.mode ?? "inquiry";
  const key = `${map.yard}:${map.shop}:${mode}`;
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [is3d, setIs3d] = useState(want3d);
  const [full, setFull] = useState(true);
  const [othersOpen, setOthersOpen] = useState(false);
  const [size, setSize] = useState<"fit" | "1">("fit");     // Fit the whole map, or 100% and scroll inside it
  const [note, setNote] = useState("");
  const gen = useRef(0);

  const read = useCallback((fresh: boolean) => {
    const g = ++gen.current;
    setBusy(true); setError("");
    load(map, fresh)
      .then(d => { if (g === gen.current) setData(d); })
      .catch(e => { if (g === gen.current) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (g === gen.current) setBusy(false); });
  }, [map]);

  // a map opens full screen, with its cars read fresh, in 3D unless the user last chose 2D (remembered in this browser, as the
  // reference: maris.mv.map3d)
  useEffect(() => { setData(null); setIs3d(want3d()); setFull(true); setOthersOpen(false); setNote(""); read(true); }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const choose3d = useCallback((on: boolean) => { setIs3d(on); try { window.localStorage.setItem("maris.mv.map3d", on ? "3d" : "2d"); } catch { /* storage unavailable */ } }, []);

  // Print (as the reference): the map's 2D drawing goes to the browser's printer under the map screen's title; in 3D the
  // drawing is laid out off screen for it (the reference prints the 2D drawing in both views)
  const [printing, setPrinting] = useState(false);
  const printPlan = useRef<HTMLDivElement>(null);
  const actions = useMapActions({ yard: map.yard, shop: map.shop, mode, refresh: () => read(true), print: () => setPrinting(true) });
  const exit = actions.buttons.find(b => b.id === "exit");
  const others = actions.buttons.filter(b => b.id !== "exit");

  // the boxes of the move being picked
  const selected = useMemo(() => {
    const s = new Set<string>(); const sel = actions.selection; const m = data?.model;
    if (!m || sel.kind === "none") return s;
    for (const [track, cars] of Object.entries(m.cells)) cars.forEach((c, i) => {
      const t = c ? c.track : track, p = c ? c.position : i + 1;
      if (sel.kind === "yard" && t === sel.track && p >= sel.from && p <= sel.to) s.add(track + "|" + i);
      if (sel.kind === "shop" && t === sel.track && p === sel.position) s.add(track + "|" + i);
    });
    return s;
  }, [actions.selection, data]);

  // fit the drawing to the space it has (the old focus mode: whole map on screen, at most 125 %)
  const body = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const e = body.current; if (!e) return;
    const measure = () => setRoom({ w: e.clientWidth, h: e.clientHeight });
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(e);
    return () => ro?.disconnect();
  }, [full, data]);
  const scale = useMemo(() => {
    if (!data) return 1;
    const w = +(/width:\s*([\d.]+)px/.exec(data.drawing.bxStyle)?.[1] ?? 1200), h = +(/height:\s*([\d.]+)px/.exec(data.drawing.bxStyle)?.[1] ?? 700);
    if (!room.w || !room.h || size === "1") return 1;
    return Math.max(.2, Math.min((room.w - 36) / w, (room.h - 36 - 64) / h, 1.25));
  }, [data, room, size]);
  // 2D: wheel / pinch zooms the map toward the pointer and a drag pans it (the old viewer's zoom2d); a new fit, size or map starts over
  useZoom2d(body, !!data && !is3d && size === "fit", full, `${data?.drawing.code}|${scale}`);
  useOwnZoomGuard();   // the browser page / another page's zoom never answers here (also in 3D and the 100 % size)

  // Esc leaves full screen, F toggles it, V toggles 3D / 2D (the old viewer's keys)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /input|select|textarea/i.test(e.target.tagName)) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && full) setFull(false);
      else if (e.key === "f" || e.key === "F") setFull(f => !f);
      else if (e.key === "v" || e.key === "V") choose3d(!is3d);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, [full, is3d, choose3d]);

  const onLink = useCallback((which: "inventory" | "move") => {
    app.open(which === "inventory"
      ? { kind: "screen", key: "web:inv", label: "Daily Yard Track Inventory", yard: map.yard }
      : { kind: "screen", key: "web:move", label: "Car Move Requests", yard: map.yard });
  }, [app, map.yard]);

  // 3D: its "Reset view" goes in the header's button row, after Print (the 3D code looks for that row in its own card)
  useEffect(() => {
    if (!is3d) return;
    let moved: Element | null = null;
    const t = setInterval(() => {
      const row = document.querySelector(".ym-scope .mv-hd .mv-acts"), b = document.querySelector(".ym-scope .x3d-reset:not(.mv-acts .x3d-reset)");
      if (row && b) { row.appendChild(b); moved = b; clearInterval(t); }
    }, 200);
    return () => { clearInterval(t); moved?.remove(); };
  }, [is3d, data, full]);   // full screen on / off draws the map card again, with a new Reset view

  useEffect(() => {
    if (!printing) return;
    let f2 = 0;
    const f1 = requestAnimationFrame(() => { f2 = requestAnimationFrame(() => {
      const cv = (printPlan.current ?? body.current)?.querySelector<HTMLElement>(".bxroot .canvas");
      const code = mapScreen(map.yard, map.shop, mode);
      if (cv) printCanvas(cv, KNOWN["egl:" + code]?.title || `${code} - ${data?.drawing.title ?? ""}`.trim(), { keepLook: true });
      setPrinting(false);
    }); });
    return () => { cancelAnimationFrame(f1); cancelAnimationFrame(f2); };
  }, [printing]);   // eslint-disable-line react-hooks/exhaustive-deps

  const onCar3d = useCallback((c: MapCar) => actions.onCar(c, c.track, c.position), [actions]);
  // an update map is headed with its own screen's code and title (spec.uid: "VHYT81I - Millbrae Storage Update Map"), as the
  // reference heads it; an inquiry map with the drawing's
  const upd = mode === "update" ? /^\s*(\S+)\s+-\s+(.+?)\s*$/.exec(String(data?.model.spec.uid ?? "")) : null;
  const title = upd ? upd[2] : data?.drawing.title ?? (map.shop ? "Shop Map" : "Yard Map");
  const code = upd ? upd[1] : data?.drawing.code ?? "";
  const message = actions.message || note;

  const stage = (
    <div className="ym-scope h-full" data-testid="yard-map">
      <div className="frame mvx-frame h-full">
        <section className="view mvx-view mv-view h-full">
          <section className={`mv${full ? " fs fs-css" : ""} h-full${is3d ? " is3d" : ""}`} aria-label={`${title} ${code}`}>
            {data && <MapHeader drawing={data.drawing} shop={map.shop} update={mode === "update"} buttons={others} exit={exit}
              links={data.drawing.links} onLink={i => onLink(/move/i.test(data.drawing.links[i] || "") ? "move" : "inventory")}
              full={full} onFull={() => setFull(f => !f)} is3d={is3d} onMode={choose3d} can3d size={size} onSize={setSize} />}
            {/* 3D: the map's links (Yard Track Inventory, Car Move Request) at the top left of the card, as the reference moves them */}
            {data && data.drawing.links.length > 0 && (
              <div className="mv-top3d">
                {data.drawing.links.map((l, i) => <button key={i} type="button" className="mv-b mv-lk" title={l}
                  onClick={() => onLink(/move/i.test(l) ? "move" : "inventory")}>{l}</button>)}
              </div>)}
            <div ref={body} className={`mv-body relative h-full ${size === "1" ? "overflow-auto" : "overflow-hidden"}`}>
              {error && <p role="alert" className="absolute left-1/2 top-6 z-10 -translate-x-1/2 rounded-lg bg-red-50 px-4 py-2 text-[13px] font-semibold text-red-800">{error}</p>}
              {!data && !error && <p role="status" className="absolute left-1/2 top-1/3 -translate-x-1/2 text-[14px] font-semibold text-slate-600">Loading the map…</p>}
              {data && !is3d && (
                <MapPlan2D drawing={data.drawing} model={data.model} scale={scale} selected={selected}
                           onCar={actions.onCar} onTrack={t => (t === "T-95" ? actions.onPseudo() : actions.onTrack(t))} onLink={onLink} />
              )}
              {data && is3d && (
                <Suspense fallback={<p role="status" className="p-6 text-[14px] font-semibold text-slate-600">Loading the 3D map…</p>}>
                  <Map3D model={data.model} update={mode === "update"} onCarClick={onCar3d} onTrackClick={t => actions.onTrack(t)} onMessage={setNote} className="absolute inset-0" />
                </Suspense>
              )}
              {data && data.model.others.length > 0 && (
                <div className="absolute bottom-[60px] left-3 z-20 max-w-[min(560px,90%)] rounded-xl border border-slate-300 bg-white/95 shadow-lg dark:border-[#2c4a68] dark:bg-[#0f1e2e]/95">
                  <button type="button" className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] font-semibold text-slate-800 dark:text-[#e6edf5]"
                          aria-expanded={othersOpen} onClick={() => setOthersOpen(o => !o)}>
                    Other cars on this yard ({data.model.others.length})<span aria-hidden>{othersOpen ? "▾" : "▸"}</span>
                  </button>
                  {othersOpen && (
                    <ul aria-label="Other cars on this yard" className="max-h-56 overflow-auto px-3 pb-2 text-[12px]">
                      {data.model.others.map(c => (
                        <li key={c.car + c.track}>
                          <button type="button" className="flex w-full gap-3 rounded px-1 py-0.5 text-left font-mono hover:bg-slate-100 dark:hover:bg-[#16304a]"
                                  onClick={() => actions.onCar(c, c.track, c.position)} title={`${c.car} · ${c.status}`}>
                            <b className="w-16">{c.text}</b><span className="w-20">{c.track}</span><span className="w-10">pos {c.position}</span><span>{c.status}</span>
                          </button>
                        </li>))}
                    </ul>)}
                </div>)}
              {message && <p role="status" className="absolute bottom-[60px] right-3 z-20 rounded-lg bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-900">{message}</p>}
              {busy && <span role="status" className="absolute bottom-3 right-3 z-30 text-[12px] text-slate-600 dark:text-slate-300">Refreshing…</span>}
              <MapButtons buttons={actions.buttons} className="hidden" />
              {printing && data && is3d && createPortal(
                <div ref={printPlan} className="ym-scope" aria-hidden style={{ position: "fixed", left: -100000, top: 0 }}>
                  <section className="view mvx-view mv-view"><section className="mv"><div className="mv-body">
                    <MapPlan2D drawing={data.drawing} model={data.model} scale={1} selected={selected} onCar={() => {}} onTrack={() => {}} onLink={() => {}} />
                  </div></section></section>
                </div>, document.body)}
            </div>
          </section>
        </section>
      </div>
    </div>
  );

  return full
    ? <div className="fixed inset-0 z-[6000] bg-[#eef3f8] dark:bg-[#08121d]">{stage}</div>
    : (
      <>
        <div className="fixed right-6 top-16 z-[40] px-6" style={{ left: navWidth }}><PageHead title={title} code={code || undefined} /></div>
        {/* ends above the fixed footer line (.mm-foot, 34px), so the map's own button row at its bottom is never hidden behind it */}
        <div className="fixed bottom-[42px] right-4 top-[166px] z-[40] overflow-hidden rounded-2xl" style={{ left: navWidth + 16 }}>{stage}</div>
      </>);
}
export default YardMapPage;
