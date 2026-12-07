/* Secondary repair job updates on the clean API (/api/v1/secondary-repair), drawn as the old screens: in the door (VHSR01I)
 * -> job split (VHSR08I) -> comments (VHSR02I); repair detail (VHSR09I) -> labor detail and close (VHSR03I) -> comments.
 * Each page is the old screen's layout (BoundScreen) with its widgets bound by their EGL names (tools/egl-connections.mjs
 * VHSR01I …). A child screen opens as a page over its parent with the fields the old parent passed (jobNo, subJobDocNo,
 * jobIndicator); a page opened from elsewhere takes the same names from the screen key's query (egl:VHSR02I?jobNo=...).
 * What a parent shows is kept at module level while a child is open over it, and re-read when the child closes, as the old
 * closedWidget statement groups did (VHSR08IS-AFT-NARR, VHSR09IS-AFT-SR03I, VHSR03IS-AFT-NARR). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import * as api from "./jobsApi";
import { errText as text } from "@/shared/lib/errors";
import { at } from "@/shared/lib/lists";
import { pad2 as pad, todayMdy as today, stampNow } from "@/shared/lib/dates";

const s = (v: unknown) => v == null ? "" : String(v);
/** today as the old screens show a date (MM-DD-YYYY) */
export { today };
/** a date typed as the old screens take it (MM-DD-YYYY, MM/DD/YYYY, MMDDYYYY, MM/DD/YY) as the API takes it (yyyy-MM-dd) */
export function toIso(v: string): string {
  const t = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = /^(\d{1,2})[-/.]?(\d{1,2})[-/.]?(\d{2}|\d{4})$/.exec(t.length === 8 && /^\d+$/.test(t) ? `${t.slice(0, 2)}-${t.slice(2, 4)}-${t.slice(4)}` : t);
  if (!m) return t;
  const y = m[3].length === 2 ? "20" + m[3] : m[3];
  return `${y}-${pad(Number(m[1]))}-${pad(Number(m[2]))}`;
}
/** an API date (yyyy-MM-dd) as the old screens show it (MM-DD-YYYY); anything else as it is */
export const toMdy = (v: string | null | undefined) => { const m = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(v ?? ""); return m ? `${m[2]}-${m[3]}-${m[1]}` : (v ?? ""); };
/** a code list as the old drop-downs show it ("S1 EMRS01") */
const shown = (codes: api.Code[]) => codes.map(c => [c.code, c.description].filter(Boolean).join(" "));
const codeAt = (codes: api.Code[], i: number) => i > 0 ? codes[i - 1]?.code ?? "" : "";
const codeIndex = (codes: api.Code[], code: string) => Math.max(0, codes.findIndex(c => c.code === code) + 1);

export interface JobParams { jobNo?: string; subJobDocNo?: number; jobIndicator?: string }

/** the parent's fields: the page params first, else the query of the screen key in front (egl:VHSR02I?jobNo=A1&subJobDocNo=2) */
function useJobParams(): JobParams {
  const app = useApp();
  const p = usePageParams<{ jobNo: string; subJobDocNo: number; jobIndicator: string }>();
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  const query = new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : "");
  const doc = p.subJobDocNo ?? (query.get("subJobDocNo") ? Number(query.get("subJobDocNo")) : undefined);
  return { jobNo: p.jobNo ?? query.get("jobNo") ?? undefined, subJobDocNo: doc, jobIndicator: p.jobIndicator ?? query.get("jobIndicator") ?? undefined };
}

/** a call with the screen's "Waiting for MARIS…" and its message as a toast */
function useCall() {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const call = async <T,>(f: () => Promise<T>, ok?: (r: T) => string | null | undefined): Promise<T | null> => {
    setBusy(true);
    try { const r = await f(); const m = ok?.(r); if (m) app.toast(m, "ok"); return r; }
    catch (e) { app.toast(text(e), "err"); return null; }
    finally { setBusy(false); }
  };
  return { busy, call };
}

const open = (app: ReturnType<typeof useApp>, code: string, label: string, params: Record<string, unknown>) =>
  app.open({ kind: "screen", key: "egl:" + code, label, params });

/* ---- VHSR02I: comments ---------------------------------------------------------------------------------------------- */

/** VHSR02I – List shows a sub job's comments (VHSR02E, VHSR02F), Prv / Nxt walk them (VHSR02C), Update changes the one shown (VHSR02B),
 * Add adds one (VHSR02A, VHSR02D). The radio set chooses sub job or repair comments. */
