/* Configuration tracking screens that write, drawn as the old screens (BoundScreen) with their widgets bound by their EGL names
 * (tools/egl-connections.mjs VHCF21I VHCF37I VHCF35I VHCF06I). The rules (checks, messages, which programs write) are the old
 * screens' own and run in the middleware; these pages bind the values and show what comes back.
 *  - SerialAddPage (VHCF21I): component types (VHCF21A), the type's stocks (VHCF21B, on picking a type), Update adds the serial
 *    (VHCF21C/E/D -> POST /serial-add), Clear empties all but today's date.
 *  - TruckPage (VHCF37I inquiry, VHCF35I build): stocks (VHCF35C), Retrieve (VHCF35D/B, VHCF37F -> /trucks); on the build screen
 *    the part boxes Text2..Text7 open when MARIS enables Update, the part buttons highlight a part to take off (VHCF35IS-CLICK),
 *    Update (VHCF35H/D/B, VHCF37F, VHCF35G -> POST /trucks/build), Axle Gui opens VHCF06I for the truck.
 *  - AxlePage (VHCF06I): List an axle or gear box (VHCF06A/L/K -> /axles), the values typed, Update (VHCF06C/D/I/J/F/H,
 *    VHCF01P/J -> POST /axles/update), on only when MARIS enables it. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  addSerial, buildTruck, fetchAxle, fetchSerialAddOptions, fetchSerialAddStocks, fetchTruck, fetchTruckOptions, updateAxle,
  type Axle, type SerialAddOptions, type Truck, type TruckOptions,
} from "./updatesApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
const pick = (items: string[], i: number) => (i > 0 ? (items[i - 1] ?? "").trim() : "");

/** VHCF21I – ADD/SCRAP COMPONENT */
export function SerialAddPage() {
  const app = useApp();
  const [o, setO] = useState<SerialAddOptions | null>(null);
  const [stocks, setStocks] = useState<string[]>([]);
  const [f, setF] = useState({ componentType: "", stock: "", serial: "", date: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetchSerialAddOptions().then(x => { setO(x); setF(v => ({ ...v, date: x.date })); x.notices.forEach(n => app.toast(n)); }).catch(e => app.toast(text(e), "err"));
  }, [app]);
  const types = o?.componentTypes ?? [];
  const actions = o?.actions?.length ? o.actions : ["ADD"];
  const chooseType = (componentType: string) => {
    setF(v => ({ ...v, componentType, stock: "" })); setStocks([]);
    if (componentType) fetchSerialAddStocks(componentType).then(r => { setStocks(r.stocks); r.notices.forEach(n => app.toast(n)); }).catch(e => app.toast(text(e), "err"));
  };
  const update = async () => {
    setBusy(true);
    try { const r = await addSerial(f); [r.message, ...r.notices].filter(Boolean).forEach((m, i) => app.toast(m, i === 0 ? (r.added ? "ok" : "err") : undefined)); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    "Drop-down_List1": { items: types, selected: [at(types, f.componentType)] },
    "Drop-down_List2": { items: stocks, selected: [at(stocks, f.stock)] },
    "Drop-down_List3": { items: actions, selected: [1] },
    Text3: { value: f.serial }, Text2: { value: f.date },
  };
  return (
    <BoundScreen code="VHCF21I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text3") setF(x => ({ ...x, serial: String(v) })); if (w === "Text2") setF(x => ({ ...x, date: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "Drop-down_List1") chooseType(pick(types, i));
        if (w === "Drop-down_List2") setF(x => ({ ...x, stock: pick(stocks, i) }));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void update();
        if (w === "Push_Button2") { setF({ componentType: "", stock: "", serial: "", date: o?.date ?? "" }); setStocks([]); return; }
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** the truck's parts: key -> [box on VHCF35I / VHCF37I, its name widget on VHCF35I (the highlight button) / VHCF37I (a label)] */
const PARTS: Record<string, { box: string; build: string; inquiry: string }> = {
  axle1: { box: "Text2", build: "Push_Button6", inquiry: "Label8" }, axle2: { box: "Text3", build: "Push_Button61", inquiry: "Label81" },
  tractionMotor1: { box: "Text4", build: "Push_Button611", inquiry: "Label10" }, tractionMotor2: { box: "Text5", build: "Push_Button6111", inquiry: "Label1021" },
  brakeDisc1: { box: "Text6", build: "Push_Button61111", inquiry: "Label113" }, brakeDisc2: { box: "Text7", build: "Push_Button611111", inquiry: "Label112" },
};
/** the axle parts: key -> [VHCF35I box, VHCF37I box] */
const AXLE_PARTS: Record<string, [string, string]> = {
  wheel1: ["Text8", "Text811"], wheel2: ["Text9", "Text911"], wheel3: ["Text13", "Text1311"], wheel4: ["Text14", "Text1411"],
  bBearing1: ["Text10", "Text1011"], bBearing2: ["Text15", "Text15"], nBearing1: ["Text11", "Text111"], nBearing2: ["Text16", "Text16"],
  gearBox1: ["Text12", "Text121"], gearBox2: ["Text17", "Text171"],
};
/** the name labels: VHCF35I / VHCF37I */
const NAMES: Record<string, [string, string]> = {
  axle1: ["Label4", "Label411"], axle2: ["Label7", "Label711"], wheel1: ["Label10", "Label10111"], wheel2: ["Label11", "Label11111"],
  wheel3: ["Label15", "Label15111"], wheel4: ["Label17", "Label17111"],
};

/** VHCF37I – Truck Rebuilt View (build = false) and VHCF35I – Truck Build (build = true) */
export function TruckPage({ build }: { build: boolean }) {
  const app = useApp();
  const code = build ? "VHCF35I" : "VHCF37I";
  const [o, setO] = useState<TruckOptions | null>(null);
  const [stock, setStock] = useState("");
  const [serial, setSerial] = useState("");
  const [truck, setTruck] = useState<Truck | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [takeOff, setTakeOff] = useState<string[]>([]);
  const [extra, setExtra] = useState<{ status?: string; location?: string; comments?: string }>({});
  const [retrieved, setRetrieved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchTruckOptions().then(x => { setO(x); x.notices.forEach(n => app.toast(n)); }).catch(e => app.toast(text(e), "err")); }, [app]);
  const stocks = o?.stocks ?? [];
  const stockItems = useMemo(() => stocks.map(s => `${s.stock} ${s.description}`.trim()), [stocks]);
  const statuses = o?.statuses?.length ? o.statuses : ["REPAIR", "REBUILT", "WHEELSCUT"];
  const locations = o?.locations?.length ? o.locations : ["CY", "DY", "HY", "RY"];
  const run = async (f: () => Promise<Truck>) => {
    setBusy(true);
    try { const t = await f(); setTruck(t); setTyped({}); setTakeOff([]); setExtra({}); [t.message, ...t.notices].filter(Boolean).forEach(m => app.toast(m)); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const clear = () => { setStock(""); setSerial(""); setTruck(null); setTyped({}); setTakeOff([]); setExtra({}); setRetrieved(false); };
  const status = extra.status ?? truck?.status ?? "", location = extra.location ?? truck?.location ?? "", comments = extra.comments ?? truck?.comments ?? "";

  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const out: Record<string, BoundWidget> = {
      "Drop-down_List1": { items: stockItems, selected: [Math.max(0, stocks.findIndex(s => s.stock === stock) + 1)] },
      Text1: { value: serial },
      Text19: { value: truck?.car ?? "" }, Text20: { value: truck?.dateRebuilt ?? "" },
      "Drop-down_List2": { items: statuses, selected: [at(statuses, status)] },
      "Drop-down_List3": { items: locations, selected: [at(locations, location)] },
      [build ? "mleNarrative" : "mleNarrative1"]: { value: comments },
    };
    const updatable = !!truck?.updatable;
    for (const [k, p] of Object.entries(PARTS)) {
      const c = truck?.components.find(x => x.key === k);
      const lit = takeOff.includes(k) || !!c?.highlighted;
      out[p.box] = { value: typed[k] ?? c?.serial ?? "", ...(lit ? { bg: "yellow" } : {}), ...(build ? { enabled: updatable } : {}) };
      if (c?.name) out[build ? p.build : p.inquiry] = { value: c.name };
      if (build) out[p.build] = { ...out[p.build], enabled: updatable };
    }
    for (const [k, [b, i]] of Object.entries(AXLE_PARTS)) out[build ? b : i] = { value: truck?.axleParts.find(x => x.key === k)?.serial ?? "" };
    for (const [k, [b, i]] of Object.entries(NAMES)) {
      const name = truck?.components.find(x => x.key === k)?.name || truck?.axleParts.find(x => x.key === k)?.name;
      if (name) out[build ? b : i] = { value: name };
    }
    if (build) Object.assign(out, { Push_Button1: { enabled: updatable && !busy }, Push_Button5: { enabled: !retrieved || updatable }, Push_Button4: { enabled: !retrieved } });
    return out;
  }, [stockItems, stocks, stock, serial, truck, statuses, status, locations, location, build, comments, typed, takeOff, retrieved, busy]);

  const boxes = Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [p.box, k]));
  const toggles = Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [p.build, k]));
  return (
    <BoundScreen code={code} widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "Text1") return setSerial(String(v));
        if (build && boxes[w]) return setTyped(x => ({ ...x, [boxes[w]]: String(v) }));
        if (w === "mleNarrative" || w === "mleNarrative1") setExtra(x => ({ ...x, comments: String(v).slice(0, 1000) }));
      }}
      onSelect={(w, i) => {
        if (w === "Drop-down_List1") setStock(i > 0 ? stocks[i - 1]?.stock ?? "" : "");
        if (w === "Drop-down_List2") setExtra(x => ({ ...x, status: pick(statuses, i) }));
        if (w === "Drop-down_List3") setExtra(x => ({ ...x, location: pick(locations, i) }));
      }}
      onPress={w => {
        if (w === "Push_Button4") { if (build) setRetrieved(true); return void run(() => fetchTruck(stock, serial.trim(), build)); }
        if (w === "Push_Button3") return app.back();
        if (build) {
          if (toggles[w]) { const k = toggles[w]; return setTakeOff(t => t.includes(k) ? t.filter(x => x !== k) : [...t, k]); }
          if (w === "Push_Button1") return void run(() => buildTruck({ stock, serial: serial.trim(), components: typed, takeOff, axleParts: {}, ...extra }));
          if (w === "Push_Button2") return clear();
          if (w === "Push_Button5") return app.open({ kind: "screen", key: "egl:VHCF06I", label: "Axle Configuration", params: { serial: serial.trim() } });
          if (w === "Push_Button21") return app.open({ kind: "screen", key: "egl:VHCF39I", label: "Print", params: {} });
        } else {
          if (w === "Push_Button21") return clear();
          if (w === "Push_Button2") return app.open({ kind: "screen", key: "egl:VHCF39I", label: "Print", params: {} });
        }
      }} />
  );
}

