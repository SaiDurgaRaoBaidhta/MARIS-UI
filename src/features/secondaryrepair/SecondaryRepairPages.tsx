/* Secondary repair inquiries on the clean API (/api/v1/secondary-repair), drawn as the old screens: VHSR05I inquiry stock
 * (a job of its list opens the job history, VHSR10I), VHSR11I status job, VHSR15I reprint job form. Each page is the old
 * screen's layout (BoundScreen) with its widgets bound by their EGL names, as the old VHSRxxIConnections bound them
 * (tools/egl-connections.mjs VHSR05I …). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { errText as text } from "@/shared/lib/errors";
import { at } from "@/shared/lib/lists";
import { pick } from "@/shared/lib/lists";
import { jobHistory, openJob, reprint, reprintOptions, stockInquiry, stockOptions, subJob, type Code, type Job, type Printer, type StockInquiry, type SubJob,
  type SubJobDetails } from "./api";

const s = (v: unknown) => v == null ? "" : String(v);

/* ---- VHSR05I: inquiry stock ------------------------------------------------------------------------------------------- */
type Crit = { stockNo: string; serialNo: string; status: string; longTermStorage: string };
const NO_CRIT: Crit = { stockNo: "", serialNo: "", status: "", longTermStorage: "" };
/* the list, kept while the job history is open over it */
const kept05: { c: Crit; result: StockInquiry | null; sel: number } = { c: NO_CRIT, result: null, sel: 0 };

/** VHSR05I – opening loads the sub job statuses (VHSR05C); List runs VHSR05IS-LIST (VHSR05B, VHSR05A); a job of the list opens its
 * history (VHSR05IS-HISTORY -> VHSR10I) */
export function StockInquiryPage() {
  const app = useApp();
  const [statuses, setStatuses] = useState<Code[]>([]), [storage, setStorage] = useState<string[]>([]);
  const [c, setC] = useState<Crit>(kept05.c);
  const [result, setResult] = useState<StockInquiry | null>(kept05.result);
  const [sel, setSel] = useState(kept05.sel);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept05, { c, result, sel }); }, [c, result, sel]);
  useEffect(() => { stockOptions().then(o => { setStatuses(o.statuses); setStorage(o.longTermStorage); }).catch(e => app.toast(text(e), "err")); }, [app]);
  const list = async () => {
    setBusy(true); setSel(0);
    try { const r = await stockInquiry(c); setResult(r); if (r.message) app.toast(r.message); if (r.note) app.toast(r.note); }
    catch (e) { setResult(null); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const codes = statuses.map(x => x.code);
  const jobs = result?.jobs ?? [];
  const widgets: Record<string, BoundWidget> = {
    txtstockno: { value: c.stockNo }, txtserno: { value: c.serialNo },
    Combo_Box1: { items: codes, selected: [at(codes, c.status)] },
    Cmblongtermstorage: { items: storage, selected: [at(storage, c.longTermStorage)] },
    txtRecfound: { value: result ? s(result.count) : "0" }, txtTotqty: { value: result ? s(result.totalQuantityIn) : "0" },   // integer fields: VHSR05IS-CLEAR empties the work area, so 0
    txtDescription: { value: result?.description ?? "" },
    Stock_Container: { rows: jobs.map(j => [j.job, s(j.doc), j.serialNo, s(j.quantityIn), j.from, j.workType, j.dateIn, j.carOrEquipment, j.area, j.status, j.dateOut]),
      selected: [sel] },
    pbList: { enabled: !busy },
    // Detail Report / Summary Report (VHSR05IS-DETAIL / -SUMMARY): no clean API yet
    PbPrint: { enabled: false }, Push_Button1: { enabled: false },
  };
  return (
    <BoundScreen code="VHSR05I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtstockno") setC(x => ({ ...x, stockNo: String(v).toUpperCase() })); if (w === "txtserno") setC(x => ({ ...x, serialNo: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "Combo_Box1") setC(x => ({ ...x, status: pick(codes, i) }));
        if (w === "Cmblongtermstorage") setC(x => ({ ...x, longTermStorage: pick(storage, i) }));
        if (w === "Stock_Container") {
          setSel(i);
          const j = jobs[i - 1];
          if (j) app.open({ kind: "screen", key: "egl:VHSR10I", label: "History Job", params: { jobNo: j.job } });
        }
      }}
      onPress={w => {
        if (w === "pbList") return void list();
        if (w === "pbClear") { setC(NO_CRIT); setResult(null); setSel(0); return; }
        if (w === "pbReturn") { Object.assign(kept05, { c: NO_CRIT, result: null, sel: 0 }); return app.back(); }
      }} />
  );
}

