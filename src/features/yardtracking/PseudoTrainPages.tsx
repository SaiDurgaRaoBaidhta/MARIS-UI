/* Pseudo train pages on the clean API:
 * - PseudoTrainPage: old VHYT09I (pseudo status train), PseudoPrintPage its printer window VHYT01I, both drawn as the old
 *   screens (BoundScreen). Takes yrdTrkgYrd from the screen that opens it (the maps, VHYT12I).
 * - HaywardYardMapPage: old Vhyt07i, the Hayward yard map; a track opens its detail (VHYT08I), Pseudo Status Train
 *   VHYT09I, Print VHYT24I, each with the yard the old screen passes.
 * - ConsistVerifyPage: old VHYT12I (drawn as the old screen), verify / reset a pseudo train for the cars the car move window picked (?yrdTrkgYrd,
 *   yrdSubLoc, fromPos, toPos). The old prompts are asked here and the answers sent back.
 * Messages, yards, colours and prompts all come from the middleware (the old screens' own texts). */
import { useCallback, useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { PageHead } from "@/shared/ui/PageHead";
import { useApp } from "@/shared/lib/app-state";
import { useLink } from "./bound";
import {
  haywardYardMap, openVerify, printPseudoTrains, pseudoOptions, pseudoPrinters, pseudoTrains, resetConsist, verifyConsist,
  type HaywardYardMap, type Printer, type PseudoOptions, type PseudoReport, type VerifyRequest, type VerifyState,
} from "./pseudoApi";

const button = "h-9 rounded-lg border border-slate-300 px-4 font-semibold disabled:opacity-50 dark:border-line-dark";
const panel = "mx-2 mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-line-dark dark:bg-panel-dark";
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** an old screen colour name as CSS: "GREY90" -> 90 % grey, "NAVY" -> navy */
function css(name?: string | null): string | undefined {
  if (!name) return undefined;
  const grey = /^GRE[YA](\d{1,3})$/i.exec(name.replace(/\s+/g, ""));
  if (grey) { const v = Math.round(Number(grey[1]) * 2.55); return `rgb(${v}, ${v}, ${v})`; }
  return name.replace(/\s+/g, "").toLowerCase();
}

function Note({ text, error }: { text?: string | null; error?: boolean }) {
  if (!text || !text.trim()) return null;
  return <p role={error ? "alert" : "status"} className={`mt-3 rounded-lg px-3 py-2 ${error ? "bg-red-50 text-red-800" : "bg-sky-50 text-slate-800"}`}>{text}</p>;
}

/* ---------- VHYT09I + VHYT01I ---------- */

/* VHYT09I's four consists a page (VHYT09IW-CON-1 .. 4): their widgets by EGL name */
const SUF = ["", "1", "2", "3"];
const CAR_W = [7, 11, 16, 8, 12, 13, 9, 14, 15, 10];                   // CAR-NO-1 .. 10
const SUBLOC_W = ["Text2", "Text210", "Text214", "Text215"], YARD_W = ["Text216", "Text2161", "Text2162", "Text2163"];
const kept09: { yard: string; report: PseudoReport | null; page: number; child: boolean; at: string } = { yard: "", report: null, page: 1, child: false, at: "" };

/** old VHYT09I – Pseudo Status Train: the yards (VHYT09A), List (VHYT09B, VHYT09C), four consists a page, Print (VHYT01I) */
export function PseudoTrainPage() {
  const app = useApp();
  const link = useLink();
  const passed = link.yrdTrkgYrd ?? "";
  const top = app.stack[app.stack.length - 1], here = `${top.kind === "screen" ? top.key : top.kind}#${app.stack.length}`;
  // back from VHYT01I: only to the very page that opened it (same key, same place on the path), never a page opened later for another yard
  const [back] = useState(() => kept09.child && !!kept09.report && kept09.at === here);
  const [options, setOptions] = useState<PseudoOptions | null>(null);
  const [yard, setYard] = useState(back ? kept09.yard : "");
  const [report, setReport] = useState<PseudoReport | null>(back ? kept09.report : null);
  const [page, setPage] = useState(back ? kept09.page : 1);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept09, { yard, report, page }); }, [yard, report, page]);

  const list = async (y: string) => {
    setBusy(true);
    try { const r = await pseudoTrains(y); setReport(r); setPage(1); setMsg(r.message); } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => {                                                      // VHYT09IS-INIT: the yards; opened with a yard, listed at once
    kept09.child = false;
    pseudoOptions(passed || undefined).then(o => {
      setOptions(o);
      if (back) return;
      setYard(o.yard); setMsg(o.message);
      if (passed) void list(passed);
    }).catch(e => app.toast(message(e), "err"));
  }, [passed]);   // eslint-disable-line react-hooks/exhaustive-deps

  const yards = options?.yards ?? [];
  const size = options?.pageSize || 4;
  const consists = report?.consists ?? [];
  const pages = report ? Math.max(1, Math.ceil(consists.length / size)) : 0;
  const shown = consists.slice((page - 1) * size, page * size);
  const widgets: Record<string, BoundWidget> = {
    "Drop-down_List1": { items: yards, selected: [Math.max(0, yards.indexOf(yard) + 1)] },
    Text1: { value: msg },
    Text27: { value: report ? String(page) : "" }, Text28: { value: report ? String(pages) : "" }, Text29: { value: report ? String(consists.length) : "" },
    pbList: { enabled: !!yard && !report }, pbClear: { enabled: !!report }, pbPrint: { enabled: !!report?.printable },
    Push_Button2: { enabled: page > 1 }, Push_Button4: { enabled: page < pages },
  };
  for (let k = 0; k < 4; k++) {
    const c = shown[k], s = SUF[k];
    widgets[`Text3${s}`] = { value: c?.consist ?? "" };
    widgets[`Text5${s}`] = { value: c?.dateLastUpdated ?? "" };
    widgets[`Text6${s}`] = { value: c?.timeLastUpdated ?? "" };
    widgets[SUBLOC_W[k]] = { value: c?.track ?? "" };
    widgets[YARD_W[k]] = { value: c?.yard ?? "" };
    for (let j = 0; j < 10; j++) {
      const car = c?.cars.find(x => x.position === j + 1) ?? c?.cars[j];
      widgets[`Text${CAR_W[j]}${s}`] = { value: car?.car ?? "", ...(car?.colour ? { fg: css(car.colour) } : {}) };
      widgets[`Text${17 + j}${s}`] = { value: car?.homeYard ?? "" };
    }
  }
  return (
    <BoundScreen code="VHYT09I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "Drop-down_List1") { setYard(yards[i - 1] ?? ""); setReport(null); } }}
      onPress={w => {
        if (w === "pbList" && yard) return void list(yard);
        if (w === "pbClear") { setReport(null); setPage(1); setMsg(options?.message ?? ""); return; }
        if (w === "Push_Button2" && page > 1) return setPage(page - 1);
        if (w === "Push_Button4" && page < pages) return setPage(page + 1);
        if (w === "pbPrint") { Object.assign(kept09, { child: true, at: here }); return app.open({ kind: "screen", key: "egl:VHYT01I", label: "Pseudo Status Train Report", params: { yrdTrkgYrd: report?.yard || yard } }); }
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** old VHYT01I – Pseudo Status Train Report: the printers (WS70A01), Hard Copy (VHYT01A) for the pseudo train window's yard */
export function PseudoPrintPage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "";
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { pseudoPrinters().then(setPrinters).catch(e => app.toast(message(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const print = async () => {
    const p = printers[sel - 1]; if (!p) return;
    setBusy(true);
    try {
      await printPseudoTrains(yard, p.vtam);
      setSel(0);
      await app.info("The report is sumitted, please go to your local printer to pick up your report", "Information Message");
    } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: yard },
    cntPrinterdet: { rows: printers.map(p => [p.description, p.vtam]), selected: [sel] },
    Push_Button1: { enabled: sel > 0 },
  };
  return (
    <BoundScreen code="VHYT01I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "cntPrinterdet") setSel(i); }}
      onPress={w => {
        if (w === "Push_Button1") return void print();
        if (w === "Push_Button3") { setSel(0); return app.back(); }
      }} />
  );
}

/* ---------- Vhyt07i ---------- */

export function HaywardYardMapPage() {
  const app = useApp();
  const [map, setMap] = useState<HaywardYardMap | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { setMap(await haywardYardMap()); } catch (e) { setError(message(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const open = (code: string, params: Record<string, string>) =>
    app.open({ kind: "screen", key: `egl:${code}?${new URLSearchParams(params)}`, label: code });

  return (
    <div>
      <PageHead title="Hayward Yard Map" code="VHYT07I" />
      <section className={panel} aria-label="Map buttons">
        <div className="flex flex-wrap gap-3">
          <button type="button" className={button} onClick={() => void load()}>Refresh Map</button>
          <button type="button" className={button} disabled={!map} onClick={() => map && open("VHYT09I", { yrdTrkgYrd: map.pseudoTrainYard })}>Pseudo Status Train</button>
          <button type="button" className={button} disabled={!map} onClick={() => map && open("VHYT24I", { yrdTrkgYrd: map.printYard })}>Print</button>
        </div>
        <Note text={error} error />
      </section>
      {map && (
        <section className={panel} aria-label="Tracks">
          {map.tracks.map(t => {
            const spot = map.spots.find(s => s.track === t.track);
            const cars = map.cars.filter(c => c.track === t.track).sort((a, b) => a.position - b.position);
            return (
              <div key={t.track} className="mb-2 flex flex-wrap items-center gap-2">
                <button type="button" className={button} disabled={!spot} onClick={() => open("VHYT08I", { yrdSubLoc: t.track, yrdTrkgYrd: map.yard })}>
                  {spot?.caption ?? t.track}
                </button>
                {cars.map(c => (
                  <span key={c.position} title={`${c.track} spot ${c.position}`} className="rounded px-1.5 py-0.5 font-mono text-sm"
                    style={{ color: css(c.colour), backgroundColor: css(c.background) }}>{c.label}</span>
                ))}
              </div>
            );
          })}
          {map.spots.filter(s => !map.tracks.some(t => t.track === s.track)).map(s => (
            <button key={s.track} type="button" className={`${button} mr-2`} onClick={() => open("VHYT08I", { yrdSubLoc: s.track, yrdTrkgYrd: map.yard })}>{s.caption}</button>
          ))}
        </section>
      )}
    </div>
  );
}

/* ---------- VHYT12I ---------- */

const V_CAR = ["Text4", "Text5", "Text6", "Text7", "Text8", "Text9", "Text10", "Text11", "Text12", "Text13"];
const V_CON = ["Text15", "Text16", "Text17", "Text18", "Text19", "Text20", "Text21", "Text22", "Text23", "Text24"];
const V_LOC = ["Text151", "Text161", "Text171", "Text181", "Text191", "Text201", "Text211", "Text221", "Text231", "Text241"];
const V_HOME = ["Text152", "Text162", "Text172", "Text182", "Text192", "Text202", "Text212", "Text222", "Text232", "Text242"];

/** old VHYT12I – PSEUDO MAKE TRAIN: the cars the car move window picked (VHYT12A), Verify a consist number (VHYT12B, A, D) or
 *  Reset (VHYT12A, E); the old prompts (CON-HAS-CARS, CARS-IN-CON, INVALID-ORIENTATION …) are asked and the answers sent back */
export function ConsistVerifyPage() {
  const app = useApp();
  const link = useLink();
  const base = useMemo<VerifyRequest>(() => ({
    yard: link.yrdTrkgYrd ?? "", track: link.yrdSubLoc ?? "", fromPosition: Number(link.fromPos ?? 0), toPosition: Number(link.toPos ?? 0),
  }), [link.yrdTrkgYrd, link.yrdSubLoc, link.fromPos, link.toPos]);
  const [state, setState] = useState<VerifyState | null>(null);
  const [consist, setConsist] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  /** runs a step; the old prompts are asked and the step sent again with the answer */
  const run = useCallback(async (step: (r: VerifyRequest) => Promise<VerifyState>, extra: Partial<VerifyRequest>, given: Record<string, string>) => {
    setBusy(true);
    try {
      let a = given;
      for (;;) {
        const s = await step({ ...base, ...extra, answers: a });
        if (s.question) {
          setBusy(false);
          const yes = await app.confirm(s.question.text);
          setBusy(true);
          a = { ...a, [s.question.key]: yes ? "yes" : "no" };
          continue;
        }
        if (s.notice) await app.info(s.notice);
        if (s.closed) { app.back(); return; }
        setState(s); setAnswers(a);
        if (s.consist) setConsist(s.consist);
        return;
      }
    } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  }, [app, base]);
  useEffect(() => {                                                       // VHYT12IS-INIT / LOAD-CARS: the cars the car move window passed
    if (base.yard && base.track) void run(openVerify, {}, {});
    else app.toast("Open this window from the car move window (Pseudo MT).");
  }, [run]);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets: Record<string, BoundWidget> = {
    Text2: { value: consist }, "Multi-line_Edit1": { value: state?.message ?? "" },
    Push_Button3: { enabled: !!state?.verifyEnabled }, pbReset: { enabled: !!state?.resetEnabled },
  };
  for (let i = 0; i < 10; i++) {
    const c = state?.cars.find(x => x.position === i + 1) ?? state?.cars[i];
    widgets[V_CAR[i]] = { value: c?.car ?? "", ...(c?.colour ? { fg: css(c.colour) } : {}) };
    widgets[V_CON[i]] = { value: c?.consist ?? "", ...(c?.consistColour ? { fg: css(c.consistColour) } : {}) };
    widgets[V_LOC[i]] = { value: c?.location ?? "" };
    widgets[V_HOME[i]] = { value: c?.homeYard ?? "" };
  }
  return (
    <BoundScreen code="VHYT12I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text2") setConsist(String(v).toUpperCase()); }}
      onPress={w => {
        if (w === "Push_Button3") return void run(verifyConsist, { consist }, answers);
        if (w === "pbReset") return void run(resetConsist, {}, answers);
        if (w === "Push_Button1") return setConsist("");
        if (w === "Push_Button31") return app.open({ kind: "screen", key: `egl:VHYT09I?${new URLSearchParams({ yrdTrkgYrd: base.yard })}`, label: "VHYT09I", params: { yrdTrkgYrd: base.yard } });
        if (w === "Push_Button2") return app.back();
      }} />
  );
}
