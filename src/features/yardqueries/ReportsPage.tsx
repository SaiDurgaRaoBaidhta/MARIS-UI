/* The yard reports criteria window (old screen VHYT27I), drawn as the old screen (BoundScreen) with its widgets bound by their
 * EGL names, as VHYT27IConnections bound them (tools/egl-connections.mjs VHYT27I). The report comes from the window that opened
 * it (WHICH-REPORT: the menu or a map's Print). Opening (VHYT27IS-BEGIN): printers (WS70A01), the proposed dates (VHYT27B) and
 * the yards (VHRT04A), one call; which groups show and whether Display is on follow the report as VHYT27IS-BEGIN set them.
 * Picking a printer turns Hard Copy on (VHYT27I-HARD-COPY); Hard Copy checks the dates and submits (VHYT27IS-TEST-DATE,
 * VHYT27IS-SUBMIT: VHYT27A / F / C / D / E / G); Display opens the report's own window (VHYT27I-DISPLAY); coming back from one
 * turns Hard Copy off again (VHYT27IS-RETURNED). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { fetchReportOptions, printReport, type ReportOptions } from "./api";
import { at, iso, mdy, openWindow, pick, text, useLink } from "./bound";

/** the menu's report codes (WHICH-REPORT) in VHYT27IS-BEGIN's order: REPORT-INDEX = position + 1 */
export const REPORTS = ["SHOPSTAT", "YARD-LOC", "CAR-HIST", "YARDHIST", "0400-RPT", "OSDETAIL", "OOSSUM", "04XX-RPT"];

interface Crit { yard: string; from: string; to: string; fromCar: string; toCar: string }
/* what the window shows, kept while a report window is open over it */
const kept: { key: string; c: Crit | null; o: ReportOptions | null } = { key: "", c: null, o: null };

export function ReportsPage() {
  const app = useApp();
  const link = useLink();
  const which = (link.whichReport ?? "").trim().toUpperCase();
  const report = REPORTS.indexOf(which) + 1;                      // VHYT27IW.REPORT-INDEX (0: none)
  const id = which + "|" + (link.yrdTrkgYrd ?? "");
  const back = kept.key === id;
  const [o, setO] = useState<ReportOptions | null>(back ? kept.o : null);
  const [c, setC] = useState<Crit>(back && kept.c ? kept.c : { yard: (link.yrdTrkgYrd ?? "").trim().toUpperCase(), from: "", to: "", fromCar: "", toCar: "" });
  const [printer, setPrinter] = useState(0);                     // VHYT27IW-PASSVALUE.PRINT-IDX
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { key: id, c, o }); }, [id, c, o]);

  /** VHYT27IS-BEGIN (and VHYT27I-DATES: the proposed dates again) */
  const begin = (dates: boolean) => fetchReportOptions().then(x => {
    setO(x); x.warnings.forEach(w => app.toast(w, "err"));
    if (dates) setC(v => ({ ...v, from: mdy(x.from), to: mdy(x.to), yard: v.yard || (x.yards.some(y => y.code === "HY") ? "HY" : "") }));
  }).catch(e => app.toast(text(e), "err"));
  useEffect(() => { if (!back || !kept.o) void begin(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const yards = (o?.yards ?? []).map(y => `${y.code} - ${y.description}`);
  const codes = (o?.yards ?? []).map(y => y.code);
  const printers = o?.printers ?? [];
  // VHYT27IS-BEGIN's triggers: the date group, the car range group and the yard group, and Display
  const dates = report === 0 || report >= 3, range = report === 0 || report === 3, yardShown = report !== 8;
  const display = [1, 2, 3, 4, 6, 7].includes(report);
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items: yards, selected: [at(codes, c.yard)], visible: yardShown },
    Text1: { value: c.from, visible: dates }, Text2: { value: c.to, visible: dates }, Label1: { visible: dates }, Label3: { visible: dates },
    Text11: { value: c.fromCar, visible: range }, Text21: { value: c.toCar, visible: range }, Label11: { visible: range }, Label31: { visible: range },
    Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [printer] },
    Push_Button2: { enabled: printer > 0 && !busy },
    Push_Button3: { enabled: display },
  }), [yards, codes, c, yardShown, dates, range, printers, printer, busy, display]);   // eslint-disable-line react-hooks/exhaustive-deps

  const field: Record<string, keyof Crit> = { Text1: "from", Text2: "to", Text11: "fromCar", Text21: "toCar" };
  const hardCopy = async () => {
    const p = printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      const r = await printReport({ report: which, yard: c.yard, printer: p.vtam, from: iso(c.from), to: iso(c.to), fromCar: c.fromCar.trim(), toCar: c.toCar.trim() });
      await app.info(r.message, "Information Message");
      setPrinter(0);                                              // Message_Prompter2 okYesRetry -> deselectAllItems
    } catch (e) { await app.info(text(e), "Information Message"); }
    finally { setBusy(false); }
  };
  /** VHYT27I-DISPLAY: the report's own window, with what VHYT27IConnections hands it */
  const show = () => {
    setPrinter(0);                                                // VHYT27IS-RETURNED when it closes: Hard Copy off
    const y = c.yard;
    if (report === 1) return openWindow(app, "VHYT25I", "Shop Status Report", { yrdTrkgYrd: y });
    if (report === 2) return openWindow(app, "VHYT26I", "Yard Location Status Report", { yrdTrkgYrd: y });
    if (report === 3) return openWindow(app, "VHYT29I", "Car Location History Report", { yrdTrkgYrd: y, startDate: c.from, endDate: c.to, fromCar: c.fromCar.trim(), toCar: c.toCar.trim() });
    if (report === 4) return openWindow(app, "VHYT33I", "Yard Vehicle Status History Report", { yrdTrkgYrd: y, startDate: c.from, endDate: c.to });
    if (report === 6 || report === 7) return openWindow(app, "VHYT32I", "Reason Out Of Service", { yrdTrkgYrd: y, startDate: c.from, endDate: c.to, guiIndex: report });
  };
  return (
    <BoundScreen code="VHYT27I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (field[w]) setC(x => ({ ...x, [field[w]]: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "Container_Details1") setPrinter(i);
        if (w === "Drop-down_List1") setC(x => ({ ...x, yard: pick(codes, i) }));
      }}
      onPress={w => {
        if (w === "Push_Button2") return void hardCopy();
        if (w === "Push_Button3" && display) return show();
        if (w === "Push_Button4") { setPrinter(0); setC(x => ({ ...x, fromCar: "", toCar: "" })); return void begin(true); }
        if (w === "Push_Button1") { kept.key = ""; return app.back(); }
      }} />
  );
}
