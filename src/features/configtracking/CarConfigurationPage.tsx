/* VHCF01I – Vehicle Component / Configuration Tracking Inventory and its printer window VFCF05I, drawn as the old screens
 * (BoundScreen) with their widgets bound by their EGL names (tools/egl-connections.mjs VHCF01I VFCF05I).
 * VHCF01I: Text1 = CAR-NO, Drop-down_List1 = the action, Radio_Button_Set1 = truck X / Y, the Text… fields = the working record
 * VHCF01IW by field (VALUES below, their colours VHCF01IW-COLOR in COLORS), Text34 = employee, Drop-down_List3 = shop location.
 * List / Refresh runs VHCF01IS-LIST (VHCF01A/B/C -> GET /config-tracking/cars/{car}); the serial buttons (TruckSerX, AxleSer1 …)
 * highlight a part (VHCF01IS-CLICK: YELLOW / GRAY); Update runs VHCF01IS-UPDATE (VHCF01P/D/Q/H/J/K/L/N -> POST
 * /config-tracking/cars/{car}) with the changed values and the highlights, on only when MARIS enables it; Print opens VFCF05I
 * for the car (VHCF01IS-PRINT). VFCF05I: the printers (WS70A01), Hard Copy off until one is picked, submits VHCF05A. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { fetchCar, fetchCarOptions, fetchPrinters, printCar, updateCar, type CarConfiguration, type CarOptions } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);

/** widget -> VHCF01IW field it shows */
const VALUES: Record<string, string> = {
  Text211: "X-TRUCK-SERIAL", Text21: "Y-TRUCK-SERIAL", Text321: "AXLE-SERIAL-01", Text3111: "AXLE-SERIAL-02", Text32: "AXLE-SERIAL-03", Text311: "AXLE-SERIAL-04",
  Text2: "DISC-SERIAL-01", Text33211: "DISC-SERIAL-02", Text331: "DISC-SERIAL-03", Text3321: "DISC-SERIAL-04",
  Text3332111: "TM-SERIAL-01", Text33222111: "TM-SERIAL-02", Text333211: "TM-SERIAL-03", Text3322211: "TM-SERIAL-04",
  Text3531: "GEAR-SERIAL-01", Text31431: "GEAR-SERIAL-02", Text353: "GEAR-SERIAL-03", Text3143: "GEAR-SERIAL-04",
  Text35111: "BEAR-SERIAL-01", Text314111: "BEAR-SERIAL-02", Text35211: "BEAR-SERIAL-03", Text314211: "BEAR-SERIAL-04",
  Text3511: "BEAR-SERIAL-05", Text31411: "BEAR-SERIAL-06", Text3521: "BEAR-SERIAL-07", Text31421: "BEAR-SERIAL-08",
  Text551: "FLANGE-1", Text5121: "FLANGE-2", Text5221: "FLANGE-3", Text5321: "FLANGE-4", Text55: "FLANGE-5", Text512: "FLANGE-6", Text522: "FLANGE-7", Text532: "FLANGE-8",
  Text5411: "DIAMETER-1", Text51111: "DIAMETER-2", Text52111: "DIAMETER-3", Text53111: "DIAMETER-4", Text541: "DIAMETER-5", Text5111: "DIAMETER-6",
  Text53112: "DIAMETER-7", Text5311: "DIAMETER-8",
  Text312211: "DISC-1-ANVIL", Text312212: "DISC-1-PISTON", Text3123111: "DISC-2-ANVIL", Text3123112: "DISC-2-PISTON", Text31222: "DISC-3-ANVIL",
  Text31223: "DISC-3-PISTON", Text312312: "DISC-4-ANVIL", Text312313: "DISC-4-PISTON",
  Text33313111: "DC-READING-TIR-1A", Text333111111: "DC-READING-TIR-1B", Text333121111: "DC-READING-TIR-1C",
  Text332213111: "DC-READING-TIR-2A", Text3322111111: "DC-READING-TIR-2B", Text3322121111: "DC-READING-TIR-2C",
  Text3331311: "DC-READING-TIR-3A", Text33311111: "DC-READING-TIR-3B", Text33312111: "DC-READING-TIR-3C",
  Text33221311: "DC-READING-TIR-4A", Text332211111: "DC-READING-TIR-4B", Text332212111: "DC-READING-TIR-4C",
  Text333131111: "DC-READING-MTBT-1A", Text333131113: "DC-READING-MTBT-1B", Text333131115: "DC-READING-MTBT-1C",
  Text333131112: "DC-READING-MTBT-2A", Text333131114: "DC-READING-MTBT-2B", Text333131116: "DC-READING-MTBT-2C",
  Text3322131112: "DC-READING-MTBT-3A", Text3322131113: "DC-READING-MTBT-3B", Text3322131115: "DC-READING-MTBT-3C",
  Text3322131111: "DC-READING-MTBT-4A", Text3322131114: "DC-READING-MTBT-4B", Text3322131116: "DC-READING-MTBT-4C",
  Text341: "DATE-TIME-CONFIG-UPD", Text3411: "TERM-CONFIG-UPD",
};
/** widget -> its VHCF01IW-COLOR field */
const COLORS: Record<string, string> = {
  Text211: "TRUCK1-COLOR", Text21: "TRUCK2-COLOR", Text321: "AXLE1-COLOR", Text3111: "AXLE2-COLOR", Text32: "AXLE3-COLOR", Text311: "AXLE4-COLOR",
  Text2: "DISC1-COLOR", Text33211: "DISC2-COLOR", Text331: "DISC3-COLOR", Text3321: "DISC4-COLOR",
  Text3332111: "TM1-COLOR", Text33222111: "TM2-COLOR", Text333211: "TM3-COLOR", Text3322211: "TM4-COLOR",
  Text551: "WHEEL1-GEO-COLOR", Text5411: "WHEEL1-GEO-COLOR", Text5121: "WHEEL2-GEO-COLOR", Text51111: "WHEEL2-GEO-COLOR", Text5221: "WHEEL3-GEO-COLOR",
  Text52111: "WHEEL3-GEO-COLOR", Text5321: "WHEEL4-GEO-COLOR", Text53111: "WHEEL4-GEO-COLOR", Text55: "WHEEL5-GEO-COLOR", Text541: "WHEEL5-GEO-COLOR",
  Text512: "WHEEL6-GEO-COLOR", Text5111: "WHEEL6-GEO-COLOR", Text522: "WHEEL7-GEO-COLOR", Text53112: "WHEEL7-GEO-COLOR", Text532: "WHEEL8-GEO-COLOR",
  Text5311: "WHEEL8-GEO-COLOR",
  Text33313111: "TM1-GEO-COLOR", Text333111111: "TM1-GEO-COLOR", Text333121111: "TM1-GEO-COLOR", Text333131111: "TM1-GEO-COLOR", Text333131113: "TM1-GEO-COLOR",
  Text333131115: "TM1-GEO-COLOR", Text332213111: "TM2-GEO-COLOR", Text3322111111: "TM2-GEO-COLOR", Text3322121111: "TM2-GEO-COLOR",
  Text333131112: "TM2-GEO-COLOR", Text333131114: "TM2-GEO-COLOR", Text333131116: "TM2-GEO-COLOR", Text3331311: "TM3-GEO-COLOR", Text33311111: "TM3-GEO-COLOR",
  Text33312111: "TM3-GEO-COLOR", Text3322131112: "TM3-GEO-COLOR", Text3322131113: "TM3-GEO-COLOR", Text3322131115: "TM3-GEO-COLOR",
  Text33221311: "TM4-GEO-COLOR", Text332211111: "TM4-GEO-COLOR", Text332212111: "TM4-GEO-COLOR", Text3322131111: "TM4-GEO-COLOR",
  Text3322131114: "TM4-GEO-COLOR", Text3322131116: "TM4-GEO-COLOR",
  Text312211: "DISC1-GEO-COLOR", Text312212: "DISC1-GEO-COLOR", Text3123111: "DISC2-GEO-COLOR", Text3123112: "DISC2-GEO-COLOR",
  Text31222: "DISC3-GEO-COLOR", Text31223: "DISC3-GEO-COLOR", Text312312: "DISC4-GEO-COLOR", Text312313: "DISC4-GEO-COLOR",
};
/** the serial buttons -> the part they highlight (VHCF01IS-CLICK) */
const SERIAL_BUTTONS: Record<string, string> = {
  TruckSerX: "TRUCK1", TruckSerY: "TRUCK2", AxleSer1: "AXLE1", AxleSer2: "AXLE2", AxleSer3: "AXLE3", AxleSer4: "AXLE4",
  discSer31: "DISC1", discSer2: "DISC2", discSer3: "DISC3", discSer4: "DISC4", TmSer1: "TM1", TmSer2: "TM2", TmSer3: "TM3", TmSer4: "TM4",
};
const SERIALS = Object.keys(COLORS).filter(w => /SERIAL/.test(VALUES[w] ?? "") && !/GEO/.test(COLORS[w]));
const READINGS = Object.keys(COLORS).filter(w => /GEO-COLOR/.test(COLORS[w]));
const ACTIONS = ["NO ACTION SELECTED", "LIST DATA", "TRUCK,AXLE, MOTOR, DISC - SERIAL OFF", "TRUCK,AXLE, MOTOR, DISC - SERIAL ON", "GEOMETRY DATA"];
const LOCATIONS = ["CY", "DY", "HY", "RY"];

