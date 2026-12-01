/* Vehicle status (old VHSV01I criteria with its report VHSV02I) and vehicle history (VHSV04I with VHSV05I), drawn as the
 * old screens (BoundScreen). The criteria screens: VHSV011 proposes the dates (/vehicle-status/options), WS70A01 the
 * printers; Display checks the car (VHINC6A) and opens the report, whose …IS-RETDATA (VHSV02A / VHSV05A) reads the car and
 * its incidents (/vehicle-status, /vehicle-history); Print (VHSV012) is on once a printer is picked. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  printVehicleHistory, printVehicleStatus, vehicleHistory, vehicleHistoryNarrative, vehicleHistoryRepair, vehicleHistoryRepairs, vehicleStatus,
  vehicleStatusConsist, vehicleStatusNarrative, vehicleStatusOptions,
  type Repair, type RepairDetails, type VehicleCriteria, type VehicleReport, type VehicleStatusOptions,
} from "./api";
import { at, keeper, pick, printerRows, text } from "./bound";
import { toIso, toMdy } from "./dates";

const SUBMITTED = "The report has been sumitted. Please go to your local printer to pick up your report.";
const kept = { status: keeper<VehicleCriteria>(), history: keeper<VehicleCriteria>() };

function useCriteria(status: boolean) {
  const app = useApp();
  const [o, setO] = useState<VehicleStatusOptions | null>(null);
  const empty = (x: VehicleStatusOptions | null): VehicleCriteria =>
    ({ ...(status ? { report: 1, deferredItems: "" } : {}), car: "", fromDate: toMdy(x?.fromDate), toDate: toMdy(x?.toDate), sympFrom: "", sympTo: "" });
  const store = status ? kept.status : kept.history;
  const [c, setC] = useState<VehicleCriteria>(() => store.take() ?? empty(null));
  useEffect(() => { store.settled(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { store.save(c); }, [c, store]);
  const init = () => vehicleStatusOptions().then(x => { setO(x); setC(v => v.fromDate ? v : { ...v, fromDate: toMdy(x.fromDate), toDate: toMdy(x.toDate) }); })
    .catch(e => app.toast(text(e), "err"));
  useEffect(() => { void init(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  /** the criteria as the API takes them: the car trimmed, the dates yyyy-MM-dd */
  const sent = (): VehicleCriteria => ({ ...c, car: c.car.trim(), fromDate: toIso(c.fromDate), toDate: toIso(c.toDate) });
  return { o, c, setC, sent, clear: () => setC(empty(o)) };
}

function usePrinter() {
  const [sel, setSel] = useState(0);
  return { sel, setSel };
}

