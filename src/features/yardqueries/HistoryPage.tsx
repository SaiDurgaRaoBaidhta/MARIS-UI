/* The yard history reports, drawn as the old screens (BoundScreen) with their widgets bound by their EGL names: VHYT29I car
 * location history (VHYT29IS-GET-DATA: VHYT29A) and VHYT33I yard vehicle status history (VHYT33IS-GET-DATA: VHYT33A).
 * VHYT27I's Display opens them with the yard, the date range (MM-DD-YYYY, as typed there) and, for VHYT29I, the car range;
 * the report loads as the window opens. Label7 shows when the 324-row limit was reached (VHYT29IS-CHECK / VHYT33IS-CHECK).
 * As the old reports, a car is named once for its run of rows (and a date once, on VHYT33I). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { fetchCarHistory, fetchStatusHistory, type History, type Move, type StatusChange } from "./api";
import { iso, mdy, now, text, today, useLink } from "./bound";

/** a value shown only where it changes from the row before, as the old reports print the car (and date) */
const once = <R,>(rows: R[], i: number, key: (r: R) => string) => (i > 0 && key(rows[i - 1]) === key(rows[i]) ? "" : key(rows[i]));

/** VHYT33IS-INITIAL's yard names (VHYT33IW.SHOP) */
const YARDS: Record<string, string> = { HY: "HAYWARD YARD", CY: "CONCORD YARD", RY: "RICHMOND YARD", DY: "DALY CITY YARD", DPX: "DUBLIN/PLEASANTON",
  PBX: "PITTSBURG/BAYPOINT", MBX: "MILLBRAE STORAGE", SVB: "BERRYESSA STORAGE" };

export function HistoryPage({ kind }: { kind: "cars" | "status" }) {
  const app = useApp();
  const link = useLink();
  const cars = kind === "cars";
  const yard = (link.yrdTrkgYrd ?? "").trim().toUpperCase();
  const start = link.startDate ?? "", end = link.endDate ?? "";
  // VHYT29IS-INITIAL: no from car = the fleet (0300 - 2499); a from car alone = that car
  const fromCar = (link.fromCar ?? "").trim(), toCar = (link.toCar ?? "").trim();
  const range = fromCar ? [fromCar, toCar || fromCar] : ["0300", "2499"];
  const [moves, setMoves] = useState<History<Move> | null>(null);
  const [changes, setChanges] = useState<History<StatusChange> | null>(null);
  const [run] = useState(() => ({ date: today(), time: now() }));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const q = { yard, from: iso(start), to: iso(end), fromCar, toCar };
    // no criteria: the window was not opened from VHYT27I's Display (no list query with empty criteria)
    if (!yard || !start || !end) { app.toast("Open this report from the reports window (VHYT27I): it needs a yard and a date range.", "err"); return; }
    setBusy(true);
    (cars ? fetchCarHistory(q).then(setMoves) : fetchStatusHistory(q).then(setChanges))
      .catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, as the old window loaded as it opened

  const report = cars ? moves : changes;
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      Text2: { value: run.date }, Text3: { value: run.time }, Text1: { value: mdy(start) }, vaTo: { value: mdy(end) },
      Label7: { visible: !!report?.maxRowsReached },
    };
    if (cars) {
      const rows = moves?.rows ?? [];
      Object.assign(w, {
        Text4: { value: moves ? String(rows.length) : "" }, Text5: { value: yard }, Text6: { value: `CAR RANGE: ${range[0]} TO ${range[1]}` },
        VAGen_Container_Details_DATA_ROW: { rows: rows.map((m, i) => [once(rows, i, r => r.car), m.dateMoved, m.timeMoved, m.previousTrack,
          m.previousPosition ? String(m.previousPosition) : "", m.track, String(m.position), m.status, m.orientation, m.reason]), selected: [0] },
      });
    } else {
      const rows = changes?.rows ?? [];
      Object.assign(w, {
        Text4: { value: changes ? `${rows.length} Rows Returned` : "" }, Text5: { value: YARDS[yard] ?? "HAYWARD SHOP" },
        VAGen_Container_Details_DATA_ROW1: { rows: rows.map((s, i) => [once(rows, i, r => r.car), once(rows, i, r => r.car + r.dateChanged) && s.dateChanged,
          s.timeChanged, s.previousStatus, s.newStatus, s.track, s.reason, yard]), selected: [0] },
      });
    }
    return w;
  }, [cars, moves, changes, report, run, start, end, yard, range[0], range[1]]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <BoundScreen code={cars ? "VHYT29I" : "VHYT33I"} widgets={widgets} busy={busy} onPress={w => { if (w === "Push_Button1") app.back(); }} />
  );
}
