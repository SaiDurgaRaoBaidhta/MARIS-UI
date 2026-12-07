/* The vehicle table and an incident's status history, drawn as the old screens: VHVM02I (add a car: VHVM1A6, VHVM1A7 on opening,
 * VHVM1AA + VHVM1A3 on Add), VHVM03I (change a car: VHVM1A5 on Find Car, VHVM1A4 on Update) and VHVM06I (status history: VHVM6A1 on
 * leaving the incident number, VHVM6A2 / VHVM6A3 / VHVM6A4 on Add / Update / Delete). Each page is the old screen's layout
 * (BoundScreen) with its widgets bound by their EGL names, as the old VHVMxxIConnections bound them (tools/egl-connections.mjs). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  addCar, addEntry, carOptions, changeCar, changeEntry, deleteEntry, entries, findCar, historyOptions, subLocations,
  type Car, type CarFields, type CarOptions, type Entry, type EntryChange, type HistoryOptions,
} from "./carApi";
import { toIso, toMdy } from "./dates";
import { errText as text } from "@/shared/lib/errors";
import { at } from "@/shared/lib/lists";
import { pick } from "@/shared/lib/lists";
import { bindFields } from "@/shared/lib/bind";

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
/** a drop-down's entry (1-based) for a value; 0 = none */
const param = (name: string) => new URLSearchParams(window.location.search).get(name) ?? "";
const cameraItems = (o: CarOptions | null) => (o?.cameras ?? []).map(c => `${c.code} ${c.description}`.trim());

let optionsOnce: Promise<CarOptions> | null = null;
const options = () => optionsOnce ??= carOptions().catch(e => { optionsOnce = null; throw e; });

/* ---------------------------------------------------------------- VHVM02I – add a car */

/** VHVM02I's text fields bound to VHVM1A3_DATA: widget -> record attribute */
const ADD_TEXT: Record<string, string> = {
  Text1: "carNo", Text2: "carType", Text3: "vehStat", Text4: "vehStatPrev", Text5: "homeYrd", Text6: "warInd", Text7: "atoPresentInd", Text8: "batteryReplInd",
  Text9: "currSchdPmNo", Text10: "nextSchdPmNo", Text11: "hrsToNextPm", Text19: "whereIsCar", Text20: "currLoc", Text37: "trainIncdInd", Text23: "dateBatteryRepl",
};
/** the fields Add sends: the text fields, the orientation, the battery location and the camera (the fields VHVM1A3_DATA is bound to) */
const ADD_FIELDS = [...Object.values(ADD_TEXT), "vagenOrientation", "batteryReplLoc", "cameraCd"];
/** fields the old screen shows but does not bind (they keep the record's initial zeros) */
const ADD_ZEROS = ["Text13", "Text14", "Text15", "Text17", "Text18", "Text26", "Text28", "Text31", "Text33", "Text34", "Text35", "Text36"];

/** the add form as Clear (VHVM02IS-CLEAR) leaves it: the old defaults, the battery location's third entry, the first camera, the first orientation */
function cleared(o: CarOptions): CarFields {
  const out: CarFields = {};
  for (const f of ADD_FIELDS) if (o.addDefaults[f] !== undefined) out[f] = str(o.addDefaults[f]);
  if (out.dateBatteryRepl) out.dateBatteryRepl = toMdy(str(out.dateBatteryRepl));   // the old screen shows MM-DD-YYYY
  out.batteryReplLoc = o.batteryLocations[2] ?? o.batteryLocations[0] ?? "";
  out.cameraCd = o.cameras[0]?.code ?? "";
  out.vagenOrientation = o.orientations[str(out.carType)]?.[0] ?? "";
  return out;
}