/** VHSV01I – Status Vehicle Report Criteria */
export function VehicleStatusPage() {
  const app = useApp();
  const { o, c, setC, sent, clear } = useCriteria(true);
  const { sel, setSel } = usePrinter();
  const [busy, setBusy] = useState(false);
  const printers = o?.printers ?? [];
  const defs = o?.deferredItems ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtCarno: { value: c.car }, txtFromdate: { value: c.fromDate }, txtTodate: { value: c.toDate },
    txtSympcdfrom: { value: c.sympFrom }, txtSympcdto: { value: c.sympTo },
    rbtReportSel: { selected: [c.report ?? 1] },
    // Deferred Items only for Open/Deferred Incidents (VHSV01IS-CHK-IDX: ENABLE- / DISABLE-DEFITEMS)
    cmbDefitems: { items: defs, selected: [at(defs, c.deferredItems ?? "")], enabled: c.report === 2 },
    cntPrinter: { rows: printerRows(printers), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [c, defs, printers, sel, busy]);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const F: Record<string, keyof VehicleCriteria> = { txtCarno: "car", txtFromdate: "fromDate", txtTodate: "toDate", txtSympcdfrom: "sympFrom", txtSympcdto: "sympTo" };
  return (
    <BoundScreen code="VHSV01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setC(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "rbtReportSel") setC(x => ({ ...x, report: i, deferredItems: "" }));
        if (w === "cmbDefitems") setC(x => ({ ...x, deferredItems: pick(defs, i) }));
        if (w === "cntPrinter") setSel(i);
      }}
      onPress={w => {
        if (w === "pbtDisplay") return void run(async () => {
          const r = await vehicleStatus(sent());
          kept.status.leave();
          app.open({ kind: "screen", key: "egl:VHSV02I", label: r.title || "Vehicle Status", params: { report: r } });
        });
        if (w === "pbtHardcopy") return void run(async () => {
          const p = printers[sel - 1]; if (!p) return;
          const m = await printVehicleStatus(sent(), p.vtam);
          setSel(0); await app.info(m.message || SUBMITTED, "Information Message");
        });
        if (w === "pbtClear") { clear(); setSel(0); return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

const carWidgets = (r: VehicleReport | undefined): Record<string, BoundWidget> => {
  const c = r?.car;
  return {
    txtATO: { value: c?.ato ?? "" }, txtLoc: { value: c?.location ?? "" }, txtHomeyrd: { value: c?.homeYard ?? "" }, txtWar: { value: c?.warranty ?? "" },
    txtMTBI: { value: c ? String(c.mtbi) : "" }, txtCamera: { value: c?.camera ?? "" },
  };
};

/** VHSV02I – the vehicle status report: the car, its incidents a step at a time (Prv / Nxt: VHNARX, VHSV02C), the
 * incident's narrative and its consist's cars */
export function VehicleStatusReportPage() {
  const app = useApp();
  const { report } = usePageParams<{ report: VehicleReport }>();
  const incidents = report?.incidents ?? [];
  const [ii, setIi] = useState(0);
  const [narr, setNarr] = useState<string[]>([]);
  const [consist, setConsist] = useState<{ consist: string; cars: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const show = async (i: number) => {
    setIi(i); setNarr([]); setConsist(null);
    const inc = incidents[i]; if (!inc) return;
    setBusy(true);
    try {
      setNarr(await vehicleStatusNarrative(inc.incident));
      setConsist(inc.consist ? await vehicleStatusConsist(inc) : null);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => { if (incidents.length) void show(0); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const c = report?.car;
  const widgets: Record<string, BoundWidget> = {
    ...carWidgets(report),
    txtCarNo: { value: c ? `${c.softwareMarked ? "$" : ""}${c.car}` : "" }, txtVehstat: { value: c?.status ?? "" },
    txtHrslastpm: { value: c ? String(c.hoursFromLastPm) : "" }, txtNextschdpm: { value: c?.nextPm ?? "" }, txtCurrschdpm: { value: c?.currentPm ?? "" },
    txtWashOverdue: { value: c ? String(c.washOverdueDays) : "" }, cumHrsTxt: { value: c ? String(c.cumulativeHours) : "" }, txtDateCarBrit1: { value: toMdy(c?.lastWash) },
    txtTotalincd: { value: String(incidents.length) },
    cntIncdreprdet: { rows: incidents.map(i => [i.incident, toMdy(i.date), i.time, i.symptom, i.location, i.direction, i.status, String(i.hours), i.deferredPriority]),
      selected: [incidents.length ? ii + 1 : 0] },
    cntIncdNarr: { rows: narr.map(n => [n]), selected: [0] },
    txtConDashNo: { value: consist?.consist ?? "" },
    ...Object.fromEntries(Array.from({ length: 10 }, (_, k) => [`txtCar${k + 1}`, { value: consist?.cars[k] ?? "" }])),
    pbtPrv: { enabled: ii > 0 && !busy }, pbtNxt: { enabled: ii < incidents.length - 1 && !busy },
    // Maint Actions (VHVM11I): the old button starts off and nothing turns it on
    pbtUpdate3: { enabled: false },
  };
  return (
    <BoundScreen code="VHSV02I" widgets={widgets} busy={busy} title={report?.title || undefined}
      onSelect={(w, i) => { if (w === "cntIncdreprdet" && i > 0) void show(i - 1); }}
      onPress={w => {
        if (w === "pbtPrv" && ii > 0) return void show(ii - 1);
        if (w === "pbtNxt" && ii < incidents.length - 1) return void show(ii + 1);
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHSV04I – History Vehicle Report Criteria */
export function VehicleHistoryPage() {
  const app = useApp();
  const { o, c, setC, sent, clear } = useCriteria(false);
  const { sel, setSel } = usePrinter();
  const [busy, setBusy] = useState(false);
  const printers = o?.printers ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtCarno: { value: c.car }, txtFromdate: { value: c.fromDate }, txtTodate: { value: c.toDate },
    txtSympcdfrom: { value: c.sympFrom }, txtSympcdto: { value: c.sympTo },
    cntPrinter: { rows: printerRows(printers), selected: [sel] },
    pbtPrint: { enabled: sel > 0 && !busy },
  }), [c, printers, sel, busy]);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const F: Record<string, keyof VehicleCriteria> = { txtCarno: "car", txtFromdate: "fromDate", txtTodate: "toDate", txtSympcdfrom: "sympFrom", txtSympcdto: "sympTo" };
  return (
    <BoundScreen code="VHSV04I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setC(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "cntPrinter") setSel(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return void run(async () => {
          const r = await vehicleHistory(sent());
          kept.history.leave();
          app.open({ kind: "screen", key: "egl:VHSV05I", label: r.title || "Vehicle History", params: { report: r } });
        });
        if (w === "pbtPrint") return void run(async () => {
          const p = printers[sel - 1]; if (!p) return;
          const m = await printVehicleHistory(sent(), p.vtam);
          setSel(0); await app.info(m.message || SUBMITTED, "Information Message");
        });
        if (w === "pbtClear") { clear(); setSel(0); return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHSV05I – the vehicle history report: an incident at a time (VHSV05F narrative, VHSV05C repairs), a repair at a time
 * (VHNARY narrative, VHSV05D components) */
export function VehicleHistoryReportPage() {
  const app = useApp();
  const { report } = usePageParams<{ report: VehicleReport }>();
  const incidents = report?.incidents ?? [];
  const [ii, setIi] = useState(0);
  const [narr, setNarr] = useState<string[]>([]);
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [ri, setRi] = useState(0);
  const [details, setDetails] = useState<RepairDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const showRepair = (incident: string, list: Repair[], i: number) => run(async () => {
    setRi(i); setDetails(null);
    if (list[i]) setDetails(await vehicleHistoryRepair(incident, list[i].document));
  });
  const showIncident = (i: number) => run(async () => {
    setIi(i); setNarr([]); setRepairs([]); setRi(0); setDetails(null);
    const inc = incidents[i]; if (!inc) return;
    setNarr(await vehicleHistoryNarrative(inc.incident));
    const list = await vehicleHistoryRepairs(inc.incident);
    setRepairs(list);
    if (list.length) setDetails(await vehicleHistoryRepair(inc.incident, list[0].document));
  });
  useEffect(() => { if (incidents.length) void showIncident(0); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const c = report?.car, inc = incidents[ii], rp = repairs[ri];
  const widgets: Record<string, BoundWidget> = {
    ...carWidgets(report),
    txtCarno: { value: c ? `${c.softwareMarked ? "$" : ""}${c.car}` : "" }, txtVehstatus: { value: c?.status ?? "" },
    txtHrsFromLastPM: { value: c ? String(c.hoursFromLastPm) : "" }, Text2: { value: c ? String(c.cumulativeHours) : "" },
    Text1: { value: c ? String(c.washOverdueDays) : "" },
    txtIncdNo: { value: inc?.incident ?? "" }, txtDateincd: { value: toMdy(inc?.date) }, txtTimeincd: { value: inc?.time ?? "" },
    txtSympcd: { value: inc?.symptom ?? "" }, txtIncdloc: { value: inc?.location ?? "" }, txtDir: { value: inc?.direction ?? "" },
    txtIncdstat: { value: inc?.status ?? "" }, txtDef: { value: inc?.deferredPriority ?? "" }, txtCumHrs: { value: inc ? String(inc.hours) : "" },
    txtDef1: { value: inc?.pmTeam ?? "" },
    cntIncdNarr: { rows: narr.map(n => [n]), selected: [0] },
    txtReprdocno: { value: rp ? String(rp.document) : "" }, txtSystemsub: { value: rp ? `${rp.system}/${rp.subSystem}` : "" },
    txtReprdispcd: { value: rp?.disposition ?? "" }, txtSernoon: { value: rp?.serialOn ?? "" }, txtSernooff: { value: rp?.serialOff ?? "" },
    txtPrtctlno: { value: rp?.partControl ?? "" },
    cntReprNarr: { rows: (details?.narrative ?? []).map(n => [n]), selected: [0] },
    cntCmpntDetails: { rows: (details?.components ?? []).map(x => [String(x.document), x.component, x.serialOff, x.disposition, x.fault]), selected: [0] },
    pbtIncdprev: { enabled: ii > 0 && !busy }, pbtIncdnext: { enabled: ii < incidents.length - 1 && !busy },
    pbtNarrprev: { enabled: ri > 0 && !busy }, pbtNarrnext: { enabled: ri < repairs.length - 1 && !busy },
  };
  return (
    <BoundScreen code="VHSV05I" widgets={widgets} busy={busy} title={report?.title || undefined}
      onPress={w => {
        if (w === "pbtIncdprev" && ii > 0) return void showIncident(ii - 1);
        if (w === "pbtIncdnext" && ii < incidents.length - 1) return void showIncident(ii + 1);
        if (w === "pbtNarrprev" && ri > 0 && inc) return void showRepair(inc.incident, repairs, ri - 1);
        if (w === "pbtNarrnext" && ri < repairs.length - 1 && inc) return void showRepair(inc.incident, repairs, ri + 1);
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