/* ---- a job's sub jobs, one at a time (VHSR10I, VHSR11I) ------------------------------------------------------------------ */
const subJobRow = (x: SubJob) => [s(x.doc), x.status, x.workType, x.dateIn, x.area, s(x.quantityIn), x.stockNo, x.serialNo, x.faultCode, x.dateOut,
  s(x.diagnosticWorkType), s(x.quantityOut), s(x.quantityScrapped), s(x.qaInspector), s(x.longTermStorage), s(x.dateToVendor), s(x.vendor), s(x.warrantyTime)];

function useSubJobs(job: Job | null) {
  const app = useApp();
  const [index, setIndex] = useState(0);
  const [details, setDetails] = useState<SubJobDetails | null>(null);
  const current = job?.subJobs[index];
  useEffect(() => { setIndex(0); }, [job]);
  useEffect(() => {
    setDetails(null);
    if (job && current) subJob(job.job, current.doc).then(setDetails).catch(e => app.toast(text(e), "err"));
  }, [job, current, app]);
  const move = (d: number) => setIndex(i => Math.min(Math.max(0, i + d), Math.max(0, (job?.subJobs.length ?? 1) - 1)));
  return { index, setIndex, details, move, count: job?.subJobs.length ?? 0 };
}

/** VHSR10I – a job's history (VHSR10IS-RET-SUB: VHSR11A), each sub job's comments, repairs and labor (VHSR10IS-PRV-NXT: VHSRJNX,
 * VHSRJRN, VHSR09A, VHSR10A) with Prv / Nxt */
