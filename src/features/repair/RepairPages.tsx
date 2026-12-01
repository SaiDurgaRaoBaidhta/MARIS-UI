/* Vehicle repair on the clean API (/api/v1/repair), drawn as the old screens: VHRV01I (repairs of an incident), VHRV03I (repairs of
 * an event, RVE), VHRV04I (repair maintenance: update / delete) and VHRV02I (a repair's components). Each page is the old screen's
 * layout (BoundScreen) with its widgets bound by their EGL names, as the old VHRVxxIConnections bound them
 * (tools/egl-connections.mjs VHRV01I …), and enabled / disabled as the old statement groups did (VHRV01IS-LIST, -PREV-ACT, -SELECT,
 * -CLEAR, VHRV04IS-SELECT …). The narrative window (VHNAR01I) and the components (VHRV02I) open as pages over the repair screen; coming
 * back re-runs what the old screen ran on their closedWidget (VHRV01IS-AFT-NAR / VHRV04IS-AFT-NAR, VHRV01IS-LIST). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import * as api from "./api";
import type { ComponentInput, Components, IncidentRepairs, Options, RepairDetails, RepairInput, RepairScreen } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const pad = (n: number) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}`; };
const now = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };

/** what the user types for a repair, as the old fields hold it (text) */
type Form = Record<Exclude<keyof RepairInput, "laborHours">, string> & { laborHours: string };
const EMPTY: Form = { cause: "", system: "", subSystem: "", disposition: "", date: "", time: "", location: "", employee: "", warranty: "", laborHours: "0.0",
  partControl: "", serialOn: "", serialOff: "", narrative: "" };
const input = (f: Form): RepairInput => ({ ...f, laborHours: f.laborHours.trim() === "" ? null : Number(f.laborHours) });
const fromDetails = (d: RepairDetails): Form => ({ cause: d.cause, system: d.system, subSystem: d.subSystem, disposition: d.disposition, date: d.date, time: d.time,
  location: d.location, employee: d.employee, warranty: d.warranty, laborHours: String(d.laborHours ?? ""), partControl: d.partControl, serialOn: d.serialOn,
  serialOff: d.serialOff, narrative: "" });

/** the repair detail fields: EGL widget -> form field (DISP-REPR-DATA_of_VHRV01IW); VHRV03I has only the date and time */
const FIELDS: Record<string, keyof Form> = { txtRepairCauseCode: "cause", txtSys: "system", txtSub: "subSystem", txtReprDisposition: "disposition",
  txtRepDate: "date", txtRepTime: "time", txtReprloc: "location", txtEmpNo: "employee", txtWarranty: "warranty", txtLaborHours: "laborHours",
  txtPartCtlNo: "partControl", txtSerOn: "serialOn", txtSerOff: "serialOff" };
const EVENT_FIELDS: Record<string, keyof Form> = { txtRepDate: "date", txtRepTime: "time" };

/** each screen's own button names */
const BUTTONS: Record<RepairScreen, { close?: string; narr: string; cmpnt?: string }> = {
  VHRV01I: { close: "pbtCloseIncident", narr: "pbtAddNarr", cmpnt: "pbtAddCmpnt" },
  VHRV03I: { close: "pbtCloseIncds", narr: "pbtAddNarr" },
  VHRV04I: { narr: "pbtAddNarr", cmpnt: "pbtAddCmpnt" },
};

/* what a repair screen shows, kept while a child window (narrative, components) is open over it */
interface Kept { incd: string; inc: IncidentRepairs | null; sel: number; d: RepairDetails | null; form: Form; ni: number; locked: boolean; child: "" | "VHNAR01I" | "VHRV02I" }
const fresh = (): Kept => ({ incd: "", inc: null, sel: 0, d: null, form: EMPTY, ni: 0, locked: false, child: "" });
const kept: Record<RepairScreen, Kept> = { VHRV01I: fresh(), VHRV03I: fresh(), VHRV04I: fresh() };
let optionsOnce: Promise<Options> | null = null;
const options = () => optionsOnce ??= api.options().catch(e => { optionsOnce = null; throw e; });

