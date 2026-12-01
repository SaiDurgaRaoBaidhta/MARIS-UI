/* Car wash reports, drawn as the old screens (BoundScreen) with their widgets bound by their EGL names
 * (tools/egl-connections.mjs VHCWR1I VHCWR2I). VHCWR1I: txtYard / txtFromDate / txtToDate (MM-DD-YYYY), cntIncdDetails = VHCWR1A's
 * rows, two cars per row; List runs VHCWR1IS-RET-DATA (VHCWR1A -> /car-wash/washes). VHCWR2I: txtYard = HOME-YRD, the table =
 * VHCWR2A's rows; List runs VHCWR2IS-RET-DATA (VHCWR2A -> /car-wash/overdue). Both: lblFooter "(First 500 rows displayed)" only
 * when MARIS gave the maximum, Clear empties the criteria and the list (also when the window opens), Print has no clean API. */
import { useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { listOverdue, listWashes, type OverdueCar, type Wash } from "./api";
import { toIso } from "./dates";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const NO_PRINT = "Print is not available yet: the report job has no clean API.";
const washCells = (w?: Wash) => w ? [w.car, w.date, w.time] : ["", "", ""];

/** VHCWR1I – Cars Washed at Yard Report */
export function CarWashesPage() {
  const app = useApp();
  const [c, setC] = useState({ yard: "", from: "", to: "" });
  const [washes, setWashes] = useState<Wash[]>([]);
  const [footer, setFooter] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = async () => {
    setBusy(true);
    try {
      const r = await listWashes(c.yard.trim().toUpperCase(), toIso(c.from), toIso(c.to));
      setWashes(r.washes ?? []); setFooter(!!r.maxRowsReached);
      if (r.message) await app.info(r.message, "Information Message");
    } catch (e) { setWashes([]); setFooter(false); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const rows = useMemo(() => {
    const out: string[][] = [];
    for (let i = 0; i < washes.length; i += 2) out.push([...washCells(washes[i]), ...washCells(washes[i + 1])]);
    return out;
  }, [washes]);
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtYard: { value: c.yard }, txtFromDate: { value: c.from }, txtToDate: { value: c.to },
    cntIncdDetails: { rows, selected: [0] },
    lblFooter: { visible: footer },
  }), [c, rows, footer]);
  const F: Record<string, keyof typeof c> = { txtYard: "yard", txtFromDate: "from", txtToDate: "to" };
  return (
    <BoundScreen code="VHCWR1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setC(x => ({ ...x, [F[w]]: w === "txtYard" ? String(v).toUpperCase() : String(v) })); }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtClear") { setC({ yard: "", from: "", to: "" }); setWashes([]); setFooter(false); return; }
        if (w === "pbtPrint") return app.toast(NO_PRINT, "err");
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHCWR2I – Car Wash Overdue for Home Yard Report */
export function CarWashOverduePage() {
  const app = useApp();
  const [yard, setYard] = useState("");
  const [cars, setCars] = useState<OverdueCar[]>([]);
  const [footer, setFooter] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = async () => {
    setBusy(true);
    try {
      const r = await listOverdue(yard.trim().toUpperCase());
      setCars(r.cars ?? []); setFooter(!!r.maxRowsReached);
      if (r.message) await app.info(r.message, "Information Message");
    } catch (e) { setCars([]); setFooter(false); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtYard: { value: yard },
    cntIncdDetails: { rows: cars.map(x => [x.car, x.lastWashDate, x.lastWashTime, x.location, String(x.daysOverdue), String(x.totalWashes)]), selected: [0] },
    lblFooter: { visible: footer },
  }), [yard, cars, footer]);
  return (
    <BoundScreen code="VHCWR2I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtYard") setYard(String(v).toUpperCase()); }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtClear") { setYard(""); setCars([]); setFooter(false); return; }
        if (w === "pbtPrint") return app.toast(NO_PRINT, "err");
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
