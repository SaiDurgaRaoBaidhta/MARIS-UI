/* Vehicle parts status / mod tracking (old VHVM11I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL names
 * (tools/egl-connections.mjs VHVM11I). Opening: VHVM11I-BEGIN (VHVMDTA, VHVM11E, VHVM11F, VHVM11G) -> trackingOptions; opened from
 * VHCI02I / VHCI03I with VHVM11IW-PASS-DATA it lists the car's events and fills the form (VHVM11IW-FROM-CI03 / -CI05 -> linkedEvents).
 * List (VHVM11A), selecting a row (VHVM11H), Add (VHVM11B), Update (VHVM11C / VHVM11J), Delete (VHVM11C after its question),
 * Work Assign (VHVM11K, VHVM11C) and Print (opens VHVM12I with the criteria). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { errText as text } from "@/shared/lib/errors";
import { at } from "@/shared/lib/lists";
import { pick } from "@/shared/lib/lists";
import {
  addEvent, checkCar, linkedEvents, removeEvent, searchEvents, selectEvent, trackingOptions, updateEvent, workAssign,
  type Change, type Criteria, type Result, type TrackingEvent, type TrackingOptions,
} from "./trackingApi";


/** the parent's params: page params, else the screen key's query ("egl:VHVM11I?carNo=...") or the address bar */
function useParams(): Record<string, string> {
  const app = useApp();
  const pp = usePageParams<Record<string, string>>();
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  const q = new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : window.location.search.replace(/^\?/, ""));
  return { ...Object.fromEntries(q.entries()), ...Object.fromEntries(Object.entries(pp).map(([k, v]) => [k, String(v ?? "")])) };
}

type Form = { car: string; entry: number; status: string; dateInitialized: string; trackingRefNo: string; dateClosed: string; incident: string; comment: string; location: string; vehicleStatus: string };
const EMPTY: Form = { car: "", entry: 0, status: "", dateInitialized: "", trackingRefNo: "", dateClosed: "", incident: "", comment: "", location: "", vehicleStatus: "" };
const EVENT0: TrackingEvent = { car: "", eventType: "", eventSubType: "", status: "", dateInitialized: "", timeInitialized: "", trackingRefNo: "", dateClosed: "",
  timeClosed: "", vehicleStatus: "", dateLastUpdated: "", homeYard: "", incident: "", comment: "", location: "", locationCompleted: "", active: "" };
const NO_CRITERIA: Criteria = { dateFrom: "", dateTo: "", car: "", carType: "ALL", homeYard: "ALL", eventType: "", eventSubType: "", status: "", location: "", trackingRefNo: "", sortOrder: "1" };