export function JobHistoryPage() {
  const app = useApp();
  const { jobNo = "" } = usePageParams<{ jobNo: string }>();
  const [job, setJob] = useState<Job | null>(null);
  useEffect(() => { if (jobNo) jobHistory(jobNo).then(setJob).catch(e => app.toast(text(e), "err")); }, [jobNo, app]);
  const sj = useSubJobs(job);
  const d = sj.details;
  const widgets: Record<string, BoundWidget> = {
    txtJobNo: { value: job?.job ?? jobNo }, txtDeptCd: { value: job?.dept ?? "" }, txtLoc: { value: job?.car ?? "" }, txtJobStat: { value: job?.status ?? "" },
    txtEquipType: { value: job?.equipmentType ?? "" }, txtEquipLoc: { value: job?.equipmentLocation ?? "" }, txtEquipId: { value: job?.equipmentId ?? "" },
    txtIncdNo: { value: job?.incident ?? "" }, txtPrtCtlNo: { value: job?.printControlNo ?? "" },
    cntSubJobDetails: { rows: (job?.subJobs ?? []).map(subJobRow), selected: [job?.subJobs.length ? sj.index + 1 : 0] },
    cntJobNarr: { rows: (d?.narrative ?? []).map(n => [n]), selected: [0] },
    cntReprNarr: { rows: (d?.repairNarrative ?? []).map(n => [n]), selected: [0] },
    cntRepairDetails: { rows: (d?.repairs ?? []).map(r => [s(r.doc), r.stockNo, r.component, r.faultCode, r.serialNo, s(r.count)]), selected: [0] },
    cntCmpntDetails1: { rows: (d?.labor ?? []).map(l => [l.date, l.shift, s(l.hours), l.employee, s(l.workElement), l.position,
      [l.workOrder, l.workFunction].filter(Boolean).join("-")]), selected: [0] },
    pbtIncdprev: { enabled: sj.index > 0 }, pbtIncdnext: { enabled: sj.index < sj.count - 1 },
  };
  return (
    <BoundScreen code="VHSR10I" widgets={widgets}
      onSelect={(w, i) => { if (w === "cntSubJobDetails" && i > 0) sj.setIndex(i - 1); }}
      onPress={w => {
        if (w === "pbtIncdprev") return sj.move(-1);
        if (w === "pbtIncdnext") return sj.move(1);
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHSR11I – an open job (VHSR11IS-LIST: VHSR11A) and its sub jobs; Prv / Nxt walk the sub jobs' comments (VHSRJNX) */
export function JobStatusPage() {
  const app = useApp();
  const [jobNo, setJobNo] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const sj = useSubJobs(job);
  const list = async () => {
    setBusy(true); setJob(null);
    try { setJob(await openJob(jobNo.trim())); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    txtJobNo: { value: jobNo }, txtCarno: { value: job?.car ?? "" }, txtDeptCd: { value: job?.dept ?? "" }, txtEquipType: { value: job?.equipmentType ?? "" },
    txtEquipLoc: { value: job?.equipmentLocation ?? "" }, txtEquipId: { value: job?.equipmentId ?? "" }, txtIncdNo: { value: job?.incident ?? "" },
    txtJobStat: { value: job?.status ?? "" }, txtPrtCtlNo: { value: job?.printControlNo ?? "" },
    txtTotalSubJobs: { value: job ? s(job.count) : "0" }, txtOpenSubDocs: { value: job ? s(job.openDocs) : "0" },   // integer fields: VHSR11IS-INIT empties the work area, so 0
    cntIncdreprdet: { rows: (job?.subJobs ?? []).map(subJobRow), selected: [job?.subJobs.length ? sj.index + 1 : 0] },
    cntIncdNarr: { rows: (sj.details?.narrative ?? []).map(n => [n]), selected: [0] },
    pbtPrv: { enabled: sj.index > 0 }, pbtNxt: { enabled: sj.index < sj.count - 1 },
    pbtPrint: { enabled: false },     // VHSR11IS-PRINT: no clean API yet
  };
  return (
    <BoundScreen code="VHSR11I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtJobNo") setJobNo(String(v).toUpperCase()); }}
      onSelect={(w, i) => { if (w === "cntIncdreprdet" && i > 0) sj.setIndex(i - 1); }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtPrv") return sj.move(-1);
        if (w === "pbtNxt") return sj.move(1);
        if (w === "pbtClear") { setJobNo(""); setJob(null); return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHSR15IS-VALIDATE: the old message when Print is pressed with the Job No. empty */
const NO_JOB = "Enter a valid Job No.";

/** VHSR15I – opening lists the printers (VHSR15C); a printer chosen opens Print, which validates the job (VHSR15A) and prints (VHSR15B) */
export function ReprintPage() {
  const app = useApp();
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [printer, setPrinter] = useState(0);
  const [jobNo, setJobNo] = useState(""), [doc, setDoc] = useState("1");
  const [busy, setBusy] = useState(false);
  useEffect(() => { reprintOptions().then(o => setPrinters(o.printers)).catch(e => app.toast(text(e), "err")); }, [app]);
  const print = async () => {
    const p = printers[printer - 1]; if (!p) return;
    if (!jobNo.trim()) return app.toast(NO_JOB, "err");   // VHSR15IS-VALIDATE: no call is made without a job no
    setBusy(true);
    try { app.toast((await reprint(jobNo.trim(), Number(doc) || 1, p.vtam)).message, "ok"); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    ReprintJobNo: { value: jobNo }, txtDocNo: { value: doc },
    Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [printer] },
    ReprintPrintButton: { enabled: printer > 0 && !busy },
  };
  return (
    <BoundScreen code="VHSR15I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "ReprintJobNo") setJobNo(String(v).toUpperCase()); if (w === "txtDocNo") setDoc(String(v)); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setPrinter(i); }}
      onPress={w => {
        if (w === "ReprintPrintButton") return void print();
        if (w === "ReprintClearButton") { setJobNo(""); setDoc("1"); setPrinter(0); return; }
        if (w === "ReprintReturnButton") return app.back();
      }} />
  );
}