/** VHRV01I – Vehicle Repair Tracking, VHRV03I – Vehicle Repair Tracking (RVE), VHRV04I – Vehicle Repair Tracking Maintenance */
export function RepairPage({ screen }: { screen: RepairScreen }) {
  const app = useApp();
  const k = kept[screen];
  const back = k.child;            // coming back from a child window
  const [opts, setOpts] = useState<Options | null>(null);
  const [incd, setIncd] = useState(back ? k.incd : "");
  const [inc, setInc] = useState<IncidentRepairs | null>(back ? k.inc : null);
  const [sel, setSel] = useState(back ? k.sel : 0);
  const [d, setD] = useState<RepairDetails | null>(back ? k.d : null);
  // VHRV01I's layout starts Labor Hrs at 0.0 (VHRV01IS-INIT); the other screens' are blank
  const blank: Form = screen === "VHRV01I" ? EMPTY : { ...EMPTY, laborHours: "" };
  const [form, setForm] = useState<Form>(back ? k.form : blank);
  const [ni, setNi] = useState(back ? k.ni : 0);                 // the narrative shown (DISP-INDEX - 1)
  const [locked, setLocked] = useState(back ? k.locked : false); // DISABLE-INCDLIST after a repair is added
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept[screen], { incd, inc, sel, d, form, ni, locked }); }, [screen, incd, inc, sel, d, form, ni, locked]);
  const user = app.session?.user ?? "";
  const event = screen === "VHRV03I", maint = screen === "VHRV04I";
  const B = BUTTONS[screen];

  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const clear = () => { setIncd(""); setInc(null); setSel(0); setD(null); setForm(blank); setNi(0); setLocked(false); };
  /** VHRV01IS-LIST / VHRV03IS-LIST / VHRV04IS-LIST (VHINC2D, VHRV01A) and VHRV01IS-PREV-ACT */
  const list = async (no = incd) => {
    setSel(0); setD(null); setNi(0);
    try {
      const r = await api.incident(screen, no);
      setInc(r);
      // VHRV01I carries the last repair's location, date, time and employee into the next one (VHRV01IW-RETAIN)
      setForm({ ...blank, ...(screen === "VHRV01I" && r.defaults ? { location: r.defaults.location, date: r.defaults.date, time: r.defaults.time, employee: r.defaults.employee } : {}) });
    } catch (e) { setInc(null); setForm(blank); throw e; }
  };
  /** VHRV01IS-SELECT / VHRV03IS-SELECT / VHRV04IS-SELECT (VHRV01A, VHRV01F) */
  const choose = async (i: number, at = 0) => {
    const p = inc?.repairs[i - 1]; if (!p || !inc) return;
    const x = await api.repair(inc.incident, p.document);
    setSel(i); setD(x); setNi(Math.min(at, Math.max(0, x.narratives.length - 1))); setForm(fromDetails(x));
  };

  useEffect(() => {
    if (!event) options().then(setOpts).catch(e => app.toast(text(e), "err"));   // VHRV01IS-INIT: VHRV01C, VHRV01D
    if (!back) { kept[screen] = fresh(); return; }
    kept[screen].child = "";
    // VHNAR01I closed: VHRV01IS-AFT-NAR / VHRV03IS-AFT-NAR / VHRV04IS-AFT-NAR (VHRV01F); VHRV02I closed: VHRV01IS-LIST
    if (back === "VHNAR01I" && k.inc && k.sel) void run(() => choose(k.sel, k.ni));
    if (back === "VHRV02I" && screen === "VHRV01I" && k.inc) void run(() => list(k.inc!.incident));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const listed = !!inc, chosen = !!d;
  const deleted = maint && d?.deleted === "Y";       // VHRV04IW-TRIGGER DISABLE4DEL
  const n = d?.narratives[ni];
  const fields = event ? EVENT_FIELDS : FIELDS;
  const zero = screen === "VHRV01I" ? "0" : "";      // only VHRV01I's layout starts its numbers at 0
  // the detail fields: VHRV01I / VHRV03I enable them after List and disable them for a chosen repair (ENABLE- / DISABLE-FIELDS);
  // VHRV04I keeps them open except for a deleted repair
  const fieldsOn = maint ? !deleted : listed && !chosen;
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      txtIncidentNo: { value: incd, ...(locked ? { enabled: false } : {}) }, pbtSearch: { enabled: !locked },   // ENABLE- / DISABLE-INCDLIST
      txtCarno: { value: inc?.car ?? "" }, txtVehincdstat: { value: inc?.status ?? "" }, txtCondashno: { value: inc?.consist ?? "" },
      txtReprdocno: { value: d ? String(d.document) : inc ? String(inc.nextDocument) : zero },
      Text1: { value: d?.deleted ?? "" },
      cntPreviousRepairs: { rows: (inc?.repairs ?? []).map(r => [String(r.document), r.date, r.narrative]), selected: [sel] },
      // VHRV01I's captured layout has these read-only already: they are only named enabled / disabled where the layout lets them be typed in
      ...Object.fromEntries(Object.entries(fields).map(([name, f]) => [name, { value: form[f], ...(screen === "VHRV01I" ? {} : { enabled: fieldsOn }) }])),
      // the narrative shown (DISP-REPR-NARR): the chosen repair's, or the new repair's own (narrative 1, this user, now)
      mleRepairNarrative: { value: n ? n.text : chosen ? "" : form.narrative, ...(screen === "VHRV01I" ? {} : { enabled: listed && !chosen && !deleted }) },
      txtReprNarrNo: { value: n ? String(n.number) : chosen ? "" : listed ? "1" : zero },
      txtUsergrp: { value: n ? n.userGroup : chosen ? "" : user },
      txtDateNarr: { value: n ? n.date : chosen ? "" : today() }, txtTimeNarr: { value: n ? n.time : chosen ? "" : now() },
      pbtPrev: { enabled: chosen && ni > 0 }, pbtNext: { enabled: chosen && !!d && ni < d.narratives.length - 1 },
      pbtAddRepr: { enabled: listed && !chosen },
      [B.narr]: { enabled: chosen && !deleted },
    };
    if (B.close) w[B.close] = { enabled: listed && (chosen || (inc?.repairs.length ?? 0) > 0) };
    if (B.cmpnt) w[B.cmpnt] = { enabled: chosen && !deleted };
    if (maint) { w.Push_Button1 = { enabled: chosen && !deleted }; w.Push_Button2 = { enabled: chosen && !deleted }; }
    return w;
  }, [incd, locked, inc, d, sel, listed, fields, form, fieldsOn, n, chosen, deleted, user, ni, B, maint, screen, zero]);

  /** the narrative window (VHNAR01I) with what the old screen passes it (VHNARIW-PASSVALUE) */
  const openNarrative = () => {
    if (!inc || !d) return;
    const params = { incdNo: inc.incident, reprDocNo: d.document, narrNo: n?.number ?? "", currentRow: n?.number ?? "", maxRows: d.narratives.length,
      narr: n?.text ?? "", dateNarr: n?.date ?? "", timeNarr: n?.time ?? "", userGrp: n?.userGroup ?? user, storeUserGrp: user };
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "").map(([a, v]) => [a, String(v)]));
    kept[screen].child = "VHNAR01I";
    app.open({ kind: "screen", key: `egl:VHNAR01I?${q}`, label: "Narrative", params });
  };
  const openComponents = () => {
    if (!inc || !d) return;
    kept[screen].child = "VHRV02I";
    app.open({ kind: "screen", key: "egl:VHRV02I", label: maint ? "Component Maintenance" : "Repair Components",
      params: { incdNo: inc.incident, reprDocNo: d.document, carNo: inc.car, system: d.system, subSystem: d.subSystem, guiName: screen } });
  };
  const done = (r: api.Result) => { if (r.message) app.toast(r.message, r.done ? "ok" : "err"); return r.done; };

  return (
    <BoundScreen code={screen} widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "txtIncidentNo") return setIncd(String(v).toUpperCase());
        if (w === "mleRepairNarrative") return setForm(f => ({ ...f, narrative: String(v) }));
        const f = fields[w]; if (f) setForm(x => ({ ...x, [f]: String(v) }));
      }}
      onSelect={(w, i) => { if (w === "cntPreviousRepairs" && i > 0) void run(() => choose(i)); }}
      onPress={w => {
        if (w === "pbtSearch") return void run(() => list());
        if (w === "pbtClear") return clear();
        if (w === "pbtReturn") { kept[screen] = fresh(); return app.back(); }
        if (w === "pbtPrev") return setNi(x => Math.max(0, x - 1));
        if (w === "pbtNext") return setNi(x => Math.min((d?.narratives.length ?? 1) - 1, x + 1));
        if (!inc) return;
        if (w === "pbtAddRepr") return void run(async () => {
          // VHRV01IS-ADD-REPR (VHRV01E, VHRV01B) / VHRV03IS-ADD-REPR (VHRV03A); added: RECORDS-ADDED-MSG lists again
          const r = event ? await api.addEventRepair(inc.incident, { date: form.date, time: form.time, narrative: form.narrative }) : await api.addRepair(inc.incident, input(form));
          if (r.done) { app.toast(r.message || "REPAIR RECORD ADDED", "ok"); if (!maint) setLocked(true); await list(inc.incident); }
          else if (r.message) app.toast(r.message, "err");
        });
        if (w === B.close) return void run(async () => {
          // VHRV01IS-CLOSE-INC (VHRV01B) / VHRV03IS-CLOSE-INC (VHRV03A), then -AFT-CLOSE
          const r = event ? await api.closeEvent(inc.incident) : await api.closeIncident(inc.incident);
          if (done(r)) clear();
        });
        if (w === B.narr) return openNarrative();
        if (w === B.cmpnt) return openComponents();
        if (maint && d && w === "Push_Button1") return void run(async () => {
          // VHRV04IS-SYS-CHG: a new system / sub-system asks first (msgSysSubSysChg); VHRV04IS-CHG-REPR (VHRV4A1, VHRV4A2)
          if ((form.system !== d.system || form.subSystem !== d.subSystem) && !(await app.confirm(opts?.systemChangePrompt ?? "Change the system / sub-system?"))) return;
          if (done(await api.changeRepair(inc.incident, d.document, input(form)))) await list(inc.incident);
        });
        if (maint && d && w === "Push_Button2") return void run(async () => {
          // msgDeletePrompt -> VHRV04IS-DELETE + VHRV04IS-CHG-REPR (VHRV4A1 with DELETE-IND Y, VHRV4A2)
          if (!(await app.confirm(opts?.deletePrompt || "Do You Want To Delete This Repair Record all All Associated Component Records?"))) return;
          if (done(await api.deleteRepair(inc.incident, d.document))) await list(inc.incident);
        });
      }} />
  );
}