/** VHVM11I – Vehicle Parts Status / Mod Tracking */
export function TrackingPage() {
  const app = useApp();
  const params = useParams();
  const from = params.passFromGui ?? "";
  const [o, setO] = useState<TrackingOptions | null>(null);
  const [c, setC] = useState<Criteria>(NO_CRITERIA);
  const [search, setSearch] = useState(1);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [sel, setSel] = useState(0);
  const [linked, setLinked] = useState<TrackingEvent | null>(null);
  const [canAssign, setCanAssign] = useState(false);
  const [battery, setBattery] = useState(false);
  const [f, setF] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  /** the event the form is on: the row picked, else the one the opening screen passed (editing) */
  const chosen = sel ? events[sel - 1] : linked ?? undefined;
  const runDate = o?.runDate ?? "";

  useEffect(() => {
    trackingOptions(from || undefined).then(x => {
      setO(x);
      setC(v => ({ ...v, dateFrom: x.dateFrom, dateTo: x.dateTo, sortOrder: x.defaultSortOrder || "1", status: x.statuses[0] ?? "", location: x.locations[0] ?? "ALL",
        eventType: x.searchEvents[0]?.type ?? "", eventSubType: x.searchEvents[0]?.subType ?? "" }));
      setSearch(1);
      setF(v => ({ ...v, dateInitialized: x.runDate, status: x.entryStatuses[0] ?? "" }));
      if (!from) return;
      linkedEvents({ from, car: params.carNo ?? "", incident: params.incdNo ?? "", status: params.eventStat ?? "", eventType: params.eventType ?? "",
        dateInitialized: params.dateInitialized ?? "" }).then(l => {
        setEvents(l.events);
        if (l.message) app.toast(l.message, "info");   // the old message line, now a pop-up (nothing found / too many rows)
        if (l.form) {
          if (l.editing) setLinked({ ...EVENT0, ...l.form } as TrackingEvent);
          const e = l.form;
          setF(v => ({ ...v, car: e.car, status: e.status, dateInitialized: e.dateInitialized, incident: e.incident, trackingRefNo: e.trackingRefNo, comment: e.comment,
            location: e.location ?? "", entry: Math.max(0, x.entryEvents.findIndex(z => z.type === e.eventType && (!e.eventSubType || z.subType === e.eventSubType)) + 1) }));
        }
      }).catch(e => app.toast(text(e), "err"));
    }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const searchLabels = (o?.searchEvents ?? []).map(e => e.label);
  const entryLabels = (o?.entryEvents ?? []).map(e => e.label);
  const statuses = o?.statuses ?? [], entryStatuses = o?.entryStatuses ?? [], locations = o?.locations ?? [], batteryLocs = o?.batteryLocations ?? [];
  const carTypes = o?.carTypes ?? [], homeYards = o?.homeYards ?? [];
  const write = !!o && !o.queryOnly;
  const picked = !!chosen;

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items: searchLabels, selected: [search] },
    "Drop-down_List2": { items: statuses, selected: [at(statuses, c.status)] },
    Text6: { value: c.trackingRefNo }, Text7: { value: c.car },
    // Car Type / Home Yard come from the backend's options (VHVM11I-BEGIN); until they arrive the captured entries stay
    "Drop-down_List3": carTypes.length ? { items: carTypes, selected: [at(carTypes, c.carType)] } : { value: c.carType },
    "Drop-down_List4": homeYards.length ? { items: homeYards, selected: [at(homeYards, c.homeYard)] } : { value: c.homeYard },
    "Drop-down_List5": { items: locations, selected: [at(locations, c.location)] },
    Text12: { value: c.dateFrom }, txtvalidtime: { value: c.dateTo },
    Radio_Button_Set1: { selected: [Number(c.sortOrder) || 1] },
    hptdata: { rows: events.map(e => [e.eventType, e.eventSubType, e.status, e.dateInitialized, e.trackingRefNo, e.dateClosed, e.car, e.location, e.vehicleStatus,
      e.homeYard, e.incident, e.dateLastUpdated, e.comment]), selected: [sel] },
    ddlnewloc: { items: entryLabels, selected: [f.entry] },
    ddldd: { items: entryStatuses, selected: [at(entryStatuses, f.status)] },
    Text1: { value: f.dateInitialized }, Text2: { value: f.trackingRefNo }, Text3: { value: f.dateClosed }, Text5: { value: f.car },
    Text8: { value: f.vehicleStatus }, Text9: { value: f.incident }, Text10: { value: f.comment },
    // a battery event chooses its location (SHOW-LOC-DROPDOWN), any other shows it (SHOW-LOC-TEXT)
    Text11: battery ? { visible: false } : { value: f.location },
    "Drop-down_List6": battery ? { items: batteryLocs, selected: [at(batteryLocs, f.location)] } : { visible: false },
    // QUERY-ONLY hides Add / Update / Delete; ENABLE-UPDATE (a row picked) turns Add off and Update / Delete on
    pbtAdd: write ? { enabled: !picked } : { visible: false },
    pbtUpdate: write ? { enabled: picked } : { visible: false },
    pbtDelete: write ? { enabled: !!chosen } : { visible: false },
    Push_Button3: { enabled: !!chosen && canAssign },
  }), [searchLabels, search, statuses, carTypes, homeYards, c, locations, events, sel, entryLabels, f, entryStatuses, battery, batteryLocs, write, picked, chosen, canAssign]);

  const run = async (step: () => Promise<void>) => { setBusy(true); try { await step(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const list = (crit = c) => run(async () => { const l = await searchEvents(crit); setEvents(l.events); if (l.message) app.toast(l.message, "info"); setSel(0); setLinked(null); });
  const choose = (i: number) => run(async () => {
    const e = events[i - 1];
    setSel(e ? i : 0);
    if (!e) return;
    const s = await selectEvent(e);
    setCanAssign(s.canWorkAssign);
    setBattery(s.battery);
    setF({ car: e.car, entry: Math.max(0, (o?.entryEvents ?? []).findIndex(x => x.type === s.entryEventType && x.subType === s.entryEventSubType) + 1),
      status: s.status, dateInitialized: e.dateInitialized, trackingRefNo: e.trackingRefNo, dateClosed: e.dateClosed, incident: e.incident, comment: e.comment,
      location: s.location, vehicleStatus: e.vehicleStatus });
  });
  const change = (answer?: boolean): Change => {
    const entry = o?.entryEvents[f.entry - 1];
    return { event: chosen!, status: f.status, dateInitialized: f.dateInitialized, trackingRefNo: f.trackingRefNo, dateClosed: f.dateClosed, car: f.car,
      incident: f.incident, comment: f.comment, location: f.location, entryEventType: entry?.type, entryEventSubType: entry?.subType, answer };
  };
  /** sends; when the backend asks a question (battery, close), asks the user and sends again with the answer; then lists again (REFRESH-LIST) */
  const ask = (send: (x: Change) => Promise<Result>) => run(async () => {
    let r = await send(change());
    if (r.question) { if (r.message) app.toast(r.message, "ok"); r = await send(change(await app.confirm(r.question))); }   // a message that comes with the question is shown first
    if (r.message !== null) {
      if (r.message) app.toast(r.message, "ok");
      const l = await searchEvents(c); setEvents(l.events); setSel(0); setLinked(null); setF({ ...EMPTY, dateInitialized: runDate, status: entryStatuses[0] ?? "" });
    }
  });
  const add = () => run(async () => {
    const entry = o?.entryEvents[f.entry - 1];
    const r = await addEvent({ car: f.car, status: f.status, eventType: entry?.type ?? "", eventSubType: entry?.subType ?? "", trackingRefNo: f.trackingRefNo,
      dateInitialized: f.dateInitialized, dateClosed: f.dateClosed, incident: f.incident, comment: f.comment });
    if (r.message) app.toast(r.message, "ok");
    const l = await searchEvents(c); setEvents(l.events); setSel(0);
  });
  const remove = () => {
    if (!o || !chosen) return;
    void app.confirm(o.questions.remove).then(ok => { if (ok) void run(async () => {
      const r = await removeEvent(change(true));
      if (r.message) app.toast(r.message, "ok");
      const l = await searchEvents(c); setEvents(l.events); setSel(0);
    }); });
  };
  const clear = () => {
    setF({ ...EMPTY, dateInitialized: runDate, status: entryStatuses[0] ?? "" }); setSel(0); setLinked(null); setBattery(false); setCanAssign(false);
    setC(v => ({ ...v, sortOrder: "1" }));
  };
  const print = () => app.open({ kind: "screen", key: "egl:VHVM12I", label: "Vehicle Event Report",
    params: { print: { dateFrom: c.dateFrom, dateTo: c.dateTo, car: c.car, carType: c.carType, homeYard: c.homeYard, eventType: c.eventType, eventSubType: c.eventSubType,
      eventStatus: c.status, location: c.location, trackingRefNo: c.trackingRefNo, sortOrder: c.sortOrder } } });

  const crit: Record<string, keyof Criteria> = { Text6: "trackingRefNo", Text7: "car", "Drop-down_List3": "carType", "Drop-down_List4": "homeYard", Text12: "dateFrom", txtvalidtime: "dateTo" };
  const form: Record<string, keyof Form> = { Text1: "dateInitialized", Text2: "trackingRefNo", Text3: "dateClosed", Text5: "car", Text9: "incident", Text10: "comment" };
  return (
    <BoundScreen code="VHVM11I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (crit[w]) return setC(x => ({ ...x, [crit[w]]: String(v) }));
        if (form[w]) return setF(x => ({ ...x, [form[w]]: String(v) }));
      }}
      // leaving the car number: VHVM11I-VALID-CAR (VHVM1A5)
      onCommit={w => { if (w === "Text5" && f.car.trim() && !chosen) checkCar(f.car.trim()).catch(e => app.toast(text(e), "err")); }}
      onSelect={(w, i) => {
        if (w === "hptdata") return void choose(i);
        if (w === "Drop-down_List1") { const e = o?.searchEvents[i - 1]; setSearch(i); setC(x => ({ ...x, eventType: e?.type ?? "", eventSubType: e?.subType ?? "" })); return; }
        if (w === "Drop-down_List2") return setC(x => ({ ...x, status: pick(statuses, i) }));
        if (w === "Drop-down_List3" && carTypes.length) return setC(x => ({ ...x, carType: pick(carTypes, i) }));
        if (w === "Drop-down_List4" && homeYards.length) return setC(x => ({ ...x, homeYard: pick(homeYards, i) }));
        if (w === "Drop-down_List5") return setC(x => ({ ...x, location: pick(locations, i) }));
        if (w === "Radio_Button_Set1") return setC(x => ({ ...x, sortOrder: String(i) }));
        if (w === "ddlnewloc") return setF(x => ({ ...x, entry: i }));
        if (w === "ddldd") return setF(x => ({ ...x, status: pick(entryStatuses, i) }));
        if (w === "Drop-down_List6") return setF(x => ({ ...x, location: pick(batteryLocs, i) }));
      }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtAdd") return void add();
        if (w === "pbtUpdate" && chosen) return void ask(updateEvent);
        if (w === "pbtDelete") return remove();
        if (w === "Push_Button3" && chosen) return void ask(workAssign);
        if (w === "pbtClear") return clear();
        if (w === "Push_Button2") return print();
        if (w === "pbtExit") return app.back();
      }} />
  );
}
