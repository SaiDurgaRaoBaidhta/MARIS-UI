/* Vehicle desk work sheet (old VHIE03I), an event's detail window (VHIE04I) and the symptom history (VHIE07I, the work
 * sheet's Search), drawn as the old screens (BoundScreen) with their widgets bound by their EGL names, as the old
 * VHIE0xIConnections bound them. The work sheet keeps its list and form while a window it opened is in front. */
import { useEffect, useMemo, useRef, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  addEvent, correctiveAction, deleteEvent, fileIncident, symptomHistory, updateEvent, worksheetConsistCars, worksheetConsistOfCar, worksheetEvents,
  worksheetOptions, type EventInput, type EventLog, type SymptomHistory, type WorksheetEvent, type WorksheetOptions,
} from "./api";
import { iso, mdy, text } from "./IncidentEventsPages";
import { at } from "@/shared/lib/lists";
import { useRun } from "@/shared/hooks/useRun";
import { bindFields } from "@/shared/lib/bind";

const EMPTY: EventInput = { car: "", consist: "", location: "", direction: "", speed: "", time: "", symptom: "", narrative: "", technician: "", trackingCode: "", actionCode: "", incident: "" };
const CAR_FIELDS = ["Text14", "Text15", "Text16", "Text17", "Text18", "Text19", "Text20", "Text21", "Text22", "Text23"];
/** VHIE03I's form: widget -> what it edits (VHIE04A_DATA as VHIE03IConnections binds it) */
const FORM: Record<string, keyof EventInput> = { Text2: "car", Text7: "consist", Text5: "location", Text6: "direction", Text721: "speed", Text4: "time",
  Text9: "symptom", Text8: "narrative", Text13: "technician", Text10: "trackingCode", Text12: "actionCode", Text121: "incident" };
const DELETE_Q = "Are You Absolutely Sure You Want To Delete This Item";
const DELETE_NONE = "There Was A Problem Adding Data From Your Input";   // VHIE03IS-UPDATE's failure text, the old screen's only answer to Delete with nothing picked
const inputOf = (e: WorksheetEvent, narrative = e.narrative): EventInput => ({ car: e.car, consist: e.consist, location: e.location, direction: e.direction, speed: e.speed,
  time: e.time, symptom: e.symptom, narrative, technician: e.technician, trackingCode: e.trackingCode, actionCode: e.actionCode, incident: e.incident });

let optionsOnce: Promise<WorksheetOptions> | null = null;
const options = () => optionsOnce ??= worksheetOptions().catch(e => { optionsOnce = null; throw e; });

type Sheet = { date: string; log: EventLog | null; sel: number; form: EventInput; ca: string; cars: string[]; child: boolean };
const kept: Sheet = { date: "", log: null, sel: 0, form: EMPTY, ca: "", cars: [], child: false };

