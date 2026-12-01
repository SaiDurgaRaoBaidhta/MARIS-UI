/* Vehicle maintenance updates on the clean API (/api/v1/vehicle-maintenance), drawn as the old screens (BoundScreen) with their
 * widgets bound by their EGL names (tools/egl-connections.mjs VHVM08I VHVM10I VHVM19I): car hours after a test (VHVM08I: VHVM1A5,
 * VHVM8A1), consist status (VHVM10I: VHVM10A, VHVM10C) and consist history (VHVM19I: VHYT34A, VHVM19A, VHVM19B). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import {
  addTestHours, carHours, consistHistory, consistHistoryOptions, consistStatus, consistStatusOptions, updateConsistHistory, updateConsistStatus,
  type CarHours, type ConsistStatusOptions, type Row, type Rows,
} from "./updatesApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

/** VHVM08I – Test Hours Update */
export function CarHoursTestPage() {
  const app = useApp();
  const [car, setCar] = useState("");
  const [test, setTest] = useState("");
  const [found, setFound] = useState<CarHours | null>(null);
  const [busy, setBusy] = useState(false);
  const n = /^\d{0,3}$/.test(test.trim()) ? Number(test.trim() || 0) : 0;
  /** VHVM08IS-CLEAR (Clear, and the OK of the Updated / Car Not Found prompts) */
  const clear = () => { setCar(""); setTest(""); setFound(null); };
  /** VHVM08IS-GET-CAR (Search, or leaving the car number): VHVM1A5 */
  const search = async () => {
    if (!car.trim()) return;
    setBusy(true);
    try { setFound(await carHours(car.trim())); }
    catch (e) { setBusy(false); await app.info(text(e), "Information Message"); clear(); }
    finally { setBusy(false); }
  };
  /** VHVM08IS-UPDATE: VHVM8A1 with the hours after the test */
  const update = async () => {
    setBusy(true);
    try { const r = await addTestHours(car.trim(), test.trim()); setBusy(false); await app.info(r.message, "Information Message"); clear(); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  // VHVM08IS-CALC: the values if the fields are adjusted by the test hours
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: car }, Text2: { value: test },
    Text3: { value: found?.location ?? "" }, Text10: { value: found?.whereIsCar ?? "" },
    Text4: { value: found ? str(found.cumulativeHours) : "" }, Text5: { value: found ? str(found.hoursToNextPm) : "" }, Text6: { value: found ? str(found.hoursFromLastPm) : "" },
    Text7: { value: found ? str(found.cumulativeHours) : "" }, Text8: { value: found ? str(found.hoursToNextPm - n) : "" }, Text9: { value: found ? str(found.hoursFromLastPm + n) : "" },
    Push_Button4: { enabled: !!found },   // disabled on opening and Clear, enabled when a car is found (GOT-CAR)
  };
  return (
    <BoundScreen code="VHVM08I" busy={busy} widgets={widgets}
      onChange={(w, v) => { if (w === "Text1") { setCar(String(v)); setFound(null); } if (w === "Text2") setTest(String(v)); }}
      onCommit={w => { if (w === "Text1" && car.trim() && !found) void search(); }}
      onPress={w => {
        if (w === "Push_Button1") return void search();
        if (w === "Push_Button4") return void update();
        if (w === "Push_Button2") return clear();
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

interface Edit { status: string; dateOutsrv: string; dateInsrvIcs: string; timeInsrvIcs: string; noCarsInd: string }
const editOf = (r: Row): Edit => ({ status: str(r.conStat), dateOutsrv: str(r.dateOutsrv), dateInsrvIcs: str(r.dateInsrvIcs), timeInsrvIcs: str(r.timeInsrvIcs), noCarsInd: str(r.noCarsInd) });

/** what VHVM10I and VHVM19I share: a consist range, the table (VHVMxxA), the selected consist's fields and Update */
function useConsists(options: ConsistStatusOptions | null, load: (from: string, to: string) => Promise<Rows>, save: (r: Row, e: Edit) => Promise<{ message: string }>) {
  const app = useApp();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Rows | null>(null);
  const [sel, setSel] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [busy, setBusy] = useState(false);
  const row = sel && rows ? rows.rows[sel - 1] : undefined;
  const retrieve = async () => {
    setBusy(true);
    try { setRows(await load(from.trim(), to.trim())); setSel(0); setEdit(null); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const clear = () => { setSel(0); setEdit(null); };
  const update = async () => {
    if (!row || !edit) return;
    setBusy(true);
    try {
      const r = await save(row, edit);
      setBusy(false);
      await app.info(r.message, "Information Message");
      clear();
      setRows(await load(from.trim(), to.trim()));   // …IS-MOD-DATA lists again
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const fields = (options?.columns ?? []).map(c => c.field);
  const statuses = options?.statuses ?? [];
  const at = Math.max(0, statuses.indexOf((edit?.status ?? "").trim()) + 1);
  const widgets: Record<string, BoundWidget> = {
    Text5: { value: from }, Text6: { value: to },
    VAGen_Container_Details_DATA_ROW1: { rows: (rows?.rows ?? []).map(r => fields.map(f => str(r[f]))), selected: [sel] },
    Text7: { value: str(row?.conNo) }, Text2: { value: str(row?.dashNo) }, Text1: { value: str(row?.conSize) }, Text3: { value: str(row?.dateInsrv) },
    Text4: { value: edit?.dateOutsrv ?? "" }, Text8: { value: edit?.dateInsrvIcs ?? "" }, Text9: { value: edit?.timeInsrvIcs ?? "" }, Text10: { value: edit?.noCarsInd ?? "" },
    "Drop-down_List2": { items: statuses, selected: [at] },
    pbtUpdate: { enabled: !!row },   // ENABLE-UPDATE when a row is selected; off on opening and Clear
  };
  const F: Record<string, keyof Edit> = { Text8: "dateInsrvIcs", Text9: "timeInsrvIcs", Text10: "noCarsInd" };
  const handlers = {
    onChange: (w: string, v: string | boolean) => {
      if (w === "Text5") setFrom(String(v)); if (w === "Text6") setTo(String(v));
      if (F[w] && edit) setEdit({ ...edit, [F[w]]: String(v) });
    },
    onSelect: (w: string, i: number) => {
      if (w === "VAGen_Container_Details_DATA_ROW1") { setSel(i); setEdit(i && rows ? editOf(rows.rows[i - 1]) : null); }
      if (w === "Drop-down_List2" && edit) {
        const status = statuses[i - 1] ?? "";
        // VHVM10IS-OUT-DATE: a consist put OUT without an out-of-service date takes its revenue date
        setEdit({ ...edit, status, dateOutsrv: status === "OUT" && !edit.dateOutsrv.trim() ? str(row?.dateInsrvRev) : str(row?.dateOutsrv) });
      }
    },
    onPress: (w: string) => {
      if (w === "Push_Button1") return void retrieve();
      if (w === "pbtUpdate") return void update();
      if (w === "pbtClear") return clear();
      if (w === "pbtExit") return app.back();
    },
  };
  return { widgets, handlers, busy, rows };
}

function useOptions<T>(f: () => Promise<T>) {
  const app = useApp();
  const [v, setV] = useState<T | null>(null);
  useEffect(() => { f().then(setV).catch(e => app.toast(text(e), "err")); }, [f, app]);
  return v;
}

/** VHVM10I – Consist Table Maintenance */
export function ConsistStatusPage() {
  const options = useOptions(consistStatusOptions);
  const { widgets, handlers, busy, rows } = useConsists(options, consistStatus,
    (r, e) => updateConsistStatus({ conNo: str(r.conNo), dateInsrvRev: str(r.dateInsrvRev), ...e }));
  return <BoundScreen code="VHVM10I" busy={busy} {...handlers} widgets={{ ...widgets,
    Label3: { visible: !!rows?.message } }} />;   // SHOW-MSG: "Max of 182 Rows Reached"
}

/** VHVM19I – Consist History Table Maintenance: the revenue date (VHVM19IS-REV-DATE: VHYT34A) is a criterion */
export function ConsistHistoryPage() {
  const options = useOptions(consistHistoryOptions);
  const [revDate, setRevDate] = useState<string | null>(null);
  const rev = revDate ?? options?.revDate ?? "";
  const { widgets, handlers, busy, rows } = useConsists(options, (from, to) => consistHistory(from, to, rev),
    (r, e) => updateConsistHistory({ conNo: str(r.conNo), dashNo: Number(r.dashNo ?? 0), dateInsrv: str(r.dateInsrv), timeInsrv: str(r.timeInsrv),
      dateInsrvRev: str(r.dateInsrvRev), status: e.status, dateInsrvIcs: e.dateInsrvIcs, timeInsrvIcs: e.timeInsrvIcs, noCarsInd: e.noCarsInd }));
  return <BoundScreen code="VHVM19I" busy={busy} widgets={{ ...widgets, Text11: { value: rev }, Text12: { value: rows?.message ?? "" } }}
    onChange={(w, v) => { if (w === "Text11") setRevDate(String(v)); else handlers.onChange(w, v); }}
    onSelect={handlers.onSelect} onPress={handlers.onPress} />;
}