/** VHVM02I – Vehicle Maintenance - Add */
export function AddCarPage() {
  const app = useApp();
  const [o, setO] = useState<CarOptions | null>(null);
  const [car, setCar] = useState<CarFields>({});
  const [busy, setBusy] = useState(false);
  // opening: the cameras (VHVM1A6), the orientations (VHVM1A7) and the defaults
  useEffect(() => { options().then(x => { setO(x); setCar(cleared(x)); }).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const type = str(car.carType);
  const orients = o?.orientations[type] ?? [];
  const cams = cameraItems(o);
  const locs = o?.batteryLocations ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    ...bindFields(ADD_TEXT, k => ({ value: str(car[k]) })),
    ...Object.fromEntries(ADD_ZEROS.map(w => [w, { value: "0" }])),
    "Drop-down_List1": { items: orients, selected: [at(orients, str(car.vagenOrientation))] },
    "Drop-down_List2": { items: cams, selected: [o ? at(o.cameras.map(c => c.code), str(car.cameraCd)) : 0] },
    "Drop-down_List16": { items: locs, selected: [at(locs, str(car.batteryReplLoc))] },
  }), [car, orients, cams, locs, o]);

  const add = async () => {
    const body: CarFields = {};
    for (const f of ADD_FIELDS) if (str(car[f]) !== "") body[f] = str(car[f]);
    if (body.dateBatteryRepl) body.dateBatteryRepl = toIso(str(body.dateBatteryRepl));   // the API takes yyyy-MM-dd
    setBusy(true);
    try { app.toast((await addCar(body)).message, "ok"); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHVM02I" widgets={widgets} busy={busy}
      onChange={(w, v) => { const k = ADD_TEXT[w]; if (k) setCar(c => ({ ...c, [k]: String(v) })); }}
      // leaving the car type: its orientations (VHVM02IS-ORIENT), the first one chosen
      onCommit={w => { if (w === "Text2" && o) setCar(c => ({ ...c, carType: str(c.carType).toUpperCase(), vagenOrientation: o.orientations[str(c.carType).toUpperCase()]?.[0] ?? "" })); }}
      onSelect={(w, i) => {
        if (w === "Drop-down_List1") setCar(c => ({ ...c, vagenOrientation: pick(orients, i) }));
        if (w === "Drop-down_List2" && o) setCar(c => ({ ...c, cameraCd: o.cameras[i - 1]?.code ?? "" }));
        if (w === "Drop-down_List16") setCar(c => ({ ...c, batteryReplLoc: pick(locs, i) }));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void add();
        if (w === "Push_Button2" && o) return setCar(cleared(o));
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/* ---------------------------------------------------------------- VHVM03I – change a car */

/** VHVM03I's text fields bound to VHVM1A5_DATA */
const CHG_TEXT: Record<string, string> = {
  Text2: "hrsToNextPm", Text14: "hrsFromLastPm", Text15: "hrsAtLastPm", Text17: "cntTimesWash", Text18: "cntTimesPaInspc", Text37: "trainIncdInd", Text21: "conNo",
  Text22: "dashNo", Text24: "conNoFail", Text30: "dashNoFail", Text16: "dateEndCarRev", Text25: "timeEndCar", Text26: "endCarHrs", Text27: "endCarMin",
  Text28: "midCarHrs", Text29: "midCarMin", Text31: "cumHrs", Text32: "cumMin", Text33: "brkInHrs", Text36: "mtbi", Text34: "mtbiHrs", Text35: "mtbiIncds",
  Text23: "dateBatteryRepl", Text3: "dateConfigCStat", Text4: "timeConfigCStat", Text5: "dateConfigUpd", Text6: "timeConfigUpd", Text7: "termConfigUpd",
};
/** the record's number fields: a cleared screen shows them as 0 */
const NUMBERS = new Set(["hrsToNextPm", "hrsFromLastPm", "hrsAtLastPm", "cntTimesWash", "cntTimesPaInspc", "dashNo", "dashNoFail", "endCarHrs", "endCarMin",
  "midCarHrs", "midCarMin", "cumHrs", "cumMin", "brkInHrs", "mtbi", "mtbiHrs", "mtbiIncds"]);
/** drop-downs that keep their captured items (the old screen's own lists) */
const CHG_LISTS: Record<string, string> = {
  "Drop-down_List1": "carType", "Drop-down_List9": "vehStat", "Drop-down_List11": "vehStatPrev", "Drop-down_List2": "homeYrd", "Drop-down_List3": "warInd",
  "Drop-down_List4": "atoPresentInd", "Drop-down_List5": "batteryReplInd", "Drop-down_List16": "batteryReplLoc", "Drop-down_List6": "lastPmLoc", "Drop-down_List12": "whereIsCar",
};
/** the only drop-down with entries before a car is found */
const HOME_YARD = "Drop-down_List2";
/** drop-downs the page fills from the API, with their record attribute */
const CHG_FILLED = ["Drop-down_List7", "Drop-down_List8", "Drop-down_List10", "Drop-down_List13", "Drop-down_List14", "Drop-down_List15", "Drop-down_List17", "Drop-down_List18"] as const;
const FILLED_FIELD: Record<(typeof CHG_FILLED)[number], string> = {
  "Drop-down_List7": "currSchdPmNo", "Drop-down_List8": "nextSchdPmNo", "Drop-down_List10": "lastSchdPmNo", "Drop-down_List13": "currLoc",
  "Drop-down_List14": "vagenOrientation", "Drop-down_List15": "cameraCd", "Drop-down_List17": "configCmpntStat", "Drop-down_List18": "configCmpntType",
};

/** VHVM03I – Vehicle Maintenance - Edit Vehicle */
export function ChangeCarPage() {
  const app = useApp();
  const pp = usePageParams<{ carNo: string }>();
  const [o, setO] = useState<CarOptions | null>(null);
  const [number, setNumber] = useState(pp.carNo ?? param("carNo"));
  const [car, setCar] = useState<Car | null>(null);
  const [edit, setEdit] = useState<CarFields>({});
  const [busy, setBusy] = useState(false);
  // opening: locations (VHCY1A1), cameras (VHVM1A6), orientations (VHVM1A7), schedule PMs, config lists (VHVM1A9)
  useEffect(() => { options().then(setO).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const items = (w: (typeof CHG_FILLED)[number]): { list: string[]; keys: string[] } => {
    if (!o) return { list: [], keys: [] };
    switch (w) {
      case "Drop-down_List7": case "Drop-down_List8": case "Drop-down_List10": return { list: o.schedulePms, keys: o.schedulePms };
      case "Drop-down_List13": return { list: o.locations, keys: o.locations };
      case "Drop-down_List14": { const l = o.orientations[str(edit.carType)] ?? []; return { list: l, keys: l }; }
      case "Drop-down_List15": return { list: cameraItems(o), keys: o.cameras.map(c => c.code) };
      case "Drop-down_List17": return { list: o.configStatuses, keys: o.configStatuses };
      case "Drop-down_List18": return { list: o.configTypes, keys: o.configTypes };
    }
  };
  const locked = (f: string) => !!car && !car.editable.includes(f);
  const shown = (f: string) => { const v = str(edit[f]); return v === "" && NUMBERS.has(f) ? "0" : v; };
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: number },
    ...bindFields(CHG_TEXT, k => ({ value: shown(k), ...(locked(k) ? { enabled: false } : {}) })),
    // before a car is found only Home Yard has entries (VHVM03I-DBMAINT turns every other drop-down off); the rest fill when Find Car loads the car
    ...Object.fromEntries(Object.entries(CHG_LISTS).map(([w, k]) => [w, !car && w !== HOME_YARD ? { items: [], selected: [0], enabled: false } : { value: str(edit[k]), ...(locked(k) ? { enabled: false } : {}) }])),
    ...Object.fromEntries(CHG_FILLED.map(w => { const { list, keys } = items(w); const k = FILLED_FIELD[w];
      if (!car) return [w, { items: [], selected: [0], enabled: false }];
      return [w, { items: list, selected: [at(keys, str(edit[k]))], ...(locked(k) ? { enabled: false } : {}) }]; })),
    Push_Button1: { enabled: !!car },
  };
  const clear = () => { setCar(null); setEdit({}); setNumber(""); };
  const find = async () => {
    setBusy(true);
    try { const c = await findCar(number.trim()); setCar(c); setEdit({ ...c.fields }); } catch (e) { setCar(null); setEdit({}); app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const update = async () => {
    if (!car) return;
    const changes: CarFields = {};
    for (const f of car.editable) if (str(edit[f]) !== str(car.fields[f])) changes[f] = str(edit[f]);
    setBusy(true);
    // DONE: the message, then the screen is cleared (msgvhvm03i-done -> Push_Button2.click)
    try { app.toast((await changeCar(str(car.fields.carNo) || number.trim(), changes)).message, "ok"); clear(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const set = (k: string, v: string) => setEdit(e => ({ ...e, [k]: v }));
  return (
    <BoundScreen code="VHVM03I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "Text1") return setNumber(String(v));
        if (CHG_TEXT[w]) return set(CHG_TEXT[w], String(v));
        if (CHG_LISTS[w]) {
          set(CHG_LISTS[w], String(v));
          // a new car type: its orientations (VHVM03IS-ORIENT), the first one chosen
          if (w === "Drop-down_List1" && o) set("vagenOrientation", o.orientations[String(v)]?.[0] ?? "");
        }
      }}
      onSelect={(w, i) => { const k = FILLED_FIELD[w as (typeof CHG_FILLED)[number]]; if (k) { const { keys } = items(w as (typeof CHG_FILLED)[number]); set(k, pick(keys, i)); } }}
      onPress={w => {
        if (w === "Push_Button4") return void find();
        if (w === "Push_Button1") return void update();
        if (w === "Push_Button2") return clear();
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/* ---------------------------------------------------------------- VHVM06I – an incident's status history */

const EMPTY: EntryChange = { timestamp: "", date: "", time: "", previousStatus: "", newStatus: "", yard: "", subLocation: "", pseudoConsist: "", moveReason: "", homeYard: "" };
const asChange = (e: Entry): EntryChange => ({ timestamp: e.timestamp, date: toMdy(e.date), time: e.time, previousStatus: e.previousStatus, newStatus: e.newStatus,
  yard: e.yard, subLocation: e.subLocation, pseudoConsist: e.pseudoConsist, moveReason: e.moveReason, homeYard: e.homeYard });

/** VHVM06I – Vehicle Incident Status History Maintenance */
export function StatusHistoryPage() {
  const app = useApp();
  const pp = usePageParams<{ incdNo: string }>();
  const [o, setO] = useState<HistoryOptions | null>(null);
  const [incident, setIncident] = useState(pp.incdNo ?? param("incdNo"));
  const [listed, setListed] = useState("");
  const [list, setList] = useState<Entry[]>([]);
  const [sel, setSel] = useState(0);
  const [form, setForm] = useState<EntryChange>(EMPTY);
  const [formIncident, setFormIncident] = useState("");
  const [subs, setSubs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // opening: the yards and statuses (VH01A01) and the move reasons (VHYT15A)
  useEffect(() => { historyOptions().then(setO).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // a yard picked: its sub-locations (VHVM06IS-GETSUBLOC, VHVM6A6)
  useEffect(() => { if (form.yard) subLocations(form.yard).then(setSubs).catch(() => setSubs([])); else setSubs([]); }, [form.yard]);

  const partClear = () => { setSel(0); setForm(EMPTY); setFormIncident(listed); };
  const load = async (i = incident.trim()) => {
    if (!i) return;
    setBusy(true);
    try { setList(await entries(i)); setListed(i); setSel(0); setForm(EMPTY); setFormIncident(i); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => { if (incident.trim()) void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (f: () => Promise<{ message: string; entries: Entry[] }>) => {
    setBusy(true);
    try { const r = await f(); app.toast(r.message, "ok"); setList(r.entries); partClear(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const yards = o?.yards ?? [], stats = o?.statuses ?? [], reasons = o?.moveReasons ?? [];
  const lists: Record<string, [keyof EntryChange, string[]]> = {
    "Drop-down_List1": ["yard", yards], "Drop-down_List2": ["subLocation", subs], "Drop-down_List3": ["moveReason", reasons],
    "Drop-down_List4": ["previousStatus", stats], "Drop-down_List5": ["newStatus", stats], "Drop-down_List7": ["homeYard", yards],
  };
  const fields: Record<string, keyof EntryChange> = { Text8: "timestamp", Text9: "date", Text10: "time", Text1: "pseudoConsist" };
  const picked = sel > 0;
  const widgets: Record<string, BoundWidget> = {
    Text6: { value: incident }, Text7: { value: formIncident },
    ...bindFields(fields, k => ({ value: form[k] })),
    ...Object.fromEntries(Object.entries(lists).map(([w, [k, items]]) => [w, { items, selected: [at(items, form[k])] }])),
    // the Date / Term / Time Maint columns: VHVM6A1 returns them but the API's entries do not (they stay blank)
    VAGen_Container_Details_DATA_ROW1: { rows: list.map(e => [e.incident, e.timestamp, toMdy(e.date), e.time, e.previousStatus, e.newStatus, e.yard, e.subLocation,
      e.pseudoConsist, e.moveReason, e.homeYard, e.function, e.action, e.userGroup, toMdy(e.dateLastUpdated), e.terminalLastUpdated, e.timeLastUpdated, "", "", ""]), selected: [sel] },
    pbt_Add: { enabled: !picked }, pbtUpdate: { enabled: picked }, Push_Button1: { enabled: picked },
  };
  const target = () => formIncident.trim() || listed;
  /** the change as the API takes it: the date yyyy-MM-dd (a date that is not one goes as typed: the old VHVM06IS-VDATE message) */
  const sent = (): EntryChange => ({ ...form, date: toIso(form.date) });
  return (
    <BoundScreen code="VHVM06I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "Text6") return setIncident(String(v));
        if (w === "Text7") return setFormIncident(String(v));
        if (fields[w]) setForm(f => ({ ...f, [fields[w]]: String(v) }));
      }}
      onCommit={w => { if (w === "Text6" && incident.trim() && incident.trim() !== listed) void load(); }}
      onSelect={(w, i) => {
        if (w === "VAGen_Container_Details_DATA_ROW1") { const e = list[i - 1]; setSel(e ? i : 0); setForm(e ? asChange(e) : EMPTY); if (e) setFormIncident(e.incident); return; }
        if (lists[w]) { const [k, items] = lists[w]; setForm(f => ({ ...f, [k]: pick(items, i), ...(k === "yard" ? { subLocation: "" } : {}) })); }
      }}
      onPress={w => {
        if (w === "pbt_Add") return void run(() => addEntry(target(), sent()));
        if (w === "pbtUpdate" && picked) return void run(() => changeEntry(target(), sent()));
        if (w === "Push_Button1" && picked) return void run(() => deleteEntry(target(), form.timestamp));
        if (w === "pbtClear") { setIncident(""); setListed(""); setList([]); setSel(0); setForm(EMPTY); setFormIncident(""); return; }
        if (w === "pbtExit") return app.back();
      }} />
  );
}