/** VHIE03I – Revenue Event Log / Vehicle Desk Work Sheet */
export function WorksheetPage() {
  const app = useApp();
  const [o, setO] = useState<WorksheetOptions | null>(null);
  // back from a window it opened: what the sheet showed; otherwise a new sheet
  const [k] = useState<Sheet>(() => kept.child ? { ...kept } : { date: "", log: null, sel: 0, form: EMPTY, ca: "", cars: [], child: false });
  useEffect(() => { kept.child = false; }, []);
  const [date, setDate] = useState(k.date);
  const [log, setLog] = useState<EventLog | null>(k.log);
  const [sel, setSel] = useState(k.sel);
  const [form, setForm] = useState<EventInput>(k.form);
  const [ca, setCa] = useState(k.ca);
  const [cars, setCars] = useState<string[]>(k.cars);
  const [described, setDescribed] = useState("");
  const { busy, run } = useRun();
  useEffect(() => { Object.assign(kept, { date, log, sel, form, ca, cars }); }, [date, log, sel, form, ca, cars]);
  // opening: the revenue date, code lists and create access (VHIE03IS-REVTIME, -INITIAL, VHIE03I-CHK_ACCESS)
  useEffect(() => {
    options().then(x => { setO(x); if (!k.date) setDate(mdy(x.revenueDate)); if (x.message) app.toast(x.message); }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const events = log?.events ?? [];
  const picked = sel ? events[sel - 1] : undefined;
  const pickedNow = useRef(picked); pickedNow.current = picked;
  const asking = useRef(false);
  const list = async (d = date) => { const l = await worksheetEvents(iso(d)); setLog(l); setSel(0); if (l.message) app.toast(l.message); };
  const clear = () => { setSel(0); setForm(EMPTY); setCa(""); setCars([]); setDescribed(""); };
  /** after Add / Update / Delete / CreMaint: the old message, the form cleared and the list read again */
  const save = (f: () => Promise<{ message: string | null }>) => run(async () => {
    const r = await f();
    clear(); await list(log ? mdy(log.date) : date);
    if (r.message) app.toast(r.message, "ok");
  });
  // VHIE03IS-MOVE + -GET-CA + -CON: the event in the form, its corrective action and the cars of its train
  const pick = (i: number) => {
    const e = events[i - 1]; setSel(i);
    if (!e) return clear();
    setForm(inputOf(e)); setCa(""); setCars([]); setDescribed(e.symptom);
    void run(async () => {
      const c = await correctiveAction(log!.date, e.number);
      setCa(c.correctiveAction); if (c.narrative) setForm(f => ({ ...f, narrative: c.narrative }));
      if (e.consist) {
        const k = await worksheetConsistCars(e.consist, log!.date, { binDash: e.binDash, timeInService: e.timeInService, dateInServiceRev: e.dateInServiceRev, dateInService: e.dateInService });
        setCars(k.cars);
      }
    });
  };

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: date },
    VAGen_Container_Details_DATA_ROW: { rows: events.map(e => [e.hasIncident ? "X" : "", e.eventId, e.consist, e.location, e.direction, e.speed, e.time, e.symptom, e.car,
      e.technician, e.narrative, e.trackingCode, e.actionText, e.incident, e.dateInServiceRev, e.dateInService, e.timeInService]), selected: [sel] },
    ...bindFields(FORM, k => ({ value: form[k] })),
    Text11: { value: ca, enabled: false },   // CA-NARR: the old screen opens it on a picked event; the clean update API takes no corrective action (gap)
    ...Object.fromEntries(CAR_FIELDS.map((w, i) => [w, { value: cars[i] ?? "" }])),
    // the old enable rules: Print once listed, Add / Update / time by the selection, CreMaint for an event without incident;
    // Delete (Push_Button61) has no rule in VHIE03IConnections: it is on from the start and stays on
    Push_Button2: { enabled: events.length > 0 },
    pb1Add: { enabled: !picked }, Push_Button7: { enabled: !!picked }, Push_Button61: { enabled: true },
    pbtCreReqMaint: { enabled: !!picked && !picked.hasIncident && !!o?.createAllowed },
    Text4: { enabled: !!picked },
  }), [date, events, sel, form, ca, cars, picked, o]);

  const open = (key: string, label: string, params: Record<string, unknown> = {}) => { kept.child = true; app.open({ kind: "screen", key, label, params }); };
  const d = log ? log.date : iso(date);
  return (
    <BoundScreen code="VHIE03I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setDate(String(v)); else if (FORM[w]) setForm(f => ({ ...f, [FORM[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "VAGen_Container_Details_DATA_ROW") pick(i); }}
      onCommit={w => {
        // VHIE03IS-CAR-NO: the car's train and its cars; VHIE03IS-CON: the train's cars; VHIE03IS-SYMP-DESC: the code's text
        if (w === "Text2" && form.car.trim() && !picked) void run(async () => {
          const r = await worksheetConsistOfCar(form.car.trim());
          if (r.message) return app.toast(r.message);
          setForm(f => ({ ...f, consist: r.consist })); setCars((await worksheetConsistCars(r.consist, d)).cars);
        });
        if (w === "Text7" && form.consist.trim() && !picked) void run(async () => { const r = await worksheetConsistCars(form.consist.trim(), d); setCars(r.cars); if (r.message) app.toast(r.message); });
        if (w === "Text9" && form.symptom.trim() && form.symptom !== described) {
          setDescribed(form.symptom);
          const s = o?.symptoms.find(x => x.code.trim() === form.symptom.trim());
          setForm(f => ({ ...f, narrative: s ? s.description : "Not a Valid Symptom Code" }));
        }
      }}
      onPress={w => {
        if (w === "Push_Button3") return void run(() => list());
        if (w === "pb1Add") return void save(() => addEvent(form));
        if (w === "Push_Button7" && picked) return void save(() => updateEvent(d, picked.number, form));
        // VHIE03I: clicked -> Message_Prompter1 (always asked, "Delete This Item From Event Log") -> VHIE03IS-DELETE + -UPDATE with the event picked.
        // Nothing picked: the old screen asks too and its update has nothing to delete (its failure text is the one below).
        if (w === "Push_Button61") {
          if (asking.current) return;   // a second click while the question is open
          asking.current = true;
          return void app.confirm(DELETE_Q).then(ok => {
            asking.current = false;
            if (!ok) return;
            const now = pickedNow.current;
            if (!picked) return app.toast(DELETE_NONE, "err");
            if (!now || now.number !== picked.number) return;   // the list changed under the question
            void save(() => deleteEvent(d, picked.number, form));
          });
        }
        if (w === "pbtCreReqMaint" && picked) return void save(() => fileIncident(d, picked.number, form));
        if (w === "Push_Button5") return clear();
        if (w === "Push_Button6") return open("egl:VHIE01I", "Revenue Incident Log", { from: d, to: d, list: true });
        if (w === "Push_Button2") return open("egl:VHIE02I", "Reports Criteria Selection", { from: d, to: d, report: "VHIE03I", event: picked?.eventId ?? "" });
        if (w === "Push_Button4") return open("egl:VHST05I", "Consist Tracking", { car: form.car, consist: form.consist, symptom: form.symptom });
        if (w === "Push_Button9") return form.symptom.trim() ? open("egl:VHIE07I", "Search Event and Incident Data", { symptom: form.symptom.trim() })
          : app.toast("YOU HAVE NOT ENTERED A SYMPTOM CODE TO SEARCH ON");
        if (w === "Push_Button8") return open("egl:VHIE06I", "Train or Car Look Up");
        if (w === "Push_Button1") return app.back();
      }} />
  );
}

