/* Vehicle incidents of one car, drawn as the old screens (BoundScreen, widgets bound by their EGL names as the old
 * VHINCxxIConnections bound them): file one (VHINC08I), change one (VHINC09I), maintain any incident (VHINC10I).
 * "Narr Maint" / "Add Narrative" opens the narrative window (VHNAR01I) over the page; closing it lists the incident again
 * (the old VHNAR01I closedWidget -> VHINC09IS-AFT-NAR / VHINC10IS-AFT-NAR, which re-read it with VHINC1D). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { errText as message } from "@/shared/lib/errors";
import { at } from "@/shared/lib/lists";
import { pick } from "@/shared/lib/lists";
import { useKeyQuery } from "@/shared/hooks/useKeyQuery";
import { bindFields } from "@/shared/lib/bind";
import {
  changeIncident, createOptions, fileIncident, maintainIncident, maintainOptions, maintained, updatable,
  type CreateOptions, type Details, type Editing, type MaintainOptions, type Narrative,
} from "./vehicleApi";
import { menuIncidentType } from "./api";

/** a drop-down's entry (1-based) for a value; 0 = none */
const DIRECTIONS = ["A", "E", "N", "S", "W"];
const PRIORITIES = ["N", "Y"];

/** the screen key's query (links may carry ?type=…) */

/** opens the narrative window on the narrative shown (its contract: VHNAR01I query params, as the old PASSVALUE) */
function openNarrative(app: ReturnType<typeof useApp>, incident: string, list: Narrative[], index: number, text: string, userGroup: string) {
  const n = list[index];
  const q = { incdNo: incident, narrNo: String(n?.number ?? 1), currentRow: String(index + 1), maxRows: String(list.length),
    narr: n?.text ?? text, dateNarr: n?.date ?? "", timeNarr: n?.time ?? "", userGrp: n?.userGroup ?? userGroup, storeUserGrp: userGroup };
  app.open({ kind: "screen", key: `egl:VHNAR01I?${new URLSearchParams(q)}`, label: "Narrative", params: q });
}

