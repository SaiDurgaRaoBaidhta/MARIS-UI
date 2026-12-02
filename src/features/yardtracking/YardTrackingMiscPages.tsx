/* Yard tracking pages on the clean API:
 * - ShopActivityPage (old VHYT31I): a yard's shop arrivals / releases for a day, its totals; Print opens the shop
 *   activity report window (VHYT23I, ShopActivityPrintPage).
 * - CarHistoryPrintPage (old VHYT22I, opened by VHSV06I): a car's history report on a printer.
 * - PseudoCorrectionPage (old VHYT52I): the in-service trains of a dispatch location; Retrieve Consist asks for the
 *   selected train's cars back into the pseudo track.
 * - ForceClearPage (old VHYT54I): force clear an in-service train to a location.
 * Each page is the old screen's layout (BoundScreen) with its widgets bound by their EGL names. Messages are the old
 * screens' own, from the middleware. */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { useLink } from "./bound";
import { errText as message } from "@/shared/lib/errors";
import {
  activityList, activityOptions, forceClear, printActivity, printCarHistory, printers, pseudoTrains, retrieveTrain,
  type Activity, type ActivityOptions, type Printer, type Trains,
} from "./miscApi";

const SUBMITTED = "The report is sumitted, please go to your local printer to pick up your report";

