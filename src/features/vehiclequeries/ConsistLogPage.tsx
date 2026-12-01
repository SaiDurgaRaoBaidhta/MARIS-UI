/* Consist log, drawn as the old screens (BoundScreen): VHCL01I asks for the consists and revenue date (VHCL01I-REV-DATE2:
 * VHXREVA, VHSV011; printers WS70A01), Display checks them (VHCL01E) and opens VHCL02I, which lists the consists four to a
 * page (VHCL02IS-INIT, PAGE-UP / DOWN); Print (VHCL011) once a printer is picked. Back from VHCL02I clears the criteria. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { consistLog, consistLogOptions, printConsistLog, type ConsistLog, type LogPrinter } from "./consistLogApi";
import { text } from "./bound";
import { toIso, toMdy } from "./dates";

/** VHCL01I – Consist Log - Criteria */
export function ConsistLogPage() {
  const app = useApp();
  const [f, setF] = useState({ from: "", to: "", date: "" });
  const [printers, setPrinters] = useState<LogPrinter[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const init = () => consistLogOptions().then(o => { setPrinters(o.printers); setF({ from: "", to: "", date: toMdy(o.revenueDate) }); }).catch(e => app.toast(text(e), "err"));
  useEffect(() => { void init(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (g: () => Promise<void>) => { setBusy(true); try { await g(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtFromdate: { value: f.from }, txtTodate: { value: f.to }, Text2: { value: f.date },
    Container_Details1: { rows: printers.map(p => [p.name, p.vtamName]), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [f, printers, sel, busy]);
  const F: Record<string, keyof typeof f> = { txtFromdate: "from", txtTodate: "to", Text2: "date" };
  return (
    <BoundScreen code="VHCL01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setF(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setSel(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return void run(async () => {
          const log = await consistLog(f.from.trim(), f.to.trim(), toIso(f.date));
          app.open({ kind: "screen", key: "egl:VHCL02I", label: "Consist Log", params: { log } });
        });
        if (w === "pbtHardcopy") return void run(async () => {
          const p = printers[sel - 1]; if (!p) return;
          const r = await printConsistLog(f.from.trim(), f.to.trim(), toIso(f.date), p.vtamName);
          setSel(0);
          await app.info(r.message || "The report is submited, please go to your local printer to pick up your report", "Information Message");
        });
        if (w === "Push_Button1") { setSel(0); void init(); return; }
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** each consist block of VHCL02I: consist, origin, term, in-srv, out-srv, run time, swap, split, washed, length */
const BLOCKS = [
  ["Consist1", "Origin1", "OutSrv_loc1", "TimeInServ1", "TimeOutServ1", "RunTime1", "Swap1", "Split1", "Washed1", "CarCnt1"],
  ["Consist2", "OriginLoc2", "OutSrvLoc2", "TimeInSrv2", "TimeOutSrv2", "RunTime2", "ConsistSwap2", "ConsistSplit2", "WashInd2", "CarCnt2"],
  ["Consist3", "OriginLoc3", "OutSrvLoc3", "TimeInSrv3", "TimeOutSrv3", "RunTime3", "ConsisSwap3", "ConsistSplit3", "WashInd3", "CarCnt3"],
  ["Consist4", "OriginLov4", "OutSrvLoc4", "TimeInsrv4", "TimeOutSrv4", "RunTime4", "ConsistSwap4", "ConsistSplit4", "WashInt4", "CarCnt4"],
];

/** VHCL02I – CONSIST LOG: four consists a page with their cars and home yards (warnings in yellow) */
export function ConsistLogListPage() {
  const app = useApp();
  const { log } = usePageParams<{ log: ConsistLog }>();
  const list = log?.consists ?? [];
  const pages = Math.max(1, log?.pages ?? Math.ceil(list.length / 4));
  const [page, setPage] = useState(0);
  useEffect(() => { if (log?.message) app.toast(log.message); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const w: Record<string, BoundWidget> = {
    Text1: { value: log?.criteria.from ?? "" }, Text2: { value: log?.criteria.to ?? "" }, txtRevdat: { value: log?.criteria.revenueDate ?? "" },
    FinalMsg: { value: log?.message ?? "" },
    txt_countOfConsists: { value: log ? String(log.consistCount) : "" }, txt_pageCount: { value: String(page + 1) }, txt_TotalPage: { value: String(pages) },
    prev_btn: { enabled: page > 0 }, Next_btn: { enabled: page < pages - 1 },
  };
  BLOCKS.forEach((names, b) => {
    const c = list[page * 4 + b];
    const vals = c ? [c.consist, c.origin, c.outOfServiceLocation, c.timeIn, c.timeOut, c.runTime, c.swap, c.split, c.washed, String(c.carCount)] : [];
    names.forEach((n, k) => { w[n] = { value: vals[k] ?? "", ...(k === 0 ? { bg: c?.warning ? "yellow" : "" } : {}) }; });
    for (let k = 0; k < 10; k++) {
      const car = c?.cars[k];
      w[`CarNo${b + 1}_${k + 1}`] = { value: car?.shown ?? "" };
      w[`HY${b + 1}_${k + 1}`] = { value: car?.homeYard ?? "", bg: car?.warning ? "yellow" : "" };
    }
  });
  return (
    <BoundScreen code="VHCL02I" widgets={w}
      onPress={x => {
        if (x === "prev_btn") return setPage(p => Math.max(0, p - 1));
        if (x === "Next_btn") return setPage(p => Math.min(pages - 1, p + 1));
        if (x === "Return_btn") return app.back();
      }} />
  );
}
