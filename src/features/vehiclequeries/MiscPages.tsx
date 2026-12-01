/* Vehicle queries drawn as the old screens (BoundScreen): consist orientation report (VHCO01I), D and C sheet reprint
 * (VHDC01I), SCRAM report (VHSCM1I) and car status change (VHCHG1I). Texts, choices and messages come from the middleware. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import {
  carStatus, changeCarStatus, dncOptions, orientationOptions, printDnc, printOrientation, scramOptions, scramReport, statusChangeOptions,
  type CarStatus, type DncOptions, type OrientationOptions, type ScramOptions, type ScramReport, type StatusChangeOptions,
} from "./miscApi";
import { at, pick, text } from "./bound";
import { toIso, toMdy } from "./dates";

function useBusy() {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  return { app, busy, run };
}

/** VHCO01I – Consist Orientation Criteria: consist range and revenue dates (VHCO1I-REV-DATE2: VHHPMA3, VHSV011), the
 * printers (WS70A01); Print (VHCO011) once a printer is picked */
export function ConsistOrientationPage() {
  const { app, busy, run } = useBusy();
  const [o, setO] = useState<OrientationOptions | null>(null);
  const [f, setF] = useState({ from: "", to: "", fromDate: "", toDate: "" });
  const [sel, setSel] = useState(0);
  const load = () => orientationOptions().then(x => { setO(x); setF({ from: "", to: "", fromDate: toMdy(x.fromDate), toDate: toMdy(x.toDate) }); }).catch(e => app.toast(text(e), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const printers = o?.printers ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtFromdate: { value: f.from }, txtTodate: { value: f.to }, Text2: { value: f.fromDate }, Text3: { value: f.toDate },
    Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [f, printers, sel, busy]);
  const F: Record<string, keyof typeof f> = { txtFromdate: "from", txtTodate: "to", Text2: "fromDate", Text3: "toDate" };
  return (
    <BoundScreen code="VHCO01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setF(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setSel(i); }}
      onPress={w => {
        if (w === "pbtHardcopy") return void run(async () => {
          const p = printers[sel - 1]; if (!p) return;
          const r = await printOrientation({ from: f.from.trim(), to: f.to.trim(), fromDate: toIso(f.fromDate), toDate: toIso(f.toDate), printer: p.vtam });
          setSel(0);
          await app.info(r.message || "The report is submited, please go to your local printer to pick up your report", "Information Message");
        });
        if (w === "Push_Button1") { setSel(0); void load(); return; }
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** VHDC01I – Reprint D & C Sheet: a blank form (Y/N) or a car's / incident's sheet; OK (VHDC012, PRINTBLANKDNC / VHDC013,
 * PRINTDNC) once a printer is picked (VHDC01IS-HARD-COPY), then cleared */
export function DncSheetPage() {
  const { app, busy, run } = useBusy();
  const [o, setO] = useState<DncOptions | null>(null);
  const [f, setF] = useState({ blank: "N", car: "", incident: "" });
  const [sel, setSel] = useState(0);
  useEffect(() => { dncOptions().then(x => { setO(x); setF(v => ({ ...v, blank: x.no })); }).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const printers = o?.printers ?? [];
  const clear = () => { setF({ blank: o?.no ?? "N", car: "", incident: "" }); setSel(0); };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: f.blank }, Text2: { value: f.car }, Text3: { value: f.incident },
    Container_Details1: { rows: printers.map(p => [p.location, p.vtam]), selected: [sel] },
    Push_Button1: { enabled: sel > 0 && !busy },
  }), [f, printers, sel, busy]);
  const F: Record<string, keyof typeof f> = { Text1: "blank", Text2: "car", Text3: "incident" };
  return (
    <BoundScreen code="VHDC01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setF(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setSel(i); }}
      onPress={w => {
        if (w === "Push_Button1") return void run(async () => {
          const p = printers[sel - 1]; if (!p) return;
          setSel(0);   // VHDC01I-VALIDATE: the printer deselected, OK off
          const r = await printDnc({ blankForm: f.blank.trim(), car: f.car.trim(), incident: f.incident.trim(), printer: p.vtam });
          await app.info(r.message || "You are printing the D and C sheet now, Please pick up it from your selected printer.", "Information Message");
          clear();
        });
        if (w === "Push_Button2") return clear();
        if (w === "Push_Button3") { clear(); return app.back(); }
      }} />
  );
}

/** VHSCM1I – SCRAM Report: schedule day and time (VHSCM1IS-CLEAR: VHXREVA, VHSCM1A), List Details (VHSCM1B) shows a home
 * yard at a time with Prv / Nxt and the totals per yard provided for */
export function ScramPage() {
  const { app, busy, run } = useBusy();
  const [, setO] = useState<ScramOptions | null>(null);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [report, setReport] = useState<ScramReport | null>(null);
  const [yi, setYi] = useState(0);
  const load = () => scramOptions().then(x => { setO(x); setDay(x.day); setTime(x.time); }).catch(e => app.toast(text(e), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const yards = report?.yards ?? [];
  const yard = yards[yi];
  const show = (i: number) => { setYi(i); const m = yards[i]?.message; if (m) app.toast(m); };
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      txtDay: { value: day }, txtTime: { value: time },
      cntScram: { rows: (yard?.rows ?? []).map(r => [r.homeYard, ...r.cells.map(String)]), selected: [0] },
      pbtPrv: { enabled: !!report && yi > 0 }, pbtNxt: { enabled: !!report && yi < yards.length - 1 },
    };
    for (let k = 0; k < 4; k++) {
      const t = yard?.totals[k];
      w[`txtSched${k + 1}`] = { value: t ? String(t.scheduled) : "" };
      w[`txtActual${k + 1}`] = { value: t ? String(t.actual) : "" };
      w[`txtDiff${k + 1}`] = { value: t ? String(t.difference) : "" };
    }
    return w;
  }, [day, time, yard, report, yi, yards.length]);
  return (
    <BoundScreen code="VHSCM1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtDay") setDay(String(v)); if (w === "txtTime") setTime(String(v)); }}
      onPress={w => {
        if (w === "pbtList") return void run(async () => {
          const r = await scramReport(day.trim(), time.trim());
          setReport(r); setYi(0);
          const m = r.yards[0]?.message; if (m) app.toast(m);
        });
        if (w === "pbtPrv" && yi > 0) return show(yi - 1);
        if (w === "pbtNxt" && yi < yards.length - 1) return show(yi + 1);
        if (w === "pbtClear") { setReport(null); setYi(0); void load(); return; }
        // Print: the old screen wires nothing to it
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHCHG1I – Change Car Status: the car's status is read when the car field is left (VHVM1A2); Update (VHVM1A1) after the
 * old question; the new status and Update are on only once a car has been read */
export function CarStatusChangePage() {
  const { app, busy, run } = useBusy();
  const [o, setO] = useState<StatusChangeOptions | null>(null);
  const [car, setCar] = useState("");
  const [cur, setCur] = useState<CarStatus | null>(null);
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => { statusChangeOptions().then(x => { setO(x); setMsg(x.message); }).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const statuses = o?.statuses ?? [];
  const read = () => {
    if (!car.trim()) return;
    void run(async () => {
      setCur(null);
      try { const c = await carStatus(car.trim()); setCur(c); setMsg(c.message); if (c.message) app.toast(c.message); }
      catch (e) { setMsg(text(e)); app.toast(text(e), "err"); }
    });
  };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: car }, Text2: { value: cur?.status ?? "" }, Text3: { value: cur?.previousStatus ?? "" }, txtMsg: { value: msg },
    "Drop-down_List1": { items: statuses, selected: [at(statuses, status)], enabled: !!cur },
    Push_Button1: { enabled: !!cur && !!status && !busy },
  }), [car, cur, msg, statuses, status, busy]);
  return (
    <BoundScreen code="VHCHG1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") { setCar(String(v)); setCur(null); } }}
      onCommit={w => { if (w === "Text1") read(); }}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setStatus(pick(statuses, i)); }}
      onPress={w => {
        if (w === "Push_Button1" && cur) return void run(async () => {
          if (!(await app.confirm(o?.question || "DO YOU WISH TO MAKE THIS CHANGE"))) return;
          const r = await changeCarStatus(car.trim(), status);
          setMsg(r.message); app.toast(r.message, "ok");
          setCur(await carStatus(car.trim()));
        });
        if (w === "Push_Button2") { setCar(""); setCur(null); setStatus(""); setMsg(o?.message ?? ""); return; }
        if (w === "Push_Button3") return app.back();
      }} />
  );
}