const codes = (l: { code: string }[] = []) => l.map(c => c.code);

/** VHIE04I – Event Log Detail: one logged event (params: the event and its revenue date); Update, Delete, CreReqMaint */
export function EventDetailPage() {
  const app = useApp();
  const { event, date = "" } = usePageParams<{ event: WorksheetEvent; date: string }>();
  const [o, setO] = useState<WorksheetOptions | null>(null);
  const [form, setForm] = useState<EventInput>(event ? inputOf(event) : EMPTY);
  const [ca, setCa] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    options().then(setO).catch(e => app.toast(text(e), "err"));
    if (event && date) correctiveAction(date, event.number).then(c => { setCa(c.correctiveAction); if (c.narrative) setForm(f => ({ ...f, narrative: c.narrative })); }).catch(() => undefined);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const syms = codes(o?.symptoms), techs = codes(o?.technicians), acts = codes(o?.actions), trks = codes(o?.trackingCodes);
  const desc = (l: { code: string; description: string }[] = [], v: string) => l.find(c => c.code.trim() === v.trim())?.description ?? "";
  const F: Record<string, keyof EventInput> = { Text2: "car", Text7: "consist", Text4: "time", Text5: "location", Text6: "direction", Text8: "narrative", Text721: "speed", Text121: "incident" };
  const L: Record<string, [keyof EventInput, string[]]> = { "Drop-down_List3": ["symptom", syms], Combo_Box111: ["technician", techs], "Drop-down_List2": ["actionCode", acts],
    "Drop-down_List1": ["trackingCode", trks] };
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: event?.eventId ?? "" }, Text11: { value: ca },
    ...bindFields(F, k => ({ value: form[k] })),
    ...Object.fromEntries(Object.entries(L).map(([w, [k, items]]) => [w, { items, selected: [at(items, form[k])] }])),
    Text41: { value: desc(o?.actions, form.actionCode) }, Text81: { value: desc(o?.trackingCodes, form.trackingCode) },
    Push_Button3: { enabled: !!event }, Push_Button6: { enabled: !!event },
    Push_Button4: { enabled: !!event && !event.hasIncident && !!o?.createAllowed },
  };
  const save = async (f: () => Promise<{ message: string | null }>) => {
    setBusy(true);
    try { const r = await f(); if (r.message) app.toast(r.message, "ok"); app.back(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHIE04I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setForm(f => ({ ...f, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { const l = L[w]; if (l) setForm(f => ({ ...f, [l[0]]: i > 0 ? (l[1][i - 1] ?? "").trim() : "" })); }}
      onPress={w => {
        if (w === "Push_Button3" && event) return void save(() => updateEvent(date, event.number, form));
        if (w === "Push_Button6" && event) return void app.confirm(DELETE_Q).then(ok => { if (ok) void save(() => deleteEvent(date, event.number, form)); });
        if (w === "Push_Button4" && event) return void save(() => fileIncident(date, event.number, form));
        if (w === "Push_Button2") return app.open({ kind: "screen", key: "egl:VHIE02I", label: "Reports Criteria Selection", params: { from: date, to: date, report: "VHIE04I" } });
        if (w === "Push_Button1") return app.back();
      }} />
  );
}

/** VHIE07I – Search Event and Incident Data: the events and incidents of the work sheet's symptom code over N days */
export function SymptomHistoryPage() {
  const app = useApp();
  const { symptom = "" } = usePageParams<{ symptom: string }>();
  const [days, setDays] = useState("90");
  const [h, setH] = useState<SymptomHistory | null>(null);
  const [busy, setBusy] = useState(false);
  // the old message line (Text1) is a pop-up message in the new UI, not a box
  const list = async () => {
    if (!symptom) return app.toast("YOU HAVE NOT ENTERED A SYMPTOM CODE TO SEARCH ON", "err");
    setBusy(true);
    try { const r = await symptomHistory(symptom, days.trim() || undefined); setH(r); if (r.message) app.toast(r.message, r.rows.length ? "info" : "err"); }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    Text2: { value: days },
    VAGen_Container_Details_DATA_ROW: { rows: (h?.rows ?? []).map(r => [r.type, r.car, r.symptom, r.dateInService, r.timeInService, r.consist, r.incident,
      ...Array.from({ length: 10 }, (_, i) => r.cars[i] ?? ""), r.narrative]), selected: [0] },
  };
  return (
    <BoundScreen code="VHIE07I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text2") setDays(String(v)); }}
      onPress={w => {
        if (w === "Push_Button2") return void list();
        if (w === "Push_Button1") return app.back();
      }} />
  );
}