const NO_COMPONENT: ComponentInput = { component: "", type: "", fault: "", disposition: "", serialOn: "", serialOff: "" };
/** VHRV02I's component fields: EGL widget -> field (CMPNT-DATA-ROW_of_VHRV02IW) */
const CMPNT: Record<string, keyof ComponentInput> = { txtCmpntcd: "component", txtCmpntype: "type", txtCmpntfaultcd: "fault", txtReprdispcd: "disposition",
  txtSernoon: "serialOn", txtSernooff: "serialOff" };

export type ComponentsParams = { incdNo: string; reprDocNo: number; carNo: string; system: string; subSystem: string; guiName: string };

/** VHRV02I – a repair's components: Add (VHRV02B), Update (VHRV02C), Delete (VHRV02D, only when opened from VHRV04I), list (VHRV02A) */
export function ComponentsPage() {
  const app = useApp();
  const given = usePageParams<ComponentsParams>();
  // also opened by a link carrying the fields ("egl:VHRV02I?incdNo=…&reprDocNo=…&guiName=VHRV04I")
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  const q = new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : "");
  const incd = given.incdNo ?? q.get("incdNo") ?? "", doc = Number(given.reprDocNo ?? q.get("reprDocNo") ?? 0);
  const maintenance = (given.guiName ?? q.get("guiName")) === "VHRV04I";
  const sysSub = [given.system ?? q.get("system") ?? "", given.subSystem ?? q.get("subSystem") ?? ""].filter(Boolean).join("/");
  const [list, setList] = useState<Components | null>(null);
  const [sel, setSel] = useState(0);
  const [c, setC] = useState<ComponentInput>(NO_COMPONENT);
  const [busy, setBusy] = useState(false);
  const [deletePrompt, setDeletePrompt] = useState("");
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  /** VHRV02IS-RET-DATA, then EXECUTE-CLEAR */
  const after = (r: Components) => { setList(r); setSel(0); setC(NO_COMPONENT); if (r.message) app.toast(r.message, "ok"); };
  useEffect(() => {
    if (incd && doc) void run(async () => after(await api.components(incd, doc, maintenance)));   // VHRV02IS-INIT + -RET-DATA (VHRV02A)
    else app.toast("Open the components from a repair (Vehicle Repair or Repair Maintenance).", "err");
    if (maintenance) api.options().then(o => setDeletePrompt(o.componentDeletePrompt)).catch(() => undefined);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const rows = list?.components ?? [];
  const picked = sel ? rows[sel - 1] : undefined;
  const widgets: Record<string, BoundWidget> = {
    txtCarno: { value: given.carNo ?? q.get("carNo") ?? "" }, txtIncdno: { value: incd }, txtDocno: { value: doc ? String(doc) : "" }, txtSysSub: { value: sysSub },
    txtCmpntDocNo: { value: picked ? String(picked.document) : list ? String(list.nextDocument) : "" },
    ...Object.fromEntries(Object.entries(CMPNT).map(([w, f]) => [w, { value: c[f] }])),
    cntCmpntdet: { rows: rows.map(x => [String(x.document), x.component, x.type, x.disposition, x.fault, x.serialOn, x.serialOff]), selected: [sel] },
    pbtAdd: { enabled: !picked }, pbtUpdate: { enabled: !!picked },
    pbtDelete: { enabled: !!picked, visible: maintenance },     // VHRV02IS-HIDE: shown only for VHRV04I
  };
  const title = list?.title?.replace(/^\S+\s+-\s+/, "") || undefined;
  return (
    <BoundScreen code="VHRV02I" widgets={widgets} busy={busy} title={title}
      onChange={(w, v) => { const f = CMPNT[w]; if (f) setC(x => ({ ...x, [f]: String(v).toUpperCase() })); }}
      onSelect={(w, i) => {
        if (w !== "cntCmpntdet") return;
        const x = rows[i - 1]; setSel(x ? i : 0);
        setC(x ? { component: x.component, type: x.type, fault: x.fault, disposition: x.disposition, serialOn: x.serialOn, serialOff: x.serialOff } : NO_COMPONENT);
      }}
      onPress={w => {
        if (w === "pbtExit") return app.back();
        if (w === "pbtClear") { setSel(0); setC(NO_COMPONENT); return; }
        if (!incd || !doc) return;
        if (w === "pbtAdd" && !picked) return void run(async () => after(await api.addComponent(incd, doc, c, maintenance)));
        if (w === "pbtUpdate" && picked) return void run(async () => after(await api.updateComponent(incd, doc, picked.document, c, maintenance)));
        if (w === "pbtDelete" && picked && maintenance) return void app.confirm(deletePrompt || "Are you sure  you want to delete this Component record from the Database?")
          .then(ok => ok ? run(async () => after(await api.deleteComponent(incd, doc, picked.document))) : (setSel(0), setC(NO_COMPONENT)));
      }} />
  );
}
