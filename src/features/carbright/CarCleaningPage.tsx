/* VHCBR1I – Car Thorough Cleaning Report and its printer window VHCBR2I, drawn as the old screens (BoundScreen) with their
 * widgets bound by their EGL names (tools/egl-connections.mjs VHCBR1I VHCBR2I). VHCBR1I: Drop-down_List1 = HOME-YRD,
 * Radio_Button_Set1 = OPTION-INDEX (1 last cleaning, 2 over due), cntCarInfo = VHCBR1A's rows, two cars per row. List runs
 * VHCBR1IS-LIST (VHCBR1X, VHCBR1A -> /car-bright/cleaning); Clear empties the criteria and the list (VHCBR1IS-CLEAR, also run
 * when the window opens); Print checks the home yard (VHCBR01IS-PRINT) and opens VHCBR2I with the yard and option.
 * VHCBR2I: the printers (WS70A01 -> /car-bright/printers), Print off until one is picked, submits VHCBR02
 * (/car-bright/cleaning/print) and tells the old prompt. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { homeYards, listCleaning, printCleaning, printers, type Car, type Option, type Printer } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
const OPTIONS: Option[] = ["last", "overdue"];
const VALID = ["CY", "DY", "HY", "RY", "ALL"];

/* what the report shows, kept while the printer window is open over it */
const kept: { yard: string; option: number; cars: Car[]; child: boolean } = { yard: "", option: 1, cars: [], child: false };
/** the window opens cleared (aboutToOpenWidget -> VHCBR1IS-CLEAR); back from the printer window it shows what it showed */
const opening = () => { if (!kept.child) Object.assign(kept, { yard: "", option: 1, cars: [] }); kept.child = false; return kept; };

const carCells = (c?: Car) => c ? [c.car, c.location, `${c.status} ${c.trainIncident}`.trim(), c.lastThoroughClean] : ["", "", "", ""];

/** VHCBR1I – Car Thorough Cleaning Report */
export function CarCleaningPage() {
  const app = useApp();
  const [yards, setYards] = useState<string[]>(VALID);
  const [start] = useState(opening);
  const [yard, setYard] = useState(start.yard);
  const [option, setOption] = useState(start.option);
  const [cars, setCars] = useState<Car[]>(start.cars);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { yard, option, cars }); }, [yard, option, cars]);
  useEffect(() => { homeYards().then(y => { if (y.length) setYards(y); }).catch(e => app.toast(text(e), "err")); }, [app]);

  const list = async () => {
    setBusy(true);
    try { const r = await listCleaning(yard, OPTIONS[option - 1] ?? "last"); setCars(r.cars ?? []); if (r.message) app.toast(r.message); }
    catch (e) { setCars([]); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const rows = useMemo(() => {
    const out: string[][] = [];
    for (let i = 0; i < cars.length; i += 2) out.push([...carCells(cars[i]), ...carCells(cars[i + 1])]);
    return out;
  }, [cars]);
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items: yards, selected: [at(yards, yard)] },
    Radio_Button_Set1: { selected: [option] },
    cntCarInfo: { rows, selected: [0] },
  }), [yards, yard, option, rows]);
  return (
    <BoundScreen code="VHCBR1I" widgets={widgets} busy={busy}
      onSelect={(w, i) => {
        if (w === "Drop-down_List1") setYard(i > 0 ? (yards[i - 1] ?? "").trim() : "");
        if (w === "Radio_Button_Set1") setOption(i);
      }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtClear") { setYard(""); setOption(1); setCars([]); return; }
        if (w === "pbtPrint") {
          if (!VALID.includes(yard.trim())) return app.toast("Please enter a valid home yard.", "err");
          kept.child = true;
          return app.open({ kind: "screen", key: "egl:VHCBR2I", label: "Printer Selection", params: { homeYard: yard, option: OPTIONS[option - 1] ?? "last" } });
        }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHCBR2I – Printer Selection: the report of VHCBR1I's yard and option goes to the printer picked (VHCBR02) */
export function CleaningPrintPage() {
  const app = useApp();
  const { homeYard = "", option = "last" } = usePageParams<{ homeYard: string; option: Option }>();
  const [list, setList] = useState<Printer[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { printers().then(setList).catch(e => app.toast(text(e), "err")); }, [app]);
  const print = async () => {
    const p = list[sel - 1]; if (!p) return;
    setBusy(true);
    try {
      const r = await printCleaning(homeYard, option, p.vtam);
      setSel(0);
      await app.info(r.message || "The report is sumitted, please go to your local printer to pick up your report", "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    cntPrinterdet: { rows: list.map(p => [p.description, p.vtam]), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 },
  };
  return (
    <BoundScreen code="VHCBR2I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "cntPrinterdet") setSel(i); }}
      onPress={w => {
        if (w === "pbtHardcopy") return void print();
        if (w === "pbtMainmenu") { setSel(0); return app.back(); }
      }} />
  );
}