/* what the screen shows, kept while the printer window is open over it */
const kept = { car: "", action: 1, truck: 1, data: null as CarConfiguration | null, values: {} as Record<string, string>, highlight: [] as string[],
  employee: "", location: "", child: false };

/** VHCF01I */
export function CarConfigurationPage() {
  const app = useApp();
  // the window opens cleared (aboutToOpenWidget -> Push_Button3.click); back from the printer window it shows what it showed
  const [start] = useState(() => { if (!kept.child) Object.assign(kept, { car: "", action: 1, truck: 1, data: null, values: {}, highlight: [], employee: "", location: "" }); kept.child = false; return { ...kept }; });
  const [options, setOptions] = useState<CarOptions | null>(null);
  const [car, setCar] = useState(start.car);
  const [action, setAction] = useState(start.action);
  const [truck, setTruck] = useState(start.truck);
  const [data, setData] = useState<CarConfiguration | null>(start.data);
  const [values, setValues] = useState<Record<string, string>>(start.values);
  const [highlight, setHighlight] = useState<string[]>(start.highlight);
  const [employee, setEmployee] = useState(start.employee);
  const [location, setLocation] = useState(start.location);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { car, action, truck, data, values, highlight, employee, location }); }, [car, action, truck, data, values, highlight, employee, location]);
  useEffect(() => { fetchCarOptions().then(setOptions).catch(e => app.toast(text(e), "err")); }, [app]);

  const actions = options?.actions?.length ? options.actions : ACTIONS;
  const locations = options?.locations?.length ? options.locations : LOCATIONS;
  const show = (c: CarConfiguration) => {
    setData(c); setValues(c.values ?? {}); setHighlight([]);
    if (c.values?.["EMPL-NO"]) setEmployee(c.values["EMPL-NO"]);
    if (c.values?.LOC) setLocation(c.values.LOC);
    [c.message, ...(c.notices ?? [])].filter(Boolean).forEach(m => app.toast(m));
  };
  const run = async (f: () => Promise<CarConfiguration>) => {
    setBusy(true);
    try { show(await f()); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const truckCode = truck === 2 ? "Y" : "X";
  const actionText = actions[action - 1] ?? actions[0];
  const changed = () => Object.fromEntries(Object.values(VALUES).filter(k => (values[k] ?? "") !== (data?.values?.[k] ?? "")).map(k => [k, values[k] ?? ""]));

  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const serialOn = /SERIAL ON/.test(actionText), geometry = /GEOMETRY/.test(actionText), serialOff = /SERIAL OFF/.test(actionText);
    const out: Record<string, BoundWidget> = {
      Text1: { value: car }, Text11: { value: data?.homeYard ?? "" }, Text34: { value: employee },
      "Drop-down_List1": { items: actions, selected: [action] },
      "Drop-down_List3": { items: locations, selected: [at(locations, location)] },
      Radio_Button_Set1: { selected: [truck] },
      Push_Button321: { enabled: !!data?.updatable && !busy },
    };
    for (const [w, k] of Object.entries(VALUES)) {
      const part = Object.entries(SERIAL_BUTTONS).find(([, p]) => COLORS[w] === `${p}-COLOR`)?.[1];
      const colour = part && highlight.includes(part) ? "yellow" : (data?.highlighted?.[COLORS[w]] ?? "").toLowerCase();
      const editable = !!data && ((serialOn && SERIALS.includes(w)) || (geometry && READINGS.includes(w)));
      out[w] = { value: values[k] ?? "", ...(colour ? { bg: colour } : {}), ...(editable ? { enabled: true } : {}) };
    }
    for (const b of Object.keys(SERIAL_BUTTONS)) out[b] = { enabled: !!data && (serialOff || serialOn) };
    return out;
  }, [car, data, employee, actions, action, locations, location, truck, busy, values, highlight, actionText]);

  const field = Object.fromEntries(Object.entries(VALUES).map(([w, k]) => [w, k]));
  return (
    <BoundScreen code="VHCF01I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "Text1") return setCar(String(v).slice(0, 4));
        if (w === "Text34") return setEmployee(String(v).slice(0, 5));
        if (field[w]) setValues(x => ({ ...x, [field[w]]: String(v) }));
      }}
      onSelect={(w, i) => {
        if (w === "Drop-down_List1") setAction(Math.max(1, i));
        if (w === "Drop-down_List3") setLocation(locations[i - 1] ?? "");
        if (w === "Radio_Button_Set1") setTruck(i);
      }}
      onPress={w => {
        if (w === "Push_Button1") { if (!car.trim()) return app.toast("Please enter a car number.", "err"); return void run(() => fetchCar(car.trim(), actionText, truckCode)); }
        if (SERIAL_BUTTONS[w]) { const p = SERIAL_BUTTONS[w]; return setHighlight(h => h.includes(p) ? h.filter(x => x !== p) : [...h, p]); }
        if (w === "Push_Button321" && data) return void run(() => updateCar(car.trim(), { action: actionText, truck: truckCode, values: changed(), highlight, employee, location }));
        if (w === "Push_Button3" || w === "Push_Button32") {
          setCar(""); setData(null); setValues({}); setHighlight([]); setAction(1); setTruck(1);
          if (w === "Push_Button32") return app.back();
          return;
        }
        if (w === "Push_Button33") { kept.child = true; return app.open({ kind: "screen", key: "egl:VFCF05I", label: "Print", params: { car: car.trim() } }); }
      }} />
  );
}