/** a print window's printers (WS70A01, VHYT01IS-INIT-X) as its cntPrinterdet rows, and its Hard Copy */
function usePrinters() {
  const app = useApp();
  const [list, setList] = useState<Printer[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { printers().then(setList).catch(e => app.toast(message(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const print = async (run: (printer: number) => Promise<unknown>) => {
    const p = list[sel - 1]; if (!p) return;
    setBusy(true);
    try { await run(p.index); setSel(0); await app.info(SUBMITTED, "Information Message"); } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  return { rows: list.map(p => [p.description, p.name]), sel, setSel, busy, print };
}

/* what the shop activity list keeps while its print window is open */
const kept31: { yard: string; date: string; data: Activity | null; child: boolean } = { yard: "", date: "", data: null, child: false };

/** old VHYT31I – SHOP ACTIVITY: the yards (VHYT31A), List (VHYT31B) the day's cars and totals, Print (VHYT23I) */
export function ShopActivityPage() {
  const app = useApp();
  const link = useLink();
  const [back] = useState(() => kept31.child && !!kept31.data);   // back from VHYT23I
  const [options, setOptions] = useState<ActivityOptions | null>(null);
  const [yard, setYard] = useState(back ? kept31.yard : "");
  const [date, setDate] = useState(back ? kept31.date : "");
  const [data, setData] = useState<Activity | null>(back ? kept31.data : null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept31, { yard, date, data }); }, [yard, date, data]);
  useEffect(() => {
    kept31.child = false;
    activityOptions(link.yrdTrkgYrd ?? "").then(o => { setOptions(o); if (!back) { setYard(o.yard); setDate(o.date); } if (o.message.trim()) app.toast(o.message.trim()); })
      .catch(e => app.toast(message(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const list = async () => {
    setBusy(true);
    try { setData(await activityList(yard, date)); } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  const yards = options?.yards ?? [];
  const t = data?.totals;
  const n = (v: number | undefined) => (v === undefined ? "" : String(v));
  const widgets: Record<string, BoundWidget> = {
    "Drop-down_List1": { items: yards.map(y => `${y.code} ${y.name}`.trim()), selected: [Math.max(0, yards.findIndex(y => y.code === yard) + 1)] },
    Text6: { value: date }, Text1: { value: data?.message ?? "" },
    Text4: { value: n(t?.arrivals) }, Text2: { value: n(t?.releases) }, Text5: { value: n(t?.departures) }, Text41: { value: n(t?.production) },
    Text51: { value: n(t?.productionGainLoss) }, Text21: { value: n(t?.availabilityGainLoss) }, Text7: { value: n(t?.available0400) },
    Text31: { value: n(t?.remaining) }, Text3: { value: n(t?.remaining3) },
    "VAGen_Container_Details_DATA-ROW": { rows: (data?.cars ?? []).map(c => [c.car, c.availabilityDate, c.availabilityTime, c.status, c.track,
      c.position ? String(c.position) : "", c.inShopDate, c.inShopTime, c.outShopDate, c.outShopTime, c.moveReason]), selected: [0] },
    pbList: { enabled: !!yard }, pbClear: { enabled: !!data }, pbPrint: { enabled: !!data?.printable },
  };
  return (
    <BoundScreen code="VHYT31I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text6") setDate(String(v)); }}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setYard(yards[i - 1]?.code ?? ""); }}
      onPress={w => {
        if (w === "pbList") return void list();
        if (w === "pbClear") { setData(null); setDate(options?.date ?? ""); return; }
        if (w === "pbPrint") { kept31.child = true; return app.open({ kind: "screen", key: "egl:VHYT23I", label: "Shop Activity Report", params: { yrdTrkgYrd: yard, reportDate: data?.date ?? date } }); }
        if (w === "Push_Button1") return app.back();
      }} />
  );
}

/** old VHYT23I – Shop Activity Report: the printers, Hard Copy (VHYT23A) for the activity window's yard and date */
export function ShopActivityPrintPage() {
  const app = useApp();
  const link = useLink();
  const p = usePrinters();
  const widgets: Record<string, BoundWidget> = { cntPrinterdet: { rows: p.rows, selected: [p.sel] }, Push_Button21: { enabled: p.sel > 0 } };
  return (
    <BoundScreen code="VHYT23I" widgets={widgets} busy={p.busy}
      onSelect={(w, i) => { if (w === "cntPrinterdet") p.setSel(i); }}
      onPress={w => {
        if (w === "Push_Button21") return void p.print(n => printActivity(link.yrdTrkgYrd ?? "", link.reportDate ?? "", n));
        if (w === "Push_Button11") { p.setSel(0); return app.back(); }
      }} />
  );
}

/** old VHYT22I – Yard Tracking SVHV Report (opened by VHSV06I): a car's history on a printer (VHYT22A) */
export function CarHistoryPrintPage() {
  const app = useApp();
  const link = useLink();
  const p = usePrinters();
  const [car, setCar] = useState(link.carNo ?? "");
  const widgets: Record<string, BoundWidget> = {
    // the car comes from the car status window (VHSV06I); opened on its own, it can be typed
    Text1: { value: link.yrdTrkgYrd ?? "" }, Text11: { value: car, ...(link.carNo ? {} : { enabled: true }) },
    cntPrinterdet: { rows: p.rows, selected: [p.sel] }, Push_Button211: { enabled: p.sel > 0 && !!car },
  };
  return (
    <BoundScreen code="VHYT22I" widgets={widgets} busy={p.busy}
      onChange={(w, v) => { if (w === "Text11" && !link.carNo) setCar(String(v).toUpperCase()); }}
      onSelect={(w, i) => { if (w === "cntPrinterdet") p.setSel(i); }}
      onPress={w => {
        if (w === "Push_Button211") return void p.print(n => printCarHistory(car, n));
        if (w === "Push_Button111") { p.setSel(0); return app.back(); }
      }} />
  );
}

/** old VHYT52I – Pseudo Correction: the in-service trains of a dispatch location (VHYT52A), Retrieve Consist (VHYT52B) */
export function PseudoCorrectionPage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "";
  // opened from the Trouble Desk menu (VH001I) it carries no yard: the old menu passes WHICH-GUI = "VH001I", which is what lets the dispatch
  // location be chosen (ENABLE-YRD: drop-down and List). Without it the backend takes the screen as opened from a yard and hides List.
  const whichGui = link.whichGui ?? (yard ? "" : "VH001I");
  const [data, setData] = useState<Trains | null>(null);
  const [location, setLocation] = useState("");
  const [row, setRow] = useState(0);
  const [busy, setBusy] = useState(false);
  const load = async (loc = "") => {
    setBusy(true); setRow(0);
    try { const t = await pseudoTrains(yard, whichGui, loc); setData(t); if (t.message.trim()) app.toast(t.message.trim()); } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);    // eslint-disable-line react-hooks/exhaustive-deps
  const retrieve = async () => {
    setBusy(true);
    try { const r = await retrieveTrain(yard, whichGui, location, row); setRow(0); if (r.message.trim()) app.toast(r.message.trim()); } catch (e) { app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    VAGen_Container_Details1: { rows: (data?.trains ?? []).map(t => [t.consist, ...Array.from({ length: 10 }, (_, k) => t.cars[k] ?? "")]), selected: [row] },
    "Drop-down_List1": { value: location, enabled: !!data?.yardChoosable },
    Push_Button2: { visible: !!data?.yardChoosable, enabled: !!location },
    Push_Button21: { enabled: row > 0 },
  };
  return (
    <BoundScreen code="VHYT52I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Drop-down_List1") setLocation(String(v).trim()); }}
      onSelect={(w, i) => { if (w === "VAGen_Container_Details1") setRow(i); }}
      onPress={w => {
        if (w === "Push_Button2") return void load(location);
        if (w === "Push_Button1") return void load(location);
        if (w === "Push_Button21") return void retrieve();
        if (w === "Push_Button11") { setRow(0); return app.back(); }
      }} />
  );
}

/** old VHYT54I – Force Clear: an in-service train to a location (VHYT54A, VHYT54B, VHYT54C) */
export function ForceClearPage() {
  const app = useApp();
  const [train, setTrain] = useState("");
  const [location, setLocation] = useState("");
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState(false);                                // the old Text2 losingFocus -> Push_Button1.enable
  const [busy, setBusy] = useState(false);
  const clear = async () => {
    setBusy(true);
    try { setMsg((await forceClear(train, location)).message); setReady(false); }   // VHYT54A's MESG1 in the status line (Text3)
    catch (e) { setMsg(message(e)); app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = { Text1: { value: train }, Text2: { value: location }, Text3: { value: msg }, Push_Button1: { enabled: ready && !!location } };
  return (
    <BoundScreen code="VHYT54I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setTrain(String(v).toUpperCase()); if (w === "Text2") setLocation(String(v).toUpperCase()); }}
      onCommit={w => { if (w === "Text2") setReady(true); }}
      onPress={w => {
        if (w === "Push_Button1") return void clear();
        if (w === "Push_Button2") { setTrain(""); setLocation(""); setMsg(""); setReady(false); return; }
        if (w === "Push_Button3") { setTrain(""); setLocation(""); return app.back(); }
      }} />
  );
}
