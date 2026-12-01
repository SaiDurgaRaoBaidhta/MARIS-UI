/* Preventive maintenance reports on the clean API (/api/v1/preventive-maintenance), drawn as the old screens: VHHPM1I (the
 * criteria, the printers and Hard Copy) and its five report windows VHHPR1I, VHHPM2I, VHPMR1I, VHHPD1I and VHHPD2I. Each page
 * is the old screen's layout (BoundScreen) with its widgets bound by their EGL names, as VHxxxxIConnections bound them
 * (tools/egl-connections.mjs VHHPM1I …). Display opens the chosen report's window over the criteria, as the old screen did. */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { REPORTS, fetchOptions, fetchReport, printReport, type Criteria, type Options, type PmCar, type PmReport, type ReportId } from "./api";
import { toMdy } from "./dates";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const str = (v: unknown) => v == null ? "" : String(v);

/** the report windows, by the old radio option (1-5) */
const WINDOWS: [code: string, label: string][] = [["VHHPR1I", "PM Hours by Home Yard"], ["VHHPM2I", "PM Hours with MTBI"], ["VHPMR1I", "PM Hours by PM Type"],
  ["VHHPD1I", "PM Hours Descending"], ["VHHPD2I", "Hours to Next PM"]];

const EMPTY: Criteria = { homeYard: "ALL", location: "ALL", pmType: "ALL", carFrom: "", carTo: "", hoursFrom: "", hoursTo: "" };
/* the criteria kept while a report window is open over them */
const kept: { c: Criteria; rpt: number; picked: boolean } = { c: EMPTY, rpt: 1, picked: false };

