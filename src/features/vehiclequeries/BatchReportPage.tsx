/*
 * The vehicle queries' batch print reports (old VHCP01I, VHDP01I, VHFO01I, VHMC01I, VHMR01-03I, VHNG01I, VHOT01I,
 * VHPS01I, VHRC03I, VHPT01I, VHYTOTI), drawn as the old screens (BoundScreen): dates, a yard, minutes and the printer
 * table; Hard Copy (one button per report the screen prints) is on once a printer is picked, as the old
 * <screen>IS-HARD-COPY turned it on, and off again after the job is submitted. Clear runs the opening again (<screen>OS-INIT).
 */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { printReport, reportOptions, type PrintRequest, type ReportOptions } from "./api";
import { printerRows, SUBMITTED, text } from "./bound";
import { toIso, toMdy } from "./dates";

/** each old screen's widgets: dates, yard drop-down, minutes, printer table, print buttons (-> report), Clear, Return */
interface Layout { layout: string; from?: string; to?: string; yard?: string; minutes?: string; printers: string; print: Record<string, string>; clear: string; ret: string }
const STD = (p: Partial<Layout>, report: string): Layout => ({ layout: "", printers: "VAGen_Container_Details1", print: { Push_Button1: report }, clear: "Push_Button2", ret: "Push_Button3", ...p });
export const LAYOUTS: Record<string, Layout> = {
  VHCP01I: STD({ layout: "VHCP01I", from: "Text2", to: "Text3", yard: "Drop-down_List1" }, "cars-pulled"),
  VHDP01I: STD({ layout: "VHDP01I", from: "Text1", to: "Text2", printers: "Container_Details1" }, "trains-cleared-elsewhere"),
  VHFO01I: { layout: "VHFO01I", from: "txtFromdate", to: "txtTodate", printers: "cntPrinter", print: { pbtHardcopy: "fixed-consist-orientation" }, clear: "pbtClear", ret: "pbtMainmenu" },
  VHMC01I: { layout: "VHMC01I", from: "Text4", to: "Text3", yard: "Drop-down_List1", minutes: "Text2", printers: "VAGen_Container_Details1",
    print: { Push_Button11: "clear-train-moves", Push_Button111: "make-train-moves" }, clear: "Push_Button21", ret: "Push_Button31" },
  VHMR01I: STD({ layout: "VHMR01I", from: "Text2", to: "Text3", yard: "Drop-down_List1" }, "reason-used-by-shop"),
  VHMR02I: STD({ layout: "VHMR02I", from: "Text2", to: "Text3", yard: "Drop-down_List1" }, "shop-status-reason-50"),
  VHMR03I: STD({ layout: "VHMR03I", from: "Text1", to: "Text2", yard: "Drop-down_List1" }, "shop-status-reason-099"),
  VHNG01I: STD({ layout: "VHNG01I", from: "Text2", to: "Text3", yard: "Drop-down_List1", minutes: "Text4" }, "no-go-cars-moved"),
  VHOT01I: STD({ layout: "VHOT01I", from: "Text1", to: "Text2", printers: "Container_Details1" }, "combined-trains"),
  VHPS01I: STD({ layout: "VHPS01I", from: "Text1", to: "Text2", yard: "Drop-down_List1" }, "pseudo-train-consists"),
  VHRC03I: STD({ layout: "VHRC03I", from: "Text2", to: "Text3" }, "revenue-car-run-time"),
  VHPT01I: STD({ layout: "Vhpt01i", from: "Text1", to: "Text2", yard: "Drop-down_List1" }, "yard-pseudo-trains"),
  VHYTOTI: STD({ layout: "VHYTOTI", yard: "Drop-down_List1" }, "out-of-town-no-go"),
};

/** the old screens select the first yard when they open (openedWidget -> Drop-down_List1.selectionIndex 1) */
const start = (o: ReportOptions): PrintRequest => ({ fromDate: toMdy(o.fromDate), toDate: toMdy(o.toDate), yard: o.yards[0]?.code ?? "", minutes: o.minutes, printer: "" });

export function BatchReportPage({ code }: { code: string; reports?: string[] }) {
  const app = useApp();
  const l = LAYOUTS[code];
  const reports = useMemo(() => Object.values(l.print), [l]);
  const [options, setOptions] = useState<ReportOptions[] | null>(null);
  const [form, setForm] = useState<PrintRequest | null>(null);
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);

  const init = () => Promise.all(reports.map(reportOptions))
    .then(o => { setOptions(o); setForm(start(o[0])); setPrinter(0); })
    .catch(e => app.toast(text(e), "err"));
  useEffect(() => { void init(); }, [code]);   // eslint-disable-line react-hooks/exhaustive-deps

  const o = options?.[0];
  const yards = o?.yards ?? [];
  const printers = o?.printers ?? [];
  const f = form ?? { fromDate: "", toDate: "", yard: "", minutes: null, printer: "" };
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = { [l.printers]: { rows: printerRows(printers), selected: [printer] } };
    if (l.from) w[l.from] = { value: f.fromDate };
    if (l.to) w[l.to] = { value: f.toDate };
    if (l.minutes) w[l.minutes] = { value: f.minutes == null ? "" : String(f.minutes) };
    if (l.yard) w[l.yard] = { items: yards.map(y => y.label), selected: [Math.max(0, yards.findIndex(y => y.code === f.yard) + 1)] };
    for (const b of Object.keys(l.print)) w[b] = { enabled: printer > 0 && !busy };
    return w;
  }, [l, printers, printer, f.fromDate, f.toDate, f.minutes, f.yard, yards, busy]);

  const print = async (report: string) => {
    const p = printers[printer - 1]; if (!p || !form) return;
    setBusy(true);
    try {
      const r = await printReport(report, { ...form, fromDate: toIso(form.fromDate), toDate: toIso(form.toDate), printer: p.vtam });
      setPrinter(0);   // VHxxxxIS-SUBMIT-X: Hard Copy off, the printer deselected
      await app.info(r.message || SUBMITTED, "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code={l.layout} widgets={widgets} busy={busy}
      onChange={(w, v) => {
        const s = String(v);
        if (w === l.from) setForm(x => x && { ...x, fromDate: s });
        if (w === l.to) setForm(x => x && { ...x, toDate: s });
        if (w === l.minutes) setForm(x => x && { ...x, minutes: s.trim() === "" ? null : Number(s) });
      }}
      onSelect={(w, i) => {
        if (w === l.printers) setPrinter(i);
        if (w === l.yard) setForm(x => x && { ...x, yard: yards[i - 1]?.code ?? "" });
      }}
      onPress={w => {
        if (l.print[w]) return void print(l.print[w]);
        if (w === l.clear) return void init();
        if (w === l.ret) return app.back();
      }} />
  );
}