/** VHCF06I's fields: widget -> the API's value key */
const AXLE_FIELDS: Record<string, string> = {
  Text22: "axleRebuiltDate", Text3: "hubCouplingReplacedDate", Text21: "gearBoxSerial", Text31: "gearBoxRebuiltDate", Text211: "bBearingSerial",
  Text2111: "bBearingRebuiltDate", Text2112: "nBearingSerial", Text21111: "nBearingRebuiltDate", Text211111: "wheel1Serial", Text211112: "wheel2Serial",
  Text2: "flange1", Text23: "flange2", Text24: "diameter1", Text25: "diameter2",
  Text33: "axleLastUpdated", Text331: "axleLastUpdatedTime", Text321: "axleLastUpdatedBy", Text332: "gearBoxLastUpdated", Text3311: "gearBoxLastUpdatedTime",
  Text3211: "gearBoxLastUpdatedBy", Text3321: "bBearingLastUpdated", Text33111: "bBearingLastUpdatedTime", Text32111: "bBearingLastUpdatedBy",
  Text3322: "nBearingLastUpdated", Text33112: "nBearingLastUpdatedTime", Text32112: "nBearingLastUpdatedBy", Text33221: "wheel1LastUpdated",
  Text331121: "wheel1LastUpdatedTime", Text321121: "wheel1LastUpdatedBy", Text33222: "wheel2LastUpdated", Text331122: "wheel2LastUpdatedTime",
  Text321122: "wheel2LastUpdatedBy", Text6: "dateRemoved", Text7: "car", Text8: "homeYard", Text9: "axleStatus",
};
/** the values the user may change (sent to Update when changed) */
const AXLE_INPUTS = ["axleRebuiltDate", "hubCouplingReplacedDate", "gearBoxSerial", "gearBoxRebuiltDate", "bBearingSerial", "bBearingRebuiltDate", "nBearingSerial",
  "nBearingRebuiltDate", "wheel1Serial", "wheel2Serial", "flange1", "flange2", "diameter1", "diameter2"];