/** VHHPM1I – Home Yard Vehicle PM Status - Criteria */
export function PrevMaintPage() {
  const app = useApp();
  const [o, setO] = useState<Options | null>(null);
  const [c, setC] = useState<Criteria>(kept.c);
  const [rpt, setRpt] = useState(kept.rpt);
  const [printer, setPrinter] = useState(0);
  const [picked, setPicked] = useState(kept.picked);   // VHHPMIS-SELECT runs only when a report is picked
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { c, rpt, picked }); }, [c, rpt, picked]);
  // opening: the printers (VHHPM1IS-PRINTER: WS70A01) and the dates (VHHPM1I-REV-DATE: VHHPMA3, VHHPMA2)
  useEffect(() => { fetchOptions().then(setO).catch(e => app.toast(text(e), "err")); }, [app]);

  const printers = o?.printers ?? [];
  // VHHPMIS-SELECT: report 5 asks for a current location instead of a home yard; report 3's PM criteria (Group_Box2)
  // VHHPM1IS-HARD-COPY: a printer picked enables Hard Copy and disables Display
  const widgets: Record<string, BoundWidget> = {
    Radio_Button_Set1: { selected: [rpt] },
    "Drop-down_List1": { value: c.homeYard, visible: !picked || rpt !== 5 }, Label1: { visible: !picked || rpt !== 5 },
    "Drop-down_List11": { value: c.location, visible: !picked || rpt === 5 }, Label11: { visible: !picked || rpt === 5 },
    "Drop-down_List2": { value: c.pmType }, Text1: { value: c.carFrom }, Text2: { value: c.carTo }, Text4: { value: c.hoursFrom }, Text5: { value: c.hoursTo },
    Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [printer] },
    pbtHardcopy: { enabled: printer > 0 }, pbtDisplay: { enabled: printer === 0 },
  };
  const field: Record<string, keyof Criteria> = { "Drop-down_List1": "homeYard", "Drop-down_List11": "location", "Drop-down_List2": "pmType",
    Text1: "carFrom", Text2: "carTo", Text4: "hoursFrom", Text5: "hoursTo" };

  /** VHHPMIS-SUBMIT + VHHPM1IS-SUBMIT-X (VHHPM01); afterwards the printers are deselected */
  const hardCopy = async () => {
    const p = printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      const r = await printReport(REPORTS[rpt - 1], c, p.vtam);
      await app.info(r.message, "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); setPrinter(0); }
  };
  /** VHHPM1IS-DISPLAY: a home yard (or current location) is needed; the report's window opens */
  const display = () => {
    if (!(rpt === 5 ? c.location : c.homeYard)) return app.toast("You Must Enter a Home Yard or ALL", "err");
    const [code, label] = WINDOWS[rpt - 1];
    app.open({ kind: "screen", key: "egl:" + code, label, params: { c } });
  };
  return (
    <BoundScreen code="VHHPM1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { const k = field[w]; if (k) setC(x => ({ ...x, [k]: String(v).toUpperCase() })); }}
      onSelect={(w, i) => { if (w === "Radio_Button_Set1") { setRpt(i); setPicked(true); } if (w === "Container_Details1") setPrinter(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return display();
        if (w === "pbtHardcopy") return void hardCopy();
        if (w === "Push_Button1") { setC(EMPTY); setRpt(1); setPrinter(0); return; }   // VHHPM1IS-CLEAR
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** the yard's name the report windows show (VHHPR1IS-HOME-YARD) */
const YARDS: Record<string, string> = { CY: "Concord", DY: "Daly City", HY: "Hayward", RY: "Richmond", ALL: "All Yards" };

/** a report window: runs its report on opening (…IS-GET-DATA) with the criteria the criteria screen passed */
function useReport(id: ReportId) {
  const app = useApp();
  const { c = EMPTY } = usePageParams<{ c: Criteria }>();
  const [r, setR] = useState<PmReport | null>(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    fetchReport(id, c).then(setR).catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return { c, r, busy, back: () => app.back() };
}
const rowsOf = (r: PmReport | null, cols: (keyof PmCar)[]) => (r?.cars ?? []).map(car => cols.map(k => str(car[k])));

/** VHHPR1I – PM Hours by Home Yard or All (VHHPRA1) */
export function HoursByYardPage() {
  const { c, r, busy, back } = useReport("hours-by-yard");
  return <BoundScreen code="VHHPR1I" busy={busy} onPress={w => { if (w === "Push_Button1") back(); }} widgets={{
    Text1: { value: YARDS[c.homeYard] ?? c.homeYard }, Text2: { value: toMdy(r?.fromDate) }, Text3: { value: toMdy(r?.revenueDate) },
    Container_Details1: { rows: rowsOf(r, ["car", "status", "trainIncident", "location", "hoursSinceLastPm", "nextPm", "homeYard"]) },
  }} />;
}

/** VHHPM2I – PM Hours with MTBI by Home Yard or All (VHHPMA1, with the totals of VHHPM2IS-CALCULATE) */
export function MtbiPage() {
  const { c, r, busy, back } = useReport("mtbi");
  return <BoundScreen code="VHHPM2I" busy={busy} onPress={w => { if (w === "Push_Button1") back(); }} widgets={{
    Text1: { value: YARDS[c.homeYard] ?? c.homeYard }, Text2: { value: toMdy(r?.fromDate) }, Text3: { value: toMdy(r?.revenueDate) },
    Container_Details1: { rows: rowsOf(r, ["car", "location", "hoursSinceLastPm", "nextPm", "mtbi", "mtbiHours", "mtbiIncidents", "homeYard"]) },
    Container_Details2: { rows: (r?.mtbi ?? []).map(m => [m.shop, str(m.hours), str(m.incidents), str(m.average), str(m.cars)]) },
  }} />;
}

/** VHPMR1I – PM Hours by PM Type (VHPMRA1); its heading shows the ranges as VHPMRIS-BEGIN completed them */
export function ByPmTypePage() {
  const { c, r, busy, back } = useReport("by-pm-type");
  const all = !c.carFrom || c.carFrom === "ALL";
  const cars = `${all ? "0100" : c.carFrom}-${all || !c.carTo ? "9999" : c.carTo}`;
  const pm = !c.pmType || c.pmType === "ALL" ? "ALL" : `${c.pmType}-${c.pmType}`;
  const hrs = `${Number(c.hoursFrom) || 0}-${Number(c.hoursTo) || 9999}`;
  return <BoundScreen code="VHPMR1I" busy={busy} onPress={w => { if (w === "Push_Button1") back(); }} widgets={{
    Text1: { value: YARDS[c.homeYard] ?? c.homeYard }, Text2: { value: cars }, Text3: { value: pm }, Text9: { value: hrs },
    Container_Details1: { rows: rowsOf(r, ["car", "cumulativeHours", "cumulativeMinutes", "location", "status", "hoursSinceLastPm", "lastPm", "hoursAtLastPm",
      "hoursToNextPm", "nextPm", "lastPmLocation"]) },
  }} />;
}

/** VHHPD1I – PM Hours Descending Order (VHHPDA1) with the yard's MTBI totals */
export function HoursDescendingPage() {
  const { c, r, busy, back } = useReport("hours-descending");
  const t = r?.mtbi?.[0];
  const yard = YARDS[c.homeYard] ?? c.homeYard;
  return <BoundScreen code="VHHPD1I" busy={busy} onPress={w => { if (w === "Push_Button1") back(); }} widgets={{
    Text1: { value: yard }, Text2: { value: toMdy(r?.fromDate) }, Text3: { value: toMdy(r?.revenueDate) }, Text8: { value: yard },
    Text4: { value: t ? str(t.average) : "" }, Text5: { value: t ? str(t.incidents) : "" }, Text6: { value: t ? str(t.hours) : "" }, Text7: { value: t ? str(t.cars) : "" },
    Container_Details1: { rows: rowsOf(r, ["car", "location", "hoursSinceLastPm", "nextPm", "mtbi", "mtbiHours", "mtbiIncidents", "homeYard"]) },
  }} />;
}

/** VHHPD2I – Hours to Next PM by current location, cars not in the shop (VHHPD2A) */
export function HoursToNextPage() {
  const { c, r, busy, back } = useReport("hours-to-next");
  return <BoundScreen code="VHHPD2I" busy={busy} onPress={w => { if (w === "Push_Button1") back(); }} widgets={{
    Text11: { value: YARDS[c.location] ?? c.location },
    VAGen_Container_Details_DATA_ROW: { rows: rowsOf(r, ["due", "car", "status", "location", "hoursToNextPm", "nextPm", "homeYard"]) },
  }} />;
}
