/* Incident entry on the clean API (/api/v1/incidents), drawn as the old screens: VHINC01I (train incident: Add, or Update
 * with List / Prv / Nxt / Narr Maint / Update), VHINC06I (revenue incident of a car) and VHINC03I (event / shop /
 * miscellaneous incident of a car; the menu passes the type, typeInd). Each page is the old screen's layout (BoundScreen)
 * with its widgets bound by their EGL names, as the old VHINCxxIConnections bound them (tools/egl-connections.mjs VHINC01I …).
 * Every check and message of the old CHK-DATA groups comes from the middleware; a stored incident's message is the old
 * "Information Message" prompt, after which the screen starts again (msgSuccessstore okYesRetry -> ENTRY / CLEAR). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { errText as text } from "@/shared/lib/errors";
import { pad2 as p2 } from "@/shared/lib/dates";
import {
  carOptions, changeTrain, menuIncidentType, createCar, createRevenue, createTrain, revenueDefaults, symptomNarrative, trainDefaults, trainIncident,
  type CarOptions, type TrainIncident,
} from "./api";

/** what the narrative box shows for a new narrative: number 1, today, now (the old ADD / CLEAR) */
const today = () => { const d = new Date(); return { date: `${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${d.getFullYear()}`, time: `${p2(d.getHours())}:${p2(d.getMinutes())}` }; };

type Values = Record<string, string>;
/** text widget -> form value, the same on the three screens */
const F: Record<string, string> = { txtConsistno: "consistNo", txtCarno: "carNo", txtSympcd: "symptom", txtDateincd: "date", txtTimeincd: "time",
  txtSpeed: "speed", txtDirection: "direction", txtLocation: "location", mleNarrative: "narrative", txtIncdno: "incidentNo", txtDiscvdur: "discovery" };

/* VHINC01I: what it shows, kept while the narrative window (VHNAR01I) is open over it */
type TrainKept = { mode: number; v: Values; incident: TrainIncident | null; ni: number; narr: boolean };
const trainKept: { k: TrainKept | null } = { k: null };

