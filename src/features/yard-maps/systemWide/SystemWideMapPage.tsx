/* System Wide Map (reference Screens.systemWide, VHYT99I): the whole BART system with a label box over each yard (name, cars,
 * NO GO) read from MARIS's fleet (GET /api/v1/fleet). 3D unless 2D was last chosen, 3D / 2D, full screen, ReFresh, Print, Return.
 * It reuses the yard maps' header (MapHeader) and card CSS; a click on a yard's label opens that yard's map. */
import { createPortal } from "react-dom";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canUpdateYards } from "@/features/menu/api";
import { fetchFleet } from "@/features/yard-tracking/api";
import type { MapButton } from "../actions/actions";
import type { Drawing } from "../drawing";
import { MapHeader } from "../MapHeader";
import { useApp } from "@/shared/lib/app-state";
import { printCanvas } from "@/shared/lib/print";
import { useOwnZoomGuard } from "@/shared/lib/pinchZoom";
import { PageHead } from "@/shared/ui/PageHead";
import { yardCounts, type YardCount } from "./geography";
import { useZoom2d } from "../zoom2d";
import { SystemWideMap2D } from "./SystemWideMap2D";

const SystemWideMap3D = lazy(() => import("./SystemWideMap3D"));

/** the map view the user last chose, shared with the yard maps: 3D unless 2D was picked (the reference's rule) */
const want3d = () => { try { return window.localStorage.getItem("maris.mv.map3d") !== "2d"; } catch { return true; } };

export function SystemWideMapPage() {
  const app = useApp();
  const update = canUpdateYards(app.session), kind = update ? "Update" : "Inquiry";   // by role, as the reference (SESSION.update)
  const title = `System Wide Map (${kind})`, code = "VHYT99I";
  const [yards, setYards] = useState<YardCount[] | null>(null);
  const [error, setError] = useState("");
  const [is3d, setIs3d] = useState(want3d);
  const [full, setFull] = useState(false);
  const [printing, setPrinting] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  useOwnZoomGuard();                                                  // the map zooms itself: never the browser page or another page's zoom
  useZoom2d(body, !!yards && !is3d, full, "", ".sw2d-fit");           // 2D: wheel / pinch / Ctrl + plus-minus zoom the line map, a drag pans it
  const printBox = useRef<HTMLDivElement>(null);
  const gen = useRef(0);

  const reading = useRef(false);
  // one read at a time: ReFresh while the fleet is still coming is not a second request. A failed read still draws the map (the
  // counts it had, or none), with the reason above it.
  const read = useCallback((fresh: boolean) => {
    if (reading.current) return;
    reading.current = true; const g = ++gen.current; setError("");
    fetchFleet(fresh).then(f => { if (g === gen.current) setYards(yardCounts(f)); })
      .catch(e => { if (g === gen.current) { setError(e instanceof Error ? e.message : String(e)); setYards(y => y ?? []); } })
      .finally(() => { reading.current = false; });
  }, []);
  useEffect(() => { read(true); }, [read]);

  const choose3d = useCallback((on: boolean) => { setIs3d(on); try { window.localStorage.setItem("maris.mv.map3d", on ? "3d" : "2d"); } catch { /* storage unavailable */ } }, []);
  const openYard = useCallback((yard: string) => app.open({ kind: "map", yard, shop: false, label: "Yard Map", ...(update ? { mode: "update" as const } : {}) }), [app, update]);

  // Print (as the yard maps): the flat map goes to the browser's printer under this screen's title, drawn off screen in 3D
  useEffect(() => {
    if (!printing) return;
    let f2 = 0;
    const f1 = requestAnimationFrame(() => { f2 = requestAnimationFrame(() => {
      const cv = printBox.current; if (cv) printCanvas(cv, `${code} - ${title}`, { keepLook: true });
      setPrinting(false);
    }); });
    return () => { cancelAnimationFrame(f1); cancelAnimationFrame(f2); };
  }, [printing]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /input|select|textarea/i.test(e.target.tagName)) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && full) setFull(false);
      else if (e.key === "f" || e.key === "F") setFull(f => !f);
      else if (e.key === "v" || e.key === "V") choose3d(!is3d);
    };
    addEventListener("keydown", on); return () => removeEventListener("keydown", on);
  }, [full, is3d, choose3d]);

  const buttons: MapButton[] = [
    { id: "refresh", label: "ReFresh", key: "F", run: () => read(true) },
    { id: "print", label: "Print", key: "P", run: () => setPrinting(true) },
  ];
  const exit: MapButton = { id: "exit", label: "Return", key: "R", run: () => app.back() };
  // the header reads a yard map's drawing; this map has no legend (the reference shows no car colour legend on it) and no links
  const drawing = useMemo(() => ({ title, code, kind, legend: [], legendHead: "", links: [] }) as unknown as Drawing, [title, kind]);

  const stage = (
    <div className="ym-scope h-full" data-testid="system-wide-map">
      <div className="frame mvx-frame h-full">
        <section className="view mvx-view mv-view h-full">
          <section className={`mv${full ? " fs fs-css" : ""} h-full${is3d ? " is3d" : ""}`} aria-label={`${title} ${code}`}>
            <MapHeader drawing={drawing} shop={false} update={update} buttons={buttons} exit={exit} links={[]} onLink={() => {}}
              full={full} onFull={() => setFull(f => !f)} is3d={is3d} onMode={choose3d} can3d size="fit" onSize={() => {}} />
            <div ref={body} className="mv-body relative h-full overflow-hidden">
              {error && <p role="alert" className="absolute left-1/2 top-6 z-10 -translate-x-1/2 rounded-lg bg-red-50 px-4 py-2 text-[13px] font-semibold text-red-800">The fleet could not be read from MARIS: {error}</p>}
              {yards && !yards.length && !error && <p role="status" className="absolute left-1/2 top-6 z-10 -translate-x-1/2 rounded-lg bg-amber-50 px-4 py-2 text-[13px] font-semibold text-amber-900">MARIS sent no cars for any yard, so no yard has a label.</p>}
              {!yards && !error && <p role="status" className="absolute left-1/2 top-1/3 -translate-x-1/2 text-[14px] font-semibold text-slate-600">Loading the map…</p>}
              {yards && !is3d && <SystemWideMap2D yards={yards} onOpen={openYard} />}
              {yards && is3d && (
                <Suspense fallback={<p role="status" className="p-6 text-[14px] font-semibold text-slate-600">Loading the 3D map…</p>}>
                  <SystemWideMap3D yards={yards} onOpen={openYard} />
                </Suspense>)}
              {printing && yards && createPortal(
                <div ref={printBox} aria-hidden style={{ position: "fixed", left: -100000, top: 0, width: 1100 }}><SystemWideMap2D yards={yards} onOpen={() => {}} /></div>, document.body)}
            </div>
          </section>
        </section>
      </div>
    </div>
  );

  return (
    <>
      <PageHead title={title} code={code} />
      {full
        ? <div className="fixed inset-0 z-[6000] bg-[#eef3f8] dark:bg-[#08121d]">{stage}</div>
        : <div className="mx-2 mb-6 h-[calc(100vh-200px)] min-h-[420px] overflow-hidden rounded-2xl">{stage}</div>}
    </>
  );
}