export function CommentsPage() {
  const app = useApp();
  const p = useJobParams();
  const [jobNo, setJobNo] = useState(p.jobNo ?? ""), [doc, setDoc] = useState(String(p.subJobDocNo ?? 1));
  const [kinds, setKinds] = useState<string[]>(["JOB", "REPAIR"]);
  const [kind, setKind] = useState(p.jobIndicator ?? "JOB");
  const [list, setList] = useState<api.Comments | null>(null), [current, setCurrent] = useState<api.Comment | null>(null);
  const [edit, setEdit] = useState(""), [add, setAdd] = useState("");
  // Id / Date / Time / Narr No while no comment is shown: the signed-on user and now, taken once at open and again by Clear and by a List with no comments (VHSR02IS-CLEAR, -LIST)
  const [stamp, setStamp] = useState(() => stampNow(app.session?.user));
  const uid = (app.session?.user ?? "").slice(0, 8);   // read live: the session may arrive after the page opens
  const { busy, call } = useCall();
  useEffect(() => { api.commentKinds().then(k => { if (k.length) setKinds(k); }).catch(() => { /* keep the defaults */ }); }, []);
  const show = (c: api.Comments) => { setList(c); setCurrent(c.comment); setEdit(c.comment?.text ?? ""); if (!c.comment) setStamp(stampNow(app.session?.user)); };
  const load = (j = jobNo, d = doc, k = kind) => call(() => api.listComments(j.trim(), Number(d) || 0, k)).then(c => { if (c) show(c); });
  useEffect(() => { if (p.jobNo) void load(p.jobNo, String(p.subJobDocNo ?? 1), p.jobIndicator ?? "JOB"); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const page = (n: number) => call(() => api.comment(jobNo.trim(), Number(doc), kind, n)).then(c => { if (c) { setCurrent(c); setEdit(c.text); } });
  const count = list?.count ?? 0, n = current?.number ?? 0;
  const widgets: Record<string, BoundWidget> = {
    txtJobNo: { value: jobNo }, txtSubJobDocNo: { value: doc },
    rbtSel: { selected: [Math.max(1, kinds.indexOf(kind) + 1)] },
    mleCurrentNarr: { value: edit, enabled: !!current }, mleNewNarr: { value: add, enabled: !!list },   // captured read-only; open once listed
    ...(current ? { txtusergroup: { value: current.userGroup }, txtdatenarrative: { value: current.date }, txttimenarrative: { value: current.time },
      txtnarrno: { value: s(current.number) } }
      : { txtusergroup: { value: uid }, txtdatenarrative: { value: stamp.date }, txttimenarrative: { value: stamp.time }, txtnarrno: { value: "1" } }),
    pbtPrv: { enabled: !!current && n > 1 }, pbtNxt: { enabled: !!current && n < count },
    pbtUpdate: { enabled: !!current && !busy }, pbtAdd: { enabled: !!list && !busy },
  };
  return (
    <BoundScreen code="VHSR02I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "txtJobNo") setJobNo(String(v).toUpperCase());
        if (w === "txtSubJobDocNo") setDoc(String(v));
        if (w === "mleCurrentNarr") setEdit(String(v));
        if (w === "mleNewNarr") setAdd(String(v));
      }}
      onSelect={(w, i) => { if (w === "rbtSel" && kinds[i - 1]) { setKind(kinds[i - 1]); setList(null); setCurrent(null); setEdit(""); } }}
      onPress={w => {
        if (w === "pbtList") return void load();
        if (w === "pbtPrv") return void page(n - 1);
        if (w === "pbtNxt") return void page(n + 1);
        if (w === "pbtUpdate" && current) return void call(() => api.updateComment(jobNo.trim(), Number(doc), kind, current.number, edit), r => r.message);
        if (w === "pbtAdd") return void call(() => api.addComment(jobNo.trim(), Number(doc), kind, add), r => r.message).then(r => { if (r) { setAdd(""); show(r.comments); } });
        if (w === "pbtClear") { setList(null); setCurrent(null); setEdit(""); setAdd(""); setStamp(stampNow(app.session?.user)); if (!p.jobNo) { setJobNo(""); setDoc("1"); } return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/* ---- VHSR08I: job split ----------------------------------------------------------------------------------------------- */
type SplitForm = { workType: string; dateIn: string; repairArea: string; stockNo: string; serialNo: string; quantity: string; comment: string };
const kept08: { jobNo: string; job: api.SplitJob | null; sel: number } = { jobNo: "", job: null, sel: 0 };

/** VHSR08I – the job losing focus shows it and its sub jobs (VHSR08IS-RET-JOB: VHSR08A); a sub job picked shows its comments
 * (VHSR08IS-RET-NARR: VHSR08B) with Prv / Nxt; Create adds a sub job (VHSRVS, VHSR01D, VHSR01A, VHSR08C); Comments opens VHSR02I */
export function JobSplitPage() {
  const app = useApp();
  const p = useJobParams();
  const back = !p.jobNo && !!kept08.job;          // back from VHSR02I over it
  const [opts, setOpts] = useState<{ workTypes: api.Code[]; repairAreas: api.Code[]; workType: string } | null>(null);
  const [jobNo, setJobNo] = useState(p.jobNo ?? kept08.jobNo), [job, setJob] = useState<api.SplitJob | null>(back ? kept08.job : null);
  const [sel, setSel] = useState(back ? kept08.sel : 0);
  const [detail, setDetail] = useState<api.SplitSubJobDetail | null>(null), [narr, setNarr] = useState(0);
  const [f, setF] = useState<SplitForm>({ workType: "", dateIn: today(), repairArea: "", stockNo: "", serialNo: "", quantity: "0", comment: "" });   // VHSR08IS-INIT empties the work area: Batch Qty 0 until a job is loaded (VHSR08IS-CLR-FLDS then sets 1)
  // User / Date / Time / Narr No of the new sub job's comment: filled when a job is loaded, after Create and by Clear from a job (VHSR08IS-CLR-FLDS, -CLR-AFTDB); blank until then
  const [stamp, setStamp] = useState(() => stampNow(app.session?.user));
  const uid = (app.session?.user ?? "").slice(0, 8);   // read live: the session may arrive after the page opens
  const { busy, call } = useCall();
  useEffect(() => { kept08.jobNo = jobNo; kept08.job = job; kept08.sel = sel; }, [jobNo, job, sel]);
  useEffect(() => { api.splitOptions().then(o => { setOpts(o); setF(x => ({ ...x, workType: x.workType || o.workType })); }).catch(e => app.toast(text(e), "err")); }, [app]);
  const load = (j = jobNo) => call(() => api.splitJob(j.trim())).then(r => { if (r) { setStamp(stampNow(app.session?.user)); setJob(r); setF(x => ({ ...x, repairArea: x.repairArea || r.repairArea, quantity: r.status === "CLO" || r.status === "DEF" ? x.quantity : "1" })); } return r; });
  const pickSub = (i: number, j = job) => {
    setSel(i); setDetail(null); setNarr(0);
    const sub = j?.subJobs[i - 1];
    if (j && sub) void call(() => api.splitSubJob(j.job, sub.doc)).then(d => { if (d) setDetail(d); });
  };
  useEffect(() => {
    if (p.jobNo) void load(p.jobNo);
    else if (back && kept08.job) void load(kept08.job.job).then(r => { if (r && kept08.sel) pickSub(kept08.sel, r); });   // VHSR08IS-AFT-NARR
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const wt = opts?.workTypes ?? [], ra = opts?.repairAreas ?? [];
  const c = detail?.comments[narr];
  const widgets: Record<string, BoundWidget> = {
    txtJobNo: { value: jobNo }, txtJobStat: { value: job?.status ?? "" }, txtSentFrom: { value: job?.sentFrom ?? "" }, txtEquipId: { value: job?.equipmentId ?? "" },
    txtDeptCd: { value: job?.dept ?? "" }, txtEquipType: { value: job?.equipmentType ?? "" }, txtLoc: { value: job?.equipmentLocation ?? "" },
    txtCarNo: { value: job?.car ?? "" }, txtIncdNo: { value: job?.incident ?? "" }, txtJobPrtCtlNo: { value: job?.printControlNo ?? "" },
    txtDocNo: { value: job ? s(job.nextDoc) : "0" },
    ddlWorkType: { items: wt.map(x => x.code), selected: [codeIndex(wt, f.workType)] },
    cmbReprArea: { items: shown(ra), selected: [codeIndex(ra, f.repairArea)] },
    txtDateIn: { value: f.dateIn }, txtStockNo: { value: f.stockNo }, txtSerNo: { value: f.serialNo }, txtBatchQty: { value: f.quantity },
    cntPrevSubJobAction: { rows: (job?.subJobs ?? []).map(x => [s(x.doc), x.comment]), selected: [sel] },
    // a sub job picked: its comments, one at a time; none picked: the new sub job's comment
    mleJobNarrative: { value: detail ? c?.text ?? "" : f.comment, ...(detail ? { enabled: false } : {}) },
    ...(c ? { txtJobNarrNo: { value: s(c.number) }, txtDateNarr: { value: c.date }, txtTimeNarr: { value: c.time }, txtUsergrp: { value: c.userGroup } }
      : detail ? { txtJobNarrNo: { value: "0" } }                                   // a sub job with no comments: number 0, the rest blank (VHSR08IS-RET-NARR)
      : job ? { txtJobNarrNo: { value: "1" }, txtDateNarr: { value: stamp.date }, txtTimeNarr: { value: stamp.time }, txtUsergrp: { value: uid } } : { txtJobNarrNo: { value: "0" } }),
    pbtPrv: { enabled: !!detail && narr > 0 }, pbtNxt: { enabled: !!detail && narr < (detail?.comments.length ?? 0) - 1 },
    pbtCreate: { enabled: !!job && !busy }, pbtAddComments: { enabled: !!job && sel > 0 },
  };
  const field: Record<string, keyof SplitForm> = { txtDateIn: "dateIn", txtStockNo: "stockNo", txtSerNo: "serialNo", txtBatchQty: "quantity", mleJobNarrative: "comment" };
  const create = () => job && call(() => api.createSubJob(job.job, { ...f, dateIn: toIso(f.dateIn), quantity: Number(f.quantity) || 0 }), r => r.message).then(r => {
    if (r) { setStamp(stampNow(app.session?.user)); setJob(r.job); setSel(0); setDetail(null); setF(x => ({ ...x, stockNo: "", serialNo: "", quantity: "1", comment: "" })); }
  });
  return (
    <BoundScreen code="VHSR08I" widgets={widgets} busy={busy}
      onChange={(w, v) => { const k = field[w]; if (k) setF(x => ({ ...x, [k]: k === "stockNo" ? String(v).toUpperCase() : String(v) })); if (w === "txtJobNo") setJobNo(String(v).toUpperCase()); }}
      onCommit={w => { if (w === "txtJobNo" && jobNo.trim() && jobNo.trim() !== job?.job) { setSel(0); setDetail(null); void load(); } }}
      onSelect={(w, i) => {
        if (w === "ddlWorkType") setF(x => ({ ...x, workType: codeAt(wt, i) }));
        if (w === "cmbReprArea") setF(x => ({ ...x, repairArea: codeAt(ra, i) }));
        if (w === "cntPrevSubJobAction") pickSub(i);
      }}
      onPress={w => {
        if (w === "pbtCreate") return void create();
        if (w === "pbtPrv") return setNarr(x => Math.max(0, x - 1));
        if (w === "pbtNxt") return setNarr(x => Math.min((detail?.comments.length ?? 1) - 1, x + 1));
        if (w === "pbtAddComments" && job && sel) return open(app, "VHSR02I", "Comments", { jobNo: job.job, subJobDocNo: job.subJobs[sel - 1].doc, jobIndicator: "JOB" });
        if (w === "pbtClear") { setStamp(stampNow(app.session?.user)); setSel(0); setDetail(null); setF(x => ({ ...x, dateIn: today(), stockNo: "", serialNo: "", quantity: p.jobNo ? "1" : "0", comment: "" })); return; }   // VHSR08IS-CLEAR: from VHSR01I CLR-FLDS (1), else the work area is emptied (0)
        if (w === "pbtReturn") { Object.assign(kept08, { jobNo: "", job: null, sel: 0 }); return app.back(); }
      }} />
  );
}

/* ---- VHSR01I: in the door --------------------------------------------------------------------------------------------- */
type InDoorForm = { workType: string; dateIn: string; repairArea: string; sentFrom: string; printControlNo: string; car: string; dept: string; equipmentType: string;
  equipmentId: string; incident: string; stockNo: string; serialNo: string; quantity: string; comment: string };
const EMPTY_IN: InDoorForm = { workType: "", dateIn: "", repairArea: "", sentFrom: "", printControlNo: "", car: "", dept: "", equipmentType: "", equipmentId: "",
  incident: "", stockNo: "", serialNo: "", quantity: "1", comment: "" };
const kept01: { f: InDoorForm | null; created: string } = { f: null, created: "" };

/** VHSR01I – opening loads work types, repair areas and the user's departments (VHSRWT, VHSRRA, VHSRUD); a department lists its
 * equipment types (VHSR01B) or checks an equipment id (VHSR01C); Create makes the job (VHINC6A, VHSR01C, VHSRVS, VHSR01D, VHSR01A);
 * Job Split opens VHSR08I for the job made */
export function InDoorPage() {
  const app = useApp();
  const [opts, setOpts] = useState<api.InDoorOptions | null>(null), [types, setTypes] = useState<api.Code[]>([]);
  const [f, setF] = useState<InDoorForm>(kept01.f ?? { ...EMPTY_IN, dateIn: today() });
  const [created, setCreated] = useState(kept01.created), [loc, setLoc] = useState("");
  // User / Date / Time / Narr No of the job's comment: the signed-on user and now at open, after Clear and after Create (VHSR01IS-INIT, -CLEAR, -CLR-AFTDB)
  const [stamp, setStamp] = useState(() => stampNow(app.session?.user));
  const uid = (app.session?.user ?? "").slice(0, 8);   // read live: the session may arrive after the page opens
  const { busy, call } = useCall();
  useEffect(() => { kept01.f = f; kept01.created = created; }, [f, created]);
  useEffect(() => { api.inDoorOptions().then(o => { setOpts(o); setF(x => ({ ...x, workType: x.workType || o.workType })); }).catch(e => app.toast(text(e), "err")); }, [app]);
  const byId = !!opts && opts.equipmentIdDepartments.includes(f.dept);
  useEffect(() => { setTypes([]); if (f.dept && opts && !byId) api.equipmentTypes(f.dept).then(setTypes).catch(() => setTypes([])); }, [f.dept, opts, byId]);
  const checkId = () => f.dept && f.equipmentId.trim() && api.equipment(f.dept, f.equipmentId.trim())
    .then(e => { setLoc(e?.location ?? ""); setF(x => ({ ...x, equipmentType: e?.type ?? x.equipmentType })); }).catch(e => { setLoc(""); app.toast(text(e), "err"); });
  const wt = opts?.workTypes ?? [], ra = opts?.repairAreas ?? [], depts = opts?.departments ?? [];
  const car = !!f.car.trim();
  const widgets: Record<string, BoundWidget> = {
    ddlWorkType: { items: wt.map(x => x.code), selected: [codeIndex(wt, f.workType)] },
    cmbReprArea: { items: shown(ra), selected: [codeIndex(ra, f.repairArea)] },
    ddlDeptCd: { items: depts, selected: [at(depts, f.dept)], enabled: !car },
    cmbEquipType: { items: shown(types), selected: [codeIndex(types, f.equipmentType)], enabled: !car && !!f.dept && !byId },
    txtDateIn: { value: f.dateIn }, txtSentFrom: { value: f.sentFrom }, txtVehPrtCtlNo: { value: f.printControlNo }, txtCarNo: { value: f.car },
    txtEquipId: { value: f.equipmentId, enabled: byId && !car }, txtEquipLoc: { value: loc },
    txtStockNo: { value: f.stockNo }, txtSerNo: { value: f.serialNo }, txtBatchQty: { value: f.quantity }, txtIncdNo: { value: f.incident },
    mleNarrative: { value: f.comment },
    txtUsergrp: { value: uid }, txtDispdateincd: { value: stamp.date }, txtDisptimeincd: { value: stamp.time }, txtNarrno: { value: "1" },
    pbtCreate: { enabled: !created && !busy }, pbtJobSplit: { enabled: !!created },
  };
  const field: Record<string, keyof InDoorForm> = { txtDateIn: "dateIn", txtSentFrom: "sentFrom", txtVehPrtCtlNo: "printControlNo", txtCarNo: "car", txtEquipId: "equipmentId",
    txtStockNo: "stockNo", txtSerNo: "serialNo", txtBatchQty: "quantity", txtIncdNo: "incident", mleNarrative: "comment" };
  const create = () => call(() => api.createJob({ ...f, dateIn: toIso(f.dateIn), quantity: Number(f.quantity) || 0 }), r => r.message).then(r => { if (r) { setCreated(r.job); setStamp(stampNow(app.session?.user)); } });
  return (
    <BoundScreen code="VHSR01I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        const k = field[w]; if (!k) return;
        const val = ["stockNo", "equipmentId"].includes(k) ? String(v).toUpperCase() : String(v);
        setF(x => ({ ...x, [k]: val, ...(k === "car" && val.trim() ? { dept: "", equipmentType: "", equipmentId: "" } : {}) }));
      }}
      onCommit={w => { if (w === "txtEquipId") void checkId(); }}
      onSelect={(w, i) => {
        if (w === "ddlWorkType") setF(x => ({ ...x, workType: codeAt(wt, i) }));
        if (w === "cmbReprArea") setF(x => ({ ...x, repairArea: codeAt(ra, i) }));
        if (w === "ddlDeptCd") { setLoc(""); setF(x => ({ ...x, dept: depts[i - 1] ?? "", equipmentType: "", equipmentId: "" })); }
        if (w === "cmbEquipType") setF(x => ({ ...x, equipmentType: codeAt(types, i) }));
      }}
      onPress={w => {
        if (w === "pbtCreate") return void create();
        if (w === "pbtJobSplit" && created) return open(app, "VHSR08I", "Job Split", { jobNo: created });
        if (w === "pbtClear") { setF({ ...EMPTY_IN, dateIn: today(), workType: opts?.workType ?? "" }); setStamp(stampNow(app.session?.user)); setCreated(""); setLoc(""); return; }
        if (w === "pbtReturn") { Object.assign(kept01, { f: null, created: "" }); return app.back(); }
      }} />
  );
}

/* ---- VHSR03I: labor detail and close ----------------------------------------------------------------------------------- */
const L_DATE = ["txtWorkDate", "txtWorkDate1", "txtWorkDate2", "txtWorkDate3", "txtWorkDate4", "txtWorkDate5"];
const L_EMPL = ["txtEmplNo", "txtEmplNo1", "txtEmplNo2", "txtEmplNo31", "txtEmplNo4", "txtEmplNo5"];
const L_HRS = ["txtLaborHrs", "txtLaborHrs1", "txtLaborHrs2", "txtLaborHrs3", "txtLaborHrs4", "txtLaborHrs5"];
type Line = { date: string; employee: string; hours: string };
const blankLines = (): Line[] => Array.from({ length: 6 }, () => ({ date: "", employee: "", hours: "" }));
const kept03: { jobNo: string; doc: string; listed: boolean } = { jobNo: "", doc: "", listed: false };

/** VHSR03I – List shows the sub job's labor (VHSR03F, VHSR03A, VHSR09A) and repair comments (Prv / Nxt: VHSR03B); Add Labor adds the
 * typed lines (VHSR03D); Comments opens VHSR02I for the repair comments; Close Job closes the sub job (VHSR03D, VHSR03E) */
export function LaborPage() {
  const app = useApp();
  const p = useJobParams();
  const back = !p.jobNo && kept03.listed;
  const [jobNo, setJobNo] = useState(p.jobNo ?? (back ? kept03.jobNo : "")), [doc, setDoc] = useState(p.subJobDocNo != null ? String(p.subJobDocNo) : back ? kept03.doc : "");
  const [d, setD] = useState<api.LaborDetails | null>(null), [lines, setLines] = useState(blankLines());
  const [narr, setNarr] = useState(0), [comment, setComment] = useState("");
  const { busy, call } = useCall();
  useEffect(() => { kept03.jobNo = jobNo; kept03.doc = doc; kept03.listed = !!d; }, [jobNo, doc, d]);
  const load = (j = jobNo, n = doc) => call(() => api.laborDetails(j.trim(), Number(n) || 0)).then(r => {
    if (r) { setD(r); setNarr(Math.max(0, r.comments.length - 1)); if (r.note) app.toast(r.note); }
  });
  useEffect(() => { if (p.jobNo || back) void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const c = d?.comments[narr];
  const widgets: Record<string, BoundWidget> = {
    txtJobNo: { value: jobNo }, txtDocNo: { value: doc },
    cntLaborDetails: { rows: (d?.labor ?? []).map(l => [l.date, l.employee, s(l.hours)]), selected: [0] },
    mleJobReprNarr: { value: c ? c.text : comment, enabled: !c && !!d }, txtNarrNo: { value: c ? s(c.number) : "" },
    ...Object.fromEntries(L_DATE.map((w, i) => [w, { value: lines[i].date }])),
    ...Object.fromEntries(L_EMPL.map((w, i) => [w, { value: lines[i].employee }])),
    ...Object.fromEntries(L_HRS.map((w, i) => [w, { value: lines[i].hours }])),
    pbtPrv: { enabled: !!c && narr > 0 }, pbtNxt: { enabled: !!c && narr < (d?.comments.length ?? 0) - 1 },
    // Comments is off until a sub job is listed (the old aboutToOpen disable); Add Labor and Close Job stay on, the old checks answer
    pbtAddRepr: { enabled: !busy }, pbtComments: { enabled: !!d }, pbtCloseJob: { enabled: !busy },
  };
  const add = () => call(() => api.addLabor({ jobNo: d?.job ?? jobNo.trim(), doc: d?.doc ?? (Number(doc) || 0), comment,
    lines: lines.filter(l => l.date || l.employee || l.hours).map(l => ({ date: toIso(l.date), employee: l.employee.trim(), hours: l.hours.trim() ? Number(l.hours) : null })) }),
  r => r.message).then(r => { if (r) { setD(r.details); setLines(blankLines()); setComment(""); setNarr(Math.max(0, r.details.comments.length - 1)); } });
  return (
    <BoundScreen code="VHSR03I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        const val = String(v);
        if (w === "txtJobNo") setJobNo(val.toUpperCase());
        if (w === "txtDocNo") setDoc(val);
        if (w === "mleJobReprNarr" && !c) setComment(val);
        const set = (k: keyof Line, i: number) => setLines(ls => ls.map((l, j) => j === i ? { ...l, [k]: val } : l));
        if (L_DATE.includes(w)) set("date", L_DATE.indexOf(w));
        if (L_EMPL.includes(w)) set("employee", L_EMPL.indexOf(w));
        if (L_HRS.includes(w)) set("hours", L_HRS.indexOf(w));
      }}
      onPress={w => {
        if (w === "pbtList") return void load();
        if (w === "pbtPrv") return setNarr(x => Math.max(0, x - 1));
        if (w === "pbtNxt") return setNarr(x => Math.min((d?.comments.length ?? 1) - 1, x + 1));
        if (w === "pbtAddRepr") return void add();
        if (w === "pbtComments" && d) return open(app, "VHSR02I", "Comments", { jobNo: d.job, subJobDocNo: d.doc, jobIndicator: "REPAIR" });
        if (w === "pbtCloseJob") {
          const j = d?.job ?? jobNo.trim(), n = d?.doc ?? (Number(doc) || 0);
          return void call(() => api.closeSubJob(j, n), r => r.message).then(r => { if (r) void load(j, String(n)); });
        }
        if (w === "pbtClear") { setD(null); setLines(blankLines()); setComment(""); if (!p.jobNo) { setJobNo(""); setDoc(""); } return; }
        if (w === "pbtReturn") { Object.assign(kept03, { jobNo: "", doc: "", listed: false }); return app.back(); }
      }} />
  );
}

/* ---- VHSR09I: repair detail ---------------------------------------------------------------------------------------------- */
const R_STOCK = ["txtStockNo1", "txtStockNo11", "txtStockNo12", "txtStockNo13", "txtStockNo14", "txtStockNo15"];
const R_SER = ["txtSerNo", "txtSerNo1", "txtSerNo2", "txtSerNo3", "txtSerNo4", "txtSerNo5"];
const R_PART = ["txtPartCd", "txtPartCd1", "txtPartCd2", "txtPartCd3", "txtPartCd4", "txtPartCd5"];
const R_FAULT = ["txtFaultCd", "txtFaultCd1", "txtFaultCd2", "txtFaultCd3", "txtFaultCd4", "txtFaultCd5"];
const R_QTY = ["txtQty", "txtQty1", "txtQty2", "txtQty3", "txtQty4", "txtQty5"];
type RLine = { stockNo: string; serialNo: string; component: string; faultCode: string; quantity: string };
/** the six entry rows as the old screen fills them at open and after Clear (VHSR09IS-CLEAR: every Qty = 1) */
const blankRepairs = (): RLine[] => Array.from({ length: 6 }, () => ({ stockNo: "", serialNo: "", component: "", faultCode: "", quantity: "1" }));
const R_COLS: [string[], keyof RLine][] = [[R_STOCK, "stockNo"], [R_SER, "serialNo"], [R_PART, "component"], [R_FAULT, "faultCode"], [R_QTY, "quantity"]];
const kept09: { jobNo: string; doc: string; listed: boolean } = { jobNo: "", doc: "", listed: false };

/** VHSR09I – List shows the sub job's repairs (VHSR09B, VHSR09A); the kit losing focus checks it (VHSR09C); a stock number losing focus
 * shows its description (VHSR09H); Add Repair / No Repair add the lines or the no-repair kit (VHSR09D..G); Labor Detail opens VHSR03I */
export function RepairDetailPage() {
  const app = useApp();
  const back = kept09.listed;
  const [jobNo, setJobNo] = useState(back ? kept09.jobNo : ""), [doc, setDoc] = useState(back ? kept09.doc : "1");   // VHSR09IS-INIT: Doc No = 1
  const [d, setD] = useState<api.RepairDetail | null>(null), [lines, setLines] = useState(blankRepairs()), [kitNo, setKitNo] = useState("");
  const [kitOk, setKitOk] = useState(true);   // VHSR09IS-KIT: a kit that is not defined / has no details turns Add Repair and No Repair off
  const { busy, call } = useCall();
  useEffect(() => { kept09.jobNo = jobNo; kept09.doc = doc; kept09.listed = !!d; }, [jobNo, doc, d]);
  const list = () => call(() => api.repairDetail(jobNo.trim(), Number(doc) || 0)).then(r => { if (r) setD(r); });
  // VHSR09IS-AFT-SR03I
  useEffect(() => { if (back) void list(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const checkKit = () => call(() => api.kit(kitNo.trim()), k => k.description).then(k => setKitOk(!!k));
  // Add Repair, No Repair, Labor Detail and Kit are off until List finds the sub job (VHSR09IS-AFT-CHKST / VHSR09IS-RET-DATA)
  const add = (noRepair: boolean) => {
    // VHSR09IS-ADDREPR: a row with data needs Quantity > 0
    const bad = lines.map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => (l.stockNo || l.serialNo || l.component || l.faultCode) && !(Number(l.quantity.trim() || "1") > 0))[0];
    if (bad) { app.toast(`Line: ${bad.n} - Quantity must be > 0.`, "err"); return Promise.resolve(); }
    return call(() => api.addRepairs({ jobNo: d?.job ?? jobNo.trim(), doc: d?.doc ?? (Number(doc) || 0), kitNo: kitNo.trim(), noRepair,
    lines: lines.filter(l => l.stockNo || l.serialNo || l.component || l.faultCode).map(l => ({ ...l, quantity: l.quantity.trim() ? Number(l.quantity) : 1 })) }),
    r => r.message).then(r => { if (r) { setD(r.detail); setLines(blankRepairs()); setKitNo(""); setKitOk(true); } });
  };
  const widgets: Record<string, BoundWidget> = {
    DETAILS: { rows: (d?.repairs ?? []).map(r => [r.stockNo, r.serialNo, r.component, r.faultCode, s(r.quantity)]), selected: [0] },
    ...Object.fromEntries(R_COLS.flatMap(([ws, k]) => ws.map((w, i) => [w, { value: lines[i][k] }]))),
    pbtAddRepair: { enabled: !busy && !!d && kitOk }, Push_Button2: { enabled: !busy && !!d && kitOk }, pbtLaborDetail: { enabled: !busy && !!d },
    pbtKit: { enabled: !!d }, txtKit: { value: kitNo, enabled: !!d },
    // DISABLE-LIST once a sub job is listed: Job No, Doc No and List stay off until Clear
    txtJobNo: { value: jobNo, enabled: !d }, txtDocNo: { value: doc, enabled: !d }, pbtList: { enabled: !busy && !d },
  };
  return (
    <BoundScreen code="VHSR09I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        const val = String(v).toUpperCase();
        if (w === "txtJobNo") setJobNo(val);
        if (w === "txtDocNo") setDoc(val);
        if (w === "txtKit") { setKitNo(val); setKitOk(true); }
        for (const [ws, k] of R_COLS) { const i = ws.indexOf(w); if (i >= 0) setLines(ls => ls.map((l, j) => j === i ? { ...l, [k]: val } : l)); }
      }}
      onCommit={w => {
        if (w === "txtKit") { if (kitNo.trim()) void checkKit(); else setKitOk(true); }
        // the Qty converter's empty-makes-default: an emptied Qty goes back to 1
        const q = R_QTY.indexOf(w);
        if (q >= 0 && !lines[q].quantity.trim()) setLines(ls => ls.map((l, j) => j === q ? { ...l, quantity: "1" } : l));
        const i = R_STOCK.indexOf(w);
        if (i >= 0 && lines[i].stockNo.trim()) void api.stockDescription(lines[i].stockNo.trim()).then(r => { if (r.description) app.toast(r.description); }).catch(e => app.toast(text(e), "err"));
      }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtKit" && kitNo.trim()) return void checkKit();
        if (w === "pbtAddRepair") return void add(false);
        if (w === "Push_Button2") return void add(true);
        if (w === "pbtLaborDetail") return open(app, "VHSR03I", "Labor Detail", { jobNo: d?.job ?? jobNo.trim(), subJobDocNo: d?.doc ?? (Number(doc) || 0) });
        if (w === "pbtClear") { setD(null); setLines(blankRepairs()); setKitNo(""); setKitOk(true); setJobNo(""); setDoc("1"); return; }
        if (w === "pbtReturn") { Object.assign(kept09, { jobNo: "", doc: "", listed: false }); return app.back(); }
      }} />
  );
}