/** VHINC08I – file a vehicle incident (Incident Yard YRD, Incident Shop - NOGO SHP, revenue problem fix REV) */
export function VehicleIncidentPage({ initialType }: { initialType?: string }) {
  const app = useApp();
  const params = usePageParams<{ type: string }>();
  const q = useKeyQuery();
  const top = app.stack[app.stack.length - 1];
  const type = (initialType || params.type || q.get("type") || q.get("typeInd") || (top.kind === "screen" ? menuIncidentType(top.key, top.label, ["YRD", "SHP", "REV"]) : "") || "YRD").toUpperCase();
  const [opt, setOpt] = useState<CreateOptions | null>(null);
  const empty = { car: "", symptom: "", duration: "", date: "", time: "", location: "", narrative: "" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  // opening (VHINC08IS-ENTRY): the title, the date, the discovered duration and the narrative's date / time / id
  const load = () => createOptions(type).then(o => { setOpt(o); setF({ ...empty, date: o.date, duration: o.duration }); }).catch(e => app.toast(message(e), "err"));
  useEffect(() => { void load(); }, [type]);   // eslint-disable-line react-hooks/exhaustive-deps

  const F: Record<string, keyof typeof empty> = { txtCarno: "car", txtSympcd: "symptom", txtDiscvdur: "duration", txtDateincd: "date", txtTimeincd: "time",
    txtLocation: "location", mleNarrative: "narrative" };
  const widgets: Record<string, BoundWidget> = {
    ...bindFields(F, k => ({ value: f[k] })),
    txtUsergrp: { value: opt?.userGroup ?? "" }, txtDispdateincd: { value: opt?.narrativeDate ?? "" }, txtDisptimeincd: { value: opt?.narrativeTime ?? "" },
    txtNarrno: { value: "1" },
    pbtCreate: { enabled: !!opt && !busy },
  };
  const create = async () => {
    if (!opt) return;
    setBusy(true);
    try {
      const r = await fileIncident({ type, ...f, narrativeDate: opt.narrativeDate, narrativeTime: opt.narrativeTime });
      setBusy(false);
      await app.info([r.message, ...r.warnings].join(" "), "Information Message");   // msgSuccessstore, then the window starts again
      setF({ ...empty, date: opt.date, duration: opt.duration });
    } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHINC08I" title={opt?.title} widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setF(x => ({ ...x, [F[w]]: String(v) })); }}
      onPress={w => {
        if (w === "pbtCreate") return void create();
        if (w === "pbtClear") return void load();
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

type Form = { status: string; type: string; symptom: string; duration: string; speed: string; direction: string; location: string; deferredPriority: string;
  hours: string; minutes: string };
const NO_FORM: Form = { status: "", type: "", symptom: "", duration: "", speed: "", direction: "", location: "", deferredPriority: "", hours: "", minutes: "" };

/* the incident listed, kept while the narrative window is open over the page */
type Kept = { no: string; listed: boolean; child: boolean };
const NONE: Kept = { no: "", listed: false, child: false };
const kept: Record<"VHINC09I" | "VHINC10I", Kept> = { VHINC09I: { ...NONE }, VHINC10I: { ...NONE } };
/** a fresh opening starts empty; back from the narrative window it lists the incident again */
const restored = (code: "VHINC09I" | "VHINC10I") => { if (!kept[code].child) kept[code] = { ...NONE }; kept[code].child = false; return kept[code].no; };

/** VHINC09I (change an incident of the user's types) and VHINC10I (maintain any incident): List, edit, Update */
function ChangePage({ code, maintain }: { code: "VHINC09I" | "VHINC10I"; maintain: boolean }) {
  const app = useApp();
  const [no, setNo] = useState(() => restored(code));
  const [d, setD] = useState<Details | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [opt, setOpt] = useState<MaintainOptions | null>(null);
  const [f, setF] = useState<Form>(NO_FORM);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { kept[code].no = no; }, [code, no]);

  const show = (x: Details, e: Editing | null) => {
    setD(x); setEditing(e); setIndex(0);
    setF({ status: x.status, type: x.type, symptom: x.symptom, duration: x.duration, speed: x.speed, direction: x.direction, location: x.location,
      deferredPriority: x.deferredPriority, hours: String(x.cumulativeHours), minutes: String(x.cumulativeMinutes) });
  };
  // List: VHINC09IS-RET-INCD / VHINC10IS-RET-INCD (VHINC1D, VHINC9A)
  const list = async (incident = no) => {
    setBusy(true);
    try {
      if (maintain) show(await maintained(incident.trim()), null);
      else { const r = await updatable(incident.trim()); show(r.incident, r.editing); }
      kept[code].listed = true;
    } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (maintain) maintainOptions().then(setOpt).catch(e => app.toast(message(e), "err"));   // VHINC10IS-ENTRY: statuses, durations
    if (kept[code].listed && kept[code].no) void list(kept[code].no);                          // back from the narrative window
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const clear = () => { setD(null); setEditing(null); setNo(""); setF(NO_FORM); setIndex(0); kept[code] = { ...NONE }; };
  const narrs = d?.narratives ?? [];
  const n = narrs[index];
  const update = async () => {
    if (!d) return;
    setBusy(true);
    try {
      const text = n?.text ?? "";
      const r = maintain
        ? await maintainIncident(d.incident, { status: f.status, type: f.type, symptom: f.symptom, duration: f.duration, speed: f.speed, direction: f.direction,
          location: f.location, deferredPriority: f.deferredPriority, cumulativeHours: Number(f.hours) || 0, cumulativeMinutes: Number(f.minutes) || 0,
          narrative: text, narrativeIndex: index })
        : await changeIncident(d.incident, { symptom: f.symptom, speed: f.speed, direction: f.direction, location: f.location, narrative: text, narrativeIndex: index });
      if (maintain) await app.info(r.message, "Information Message"); else app.toast(r.message, "ok");
      await list(d.incident);
    } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };

  const listed = !!d;
  const details = listed && (maintain || !!editing?.details);
  const speed = listed && (maintain || !!editing?.speedAndDirection);
  const statuses = (opt?.statuses ?? []).map(s => s.code);
  const durations = maintain ? opt?.durations ?? [] : d?.duration ? [d.duration] : [];
  const lu = d?.lastUpdate, mu = d?.maintenanceUpdate;
  const widgets: Record<string, BoundWidget> = {
    txtIncdno: { value: no, enabled: !listed }, pbtList: { enabled: !listed && !busy },
    txtCarno: { value: d?.car ?? "" }, txtCondashno: { value: d?.consist ?? "" }, txtCarsincon: { value: d?.carsInConsist ?? "" },
    txtDateincd: { value: d?.date ?? "" }, txtTimeincd: { value: d?.time ?? "" },
    txtSympcd: { value: f.symptom, enabled: details }, txtLocation: { value: f.location, enabled: details }, txtSpeed: { value: f.speed, enabled: speed },
    ddlDirection: { items: DIRECTIONS, selected: [at(DIRECTIONS, f.direction)], enabled: speed },
    ddlDiscvdur: { items: durations, selected: [at(durations, f.duration)], enabled: maintain && listed },
    // VHINC09I: the old screen enables it when the incident is deferred (ENABLE-DEFPRIORITY; the BFF sends editing.deferredPriority). The old
    // store (VHINC1C) did not save it on this screen either, so the choice is only shown, never sent. VHINC10I: enabled once listed.
    ddlDefprty: { items: PRIORITIES, selected: [at(PRIORITIES, f.deferredPriority)], enabled: listed && (maintain || !!editing?.deferredPriority) },
    txtDatelast: { value: lu?.date ?? "" }, txtTimelast: { value: lu?.time ?? "" }, txtTermlast: { value: lu?.terminal ?? "" },
    txtDatemaint: { value: mu?.date ?? "" }, txtTimemaint: { value: mu?.time ?? "" }, txtTermmaint: { value: mu?.terminal ?? "" },
    mleNarrative: { value: n?.text ?? "" },
    // before List the old entry (VHINC09IS-ENTRY / CLR-FLDS) shows narrative no 1 and the opening date / time / user group; once listed, the narrative stepped to
    txtUsergrp: { value: listed ? n?.userGroup ?? "" : opt?.userGroup ?? "" }, txtDispdateincd: { value: listed ? n?.date ?? "" : opt?.narrativeDate ?? "" },
    txtDisptimeincd: { value: listed ? n?.time ?? "" : opt?.narrativeTime ?? "" },
    txtNarrno: { value: n ? String(n.number) : listed ? "" : "1" },
    pbtPrev: { enabled: index > 0 }, pbtNext: { enabled: index < narrs.length - 1 },
    pbtNarr: { enabled: listed && (maintain || !!editing?.narratives) },
    ...(maintain
      ? {
        ddlIncdstat: { items: statuses, selected: [at(statuses, f.status)], enabled: listed },
        txtIncdType: { value: f.type },
        txtCumhrs: { value: f.hours, enabled: listed }, Text1: { value: f.minutes, enabled: listed },
        pbtChange: { enabled: listed && !busy },
      }
      : {
        txtIncdstat: { value: d?.status ?? "" },
        txtCumhrs: { value: d ? `${d.cumulativeHours}:${String(d.cumulativeMinutes).padStart(2, "0")}` : "" },
        pbtUpdate: { enabled: details && !busy },
      }),
  };
  const F: Record<string, keyof Form> = { txtSympcd: "symptom", txtLocation: "location", txtSpeed: "speed", ...(maintain ? { txtCumhrs: "hours", Text1: "minutes" } : {}) };
  const lists: Record<string, [keyof Form, string[]]> = { ddlDirection: ["direction", DIRECTIONS], ddlDiscvdur: ["duration", durations],
    ddlDefprty: ["deferredPriority", PRIORITIES], ddlIncdstat: ["status", statuses] };
  return (
    <BoundScreen code={code} widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtIncdno") setNo(String(v)); else if (F[w]) setF(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (lists[w]) setF(x => ({ ...x, [lists[w][0]]: pick(lists[w][1], i) })); }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtUpdate" || w === "pbtChange") return void update();
        if (w === "pbtPrev" && index > 0) return setIndex(index - 1);
        if (w === "pbtNext" && index < narrs.length - 1) return setIndex(index + 1);
        if (w === "pbtNarr" && d) { kept[code].child = true; return openNarrative(app, d.incident, narrs, index, n?.text ?? "", n?.userGroup ?? ""); }
        if (w === "pbtClear") return clear();
        if (w === "pbtReturn") { kept[code] = { ...NONE }; return app.back(); }
      }} />
  );
}

export const VehicleIncidentUpdatePage = () => <ChangePage code="VHINC09I" maintain={false} />;
export const VehicleIncidentMaintenancePage = () => <ChangePage code="VHINC10I" maintain />;