/** VFCF05I – the car configuration report's printer window */
export function CarConfigurationPrintPage() {
  const app = useApp();
  const { car: from = "" } = usePageParams<{ car: string }>();
  const [car, setCar] = useState(from);
  const [printers, setPrinters] = useState<{ description: string; vtamName: string }[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchPrinters().then(p => { setPrinters(p.printers); p.warnings.forEach(w => app.toast(w, "err")); }).catch(e => app.toast(text(e), "err")); }, [app]);
  const print = async () => {
    const p = printers[sel - 1]; if (!p) return;
    setBusy(true);
    try {
      await printCar(car.trim(), p.vtamName); setSel(0);
      await app.info("The report is sumitted, please go to your local printer to pick up your report", "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: car },
    cntPrinterdet: { rows: printers.map(p => [p.description, p.vtamName]), selected: [sel] },
    Push_Button2: { enabled: sel > 0 && !busy },
  };
  return (
    <BoundScreen code="VFCF05I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setCar(String(v)); }}
      onSelect={(w, i) => { if (w === "cntPrinterdet") setSel(i); }}
      onPress={w => {
        if (w === "Push_Button2") return void print();
        if (w === "Push_Button11") { setSel(0); setCar(""); return; }
        if (w === "Push_Button1") { setSel(0); setCar(""); return app.back(); }
      }} />
  );
}