/** VHINC01I – Vehicle Tracking (Incident Train) */
export function TrainIncidentPage() {
  const app = useApp();
  const user = app.session?.user || "";
  const k0 = trainKept.k;
  const [mode, setMode] = useState(k0?.mode ?? 1);                       // rbtEntrymode: 1 Add, 2 Update
  const [v, setV] = useState<Values>(k0?.v ?? {});
  const [incident, setIncident] = useState<TrainIncident | null>(k0?.incident ?? null);
  const [ni, setNi] = useState(k0?.ni ?? 0);                              // NARR-INDEX (0-based)
  const [busy, setBusy] = useState(false);
  useEffect(() => { trainKept.k = { mode, v, incident, ni, narr: false }; }, [mode, v, incident, ni]);

  /** VHINC01IS-ADD / -UPD / -CLEAR: the revenue date and time now (VHINCD, VHCI02G), fields cleared */
  const entry = () => {
    setIncident(null); setNi(0); setV({});
    trainDefaults().then(d => setV({ date: d.date, time: d.time })).catch(e => app.toast(text(e), "err"));
  };
  /** VHINC01IS-RET-INCD (VHINC1D BOTH) / -AFT-NAR: the incident and its narratives */
  const list = async (no = v.incidentNo ?? "", at = 0) => {
    setBusy(true);
    try {
      const i = await trainIncident(no);
      const n = Math.min(at, Math.max(0, i.narratives.length - 1));
      setIncident(i); setNi(n);
      setV(o => ({ ...o, incidentNo: i.incidentNo, consistNo: `${i.consistNo}-${i.dashNo}`, symptom: i.symptom, date: i.date, time: i.time, speed: i.speed,
        direction: i.direction, location: i.location, narrative: i.narratives[n]?.narr ?? "" }));
    } catch (e) { app.toast(text(e), "err"); setIncident(null); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!k0) return entry();
    if (k0.narr && k0.incident) void list(k0.incident.incidentNo, k0.ni);   // back from VHNAR01I: VHINC01IS-AFT-NAR
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const add = mode === 1, listed = mode === 2 && !!incident;
  const shown = incident?.narratives[ni];
  const now = today();
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    rbtEntrymode: { selected: [mode] },
    txtIncdno: { value: v.incidentNo ?? "", enabled: mode === 2 },                     // gpbIncdNo
    pbtList: { enabled: mode === 2 },
    txtConsistno: { value: v.consistNo ?? "", enabled: add },                          // ENABLE-/DISABLE-FIELDS
    txtTimeincd: { value: v.time ?? "", enabled: add },
    txtDateincd: { value: v.date ?? "" },
    txtDiscvdur: { value: incident?.discovery || "1" },
    txtSympcd: { value: v.symptom ?? "", enabled: add || listed },
    txtSpeed: { value: v.speed ?? "", enabled: add || listed },
    txtDirection: { value: v.direction ?? "", enabled: add || listed },
    txtLocation: { value: v.location ?? "", enabled: add || listed },
    mleNarrative: { value: v.narrative ?? "", enabled: add },
    txtNarrno: { value: shown ? String(shown.narrNo) : "1" },
    txtUsergrp: { value: shown ? shown.userGrp : user },
    txtDispdateincd: { value: shown ? shown.dateNarr : now.date },
    txtDisptimeincd: { value: shown ? shown.timeNarr : now.time },
    pbtPrev: { enabled: listed && ni > 0 },
    pbtNext: { enabled: listed && ni < (incident?.narratives.length ?? 0) - 1 },
    pbtNarr: { enabled: listed },
    pbtCreate: { enabled: add },
    pbtUpdate: { enabled: listed },
  }), [mode, v, incident, ni, shown, user, add, listed, now.date, now.time]);

  const stored = async (message: string) => { await app.info(message, "Information Message"); entry(); };
  const create = async () => {
    setBusy(true);
    try {
      const r = await createTrain({ consistNo: v.consistNo ?? "", symptom: v.symptom ?? "", date: v.date ?? "", time: v.time ?? "", speed: v.speed ?? "",
        direction: v.direction ?? "", location: v.location ?? "", narrative: v.narrative ?? "" });
      setBusy(false); await stored(r.message);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const update = async () => {
    if (!incident) return;
    setBusy(true);
    try {
      const r = await changeTrain(incident.incidentNo, { symptom: v.symptom ?? "", speed: v.speed ?? "", direction: v.direction ?? "", location: v.location ?? "",
        narrativeIndex: ni + 1 });
      setBusy(false); await stored(r.message);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const step = (d: number) => {
    if (!incident) return;
    const n = Math.max(0, Math.min(incident.narratives.length - 1, ni + d));
    setNi(n); setV(o => ({ ...o, narrative: incident.narratives[n]?.narr ?? "" }));
  };
  /** Narr Maint: the narrative window on the narrative shown (VHNARIW-PASSVALUE) */
  const narrative = () => {
    if (!incident) return;
    const q = { incdNo: incident.incidentNo, narrNo: String(shown?.narrNo ?? 1), currentRow: String(ni + 1), maxRows: String(incident.narratives.length),
      narr: shown?.narr ?? "", dateNarr: shown?.dateNarr ?? "", timeNarr: shown?.timeNarr ?? "", userGrp: shown?.userGrp ?? user, storeUserGrp: user };
    trainKept.k = { mode, v, incident, ni, narr: true };
    app.open({ kind: "screen", key: `egl:VHNAR01I?${new URLSearchParams(q)}`, label: "Narrative", params: q });
  };
  return (
    <BoundScreen code="VHINC01I" widgets={widgets} busy={busy}
      onChange={(w, x) => { if (F[w]) setV(o => ({ ...o, [F[w]]: String(x) })); }}
      onSelect={(w, i) => { if (w === "rbtEntrymode" && i !== mode) { setMode(i); entry(); } }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtCreate") return void create();
        if (w === "pbtUpdate") return void update();
        if (w === "pbtPrev") return step(-1);
        if (w === "pbtNext") return step(1);
        if (w === "pbtNarr") return narrative();
        if (w === "pbtClear") return entry();
        if (w === "pbtReturn") { trainKept.k = null; return app.back(); }
      }} />
  );
}

/** VHINC06I – Vehicle Tracking (Incident Veh - Revenue) */
export function RevenueIncidentPage() {
  const app = useApp();
  const user = app.session?.user || "";
  const [v, setV] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  /** VHINC06IS-CLEAR (the window's opening clicks Clear): the revenue date and time now (VHINCD, VHCI02G) */
  const clear = () => { setV({}); revenueDefaults().then(d => setV({ date: d.date, time: d.time })).catch(e => app.toast(text(e), "err")); };
  useEffect(clear, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const now = today();
  const widgets: Record<string, BoundWidget> = {
    ...Object.fromEntries(["txtCarno", "txtSympcd", "txtDateincd", "txtTimeincd", "txtSpeed", "txtDirection", "txtLocation", "mleNarrative"].map(w => [w, { value: v[F[w]] ?? "" }])),
    txtDiscvdur: { value: "1" }, txtNarrno: { value: "1" }, txtUsergrp: { value: user }, txtDispdateincd: { value: now.date }, txtDisptimeincd: { value: now.time },
  };
  const create = async () => {
    setBusy(true);
    try {
      const r = await createRevenue({ carNo: v.carNo ?? "", symptom: v.symptom ?? "", date: v.date ?? "", time: v.time ?? "", speed: v.speed ?? "",
        direction: v.direction ?? "", location: v.location ?? "", narrative: v.narrative ?? "" });
      setBusy(false); await app.info(r.message, "Information Message"); clear();
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHINC06I" widgets={widgets} busy={busy}
      onChange={(w, x) => { if (F[w]) setV(o => ({ ...o, [F[w]]: String(x) })); }}
      onPress={w => {
        if (w === "pbtCreate") return void create();
        if (w === "pbtClear") return clear();
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** the type the menu passes (typeInd): page params or the screen key's query ("egl:VHINC03I?typeInd=SHN") */
function useType(): string {
  const app = useApp();
  const params = usePageParams<{ typeInd: string }>();
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  const q = new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : "");
  return (params.typeInd || q.get("typeInd") || menuIncidentType(key, top && top.kind === "screen" ? top.label : "", ["EVT", "MSC", "SHN"]) || "EVT").toUpperCase();
}

/** VHINC03I – Vehicle Tracking (Incident Veh - Event / Shop / Miscellaneous) */
export function CarIncidentPage() {
  const app = useApp();
  const user = app.session?.user || "";
  const type = useType();
  const [o, setO] = useState<CarOptions | null>(null);
  const [v, setV] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  /** VHINC03IS-ENTRY / -CLEAR: the title, the date (VHCI02G), the discovery (VHINCXA), fields cleared, time blank */
  const entry = () => { setV({}); carOptions(type).then(x => { setO(x); setV({ date: x.date, discovery: x.fixedDiscovery }); }).catch(e => app.toast(text(e), "err")); };
  useEffect(entry, [type]);   // eslint-disable-line react-hooks/exhaustive-deps
  const now = today();
  const widgets: Record<string, BoundWidget> = {
    ...Object.fromEntries(["txtCarno", "txtSympcd", "txtDateincd", "txtTimeincd", "txtLocation", "mleNarrative"].map(w => [w, { value: v[F[w]] ?? "" }])),
    txtDiscvdur: { value: v.discovery ?? "", enabled: !o?.fixedDiscovery },                 // ENABLE-/DISABLE-DISCVDUR
    txtNarrno: { value: "1" }, txtUsergrp: { value: user }, txtDispdateincd: { value: now.date }, txtDisptimeincd: { value: now.time },
  };
  /** txtSympcd losingFocus -> VHINC03IS-SYMP-CD (VHINC3B): the symptom's standard narrative */
  const symptom = () => { if ((v.symptom ?? "").trim()) symptomNarrative(v.symptom!).then(n => setV(x => ({ ...x, narrative: n.narrative || "" }))).catch(() => undefined); };
  const create = async () => {
    setBusy(true);
    try {
      const r = await createCar({ type, carNo: v.carNo ?? "", symptom: v.symptom ?? "", discovery: v.discovery ?? "", date: v.date ?? "", time: v.time ?? "",
        location: v.location ?? "", narrative: v.narrative ?? "" });
      setBusy(false); await app.info(r.message, "Information Message"); entry();
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const title = o?.title?.replace(/^VHINC03I\s*-\s*/, "");
  return (
    <BoundScreen code="VHINC03I" widgets={widgets} busy={busy} title={title || undefined}
      onChange={(w, x) => { if (F[w]) setV(s => ({ ...s, [F[w]]: String(x) })); }}
      onCommit={w => { if (w === "txtSympcd") symptom(); }}
      onPress={w => {
        if (w === "pbtCreate") return void create();
        if (w === "pbtClear") return entry();
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
