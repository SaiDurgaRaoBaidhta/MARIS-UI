/* Event and incident log (old VHIE01I), its printer selection (VHIE02I, also opened by the work sheet VHIE03I and the event
 * detail VHIE04I) and the train or car look-up (VHIE06I), drawn as the old screens (BoundScreen) with their widgets bound by
 * their EGL names, as the old VHIE0xIConnections bound them (tools/egl-connections.mjs VHIE01I …). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { consistCars, consistOfCar, listIncidents, printIncidents, printers, revenueDate, type IncidentLog, type Printer } from "./api";
import { errText as text } from "@/shared/lib/errors";

/** the shared helpers, under the names this module's pages import */
export { text };
/** the old screens show MM-DD-YYYY; the API takes yyyy-MM-dd */
export const mdy = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(5, 7)}-${iso.slice(8, 10)}-${iso.slice(0, 4)}` : iso;
export const iso = (d: string) => {
  const s = d.trim(), m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : s;
};

/* what the log shows, kept while a child screen (VHSV06I, VHIE02I) is open over it */
const kept: { from: string; to: string; log: IncidentLog | null; child: boolean } = { from: "", to: "", log: null, child: false };

/** VHIE01I – Revenue Incident Log: the incidents of a date range (VHIE01A); a row opens the car's incident (VHSV06I) */
export function IncidentLogPage() {
  const app = useApp();
  const p = usePageParams<{ from: string; to: string; list: boolean }>();
  const [back] = useState(() => kept.child);   // back from a child screen: what it showed
  useEffect(() => { kept.child = false; }, []);
  const [from, setFrom] = useState(p.from ? mdy(p.from) : back ? kept.from : "");
  const [to, setTo] = useState(p.to ? mdy(p.to) : back ? kept.to : "");
  const [log, setLog] = useState<IncidentLog | null>(back ? kept.log : null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { from, to, log }); }, [from, to, log]);

  const list = async (f = from, t = to) => {
    setBusy(true);
    try { const l = await listIncidents(iso(f), iso(t)); setLog(l); if (l.message) app.toast(l.message); }
    catch (e) { setLog(null); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  // opening: the revenue date (VHIE01IS-REVTIME); from the work sheet its date, listed at once (FROM-VHIE03I -> List)
  useEffect(() => {
    if (back) return;
    if (p.from) { if (p.list) void list(mdy(p.from), mdy(p.to ?? p.from)); return; }
    revenueDate().then(r => { setFrom(f => f || mdy(r.revenueDate)); setTo(t => t || mdy(r.revenueDate)); }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const rows = log?.incidents ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: from }, Text2: { value: to },
    VAGen_Container_Details_DATA_ROW: { rows: rows.map(i => [i.revenueDate, i.incident, i.car, i.status, i.symptom, i.time, i.speed, i.direction, i.location, i.consist, i.narrative]),
      selected: [0] },
  }), [from, to, rows]);
  return (
    <BoundScreen code="VHIE01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setFrom(String(v)); if (w === "Text2") setTo(String(v)); }}
      onSelect={(w, i) => {
        const r = rows[i - 1];   // VHIE01IS-MOVE: the car's incident (VHSV06I); closing it clears the selection
        if (w === "VAGen_Container_Details_DATA_ROW" && r) { kept.child = true; app.open({ kind: "screen", key: "egl:VHSV06I", label: "Car Inquiry", params: { car: r.car, incident: r.incident, whichGui: "VHIE01" } }); }
      }}
      onPress={w => {
        if (w === "Push_Button3") return void list();
        if (w === "Push_Button2") { kept.child = true; return app.open({ kind: "screen", key: "egl:VHIE02I", label: "Reports Criteria Selection", params: { from: iso(from), to: iso(to), report: "INCLOG" } }); }
        if (w === "Push_Button1") return app.back();
      }} />
  );
}

/** VHIE02I – printer selection for a report: the log (INCLOG, VHIE02A); the work sheet's (VHIE03I) and an event's (VHIE04I) */
export function ReportPrinterPage() {
  const app = useApp();
  const { from = "", to = "", report = "INCLOG" } = usePageParams<{ from: string; to: string; report: string }>();
  const [list, setList] = useState<Printer[]>([]);
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { printers().then(setList).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: mdy(from) }, Text2: { value: mdy(to) },
    Container_Details1: { rows: list.map(p => [p.description, p.vtam]), selected: [printer] },
    Push_Button2: { enabled: printer > 0 },
  };
  const submit = async () => {
    const p = list[printer - 1]; if (!p) return;
    // the work sheet's (VHIE02B) and an event's (VHIE02C) printed reports have no clean API yet
    if (report !== "INCLOG") return app.toast("Printing this report is not available yet.", "err");
    setBusy(true);
    try { const r = await printIncidents(from, to, p.vtam); setPrinter(0); await app.info(r.message, "Information Message"); }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHIE02I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "Container_Details1") setPrinter(i); }}
      onPress={w => {
        if (w === "Push_Button2") return void submit();
        if (w === "Push_Button4") return setPrinter(0);
        if (w === "Push_Button1") return app.back();
      }} />
  );
}

const CAR_FIELDS = ["Text14", "Text15", "Text16", "Text17", "Text18", "Text19", "Text20", "Text21", "Text22", "Text23"];

/** VHIE06I – Train or Car Look Up: the train of a car (VHIE03H), then its cars (VHIE06A) */
export function ConsistLookupPage() {
  const app = useApp();
  const [car, setCar] = useState(""), [train, setTrain] = useState(""), [consist, setConsist] = useState("");
  const [cars, setCars] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); setMsg(""); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const findCars = async (c: string) => {
    const r = await consistCars(c);
    setCars(r.cars); if (r.message) setMsg(r.message); else setConsist(r.consist);
  };
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: car }, Text2: { value: train }, Text7: { value: consist }, Text3: { value: msg },
    ...Object.fromEntries(CAR_FIELDS.map((w, i) => [w, { value: cars[i] ?? "" }])),
  };
  return (
    <BoundScreen code="VHIE06I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setCar(String(v)); if (w === "Text7") setConsist(String(v)); }}
      onPress={w => {
        // Find Train: the car's train, then its cars at once (VHIE06-CAR-NO -> CLICK-FIND-CARS)
        if (w === "Push_Button3") return void run(async () => {
          const r = await consistOfCar(car);
          if (r.message) { setMsg(r.message); setTrain(""); return; }
          setTrain(r.consist); setConsist(r.consist); await findCars(r.consist);
        });
        if (w === "Push_Button4") return void run(() => findCars(consist));
        if (w === "Push_Button2") { setCar(""); setTrain(""); setConsist(""); setCars([]); setMsg(""); return; }
        if (w === "Push_Button1") return app.back();
      }} />
  );
}