/** VHCF06I – Secondary Repair - Axle Configuration */
export function AxlePage() {
  const app = useApp();
  const { serial: from = "" } = usePageParams<{ serial: string }>();
  const [kind, setKind] = useState(1);             // Radio_Button_Set2: 1 axle, 2 gear box
  const [serial, setSerial] = useState(from);
  const [axle, setAxle] = useState<Axle | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const k = kind === 2 ? "gearbox" : "axle";
  const run = async (f: () => Promise<Axle>) => {
    setBusy(true);
    try { const a = await f(); setAxle(a); setValues(a.values); [a.message, ...a.notices].filter(Boolean).forEach(m => app.toast(m)); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const changed = () => Object.fromEntries(AXLE_INPUTS.filter(x => (values[x] ?? "") !== (axle?.values[x] ?? "")).map(x => [x, values[x] ?? ""]));
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Radio_Button_Set2: { selected: [kind], ...(axle ? { enabled: false } : {}) },
    Text1: { value: kind === 1 ? serial : values.axleSerial ?? "" },
    Text11: { value: kind === 2 ? serial : values.gearBoxSerial ?? "" },
    // the boxes the user may change open once MARIS allows an update (the old …-ENABLE triggers); the rest stay as captured
    ...Object.fromEntries(Object.entries(AXLE_FIELDS).map(([w, key]) => [w, { value: values[key] ?? "", ...(AXLE_INPUTS.includes(key) ? { enabled: !!axle?.updatable } : {}) }])),
    Push_Button1: { enabled: !axle },
    Push_Button2: { enabled: !!axle?.updatable && !busy },
    // Print and the Mod/CE buttons (VHCF06IS-MOD-…) have no clean API
    Push_Button3: { enabled: false }, Push_Button6: { enabled: false }, Push_Button7: { enabled: false }, Push_Button8: { enabled: false }, Push_Button9: { enabled: false },
  }), [kind, serial, values, axle, busy]);
  return (
    <BoundScreen code="VHCF06I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if ((w === "Text1" && kind === 1) || (w === "Text11" && kind === 2)) return setSerial(String(v));
        const key = AXLE_FIELDS[w]; if (key && AXLE_INPUTS.includes(key)) setValues(x => ({ ...x, [key]: String(v) }));
      }}
      onSelect={(w, i) => { if (w === "Radio_Button_Set2") { setKind(i); setSerial(""); } }}
      onPress={w => {
        if (w === "Push_Button1") return void run(() => fetchAxle(k, serial.trim()));
        if (w === "Push_Button2" && axle) return void run(() => updateAxle({ kind: k, serial: serial.trim(), values: changed(), checks: [] }));
        if (w === "Push_Button5") { setKind(1); setSerial(""); setAxle(null); setValues({}); return; }
        if (w === "Push_Button4") return app.back();
      }} />
  );
}
