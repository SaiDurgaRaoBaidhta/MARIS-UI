/* MRS messages received on the clean API (/api/v1/tables-2), drawn as the old screens: VHCCS04I (criteria and list),
 * VHCCS05I (a message's detail and Update), VHCCS06I (its cars), VHCCS07I (its errors) and Vhccs18i (hard copy). Each page is
 * the old screen's layout (BoundScreen) with its widgets bound by their EGL names, as the old VHCCSxxIConnections bound them
 * (tools/egl-connections.mjs VHCCS04I …). Child screens open as pages over the list, as the old windows did; closing one
 * lists again (the old closedWidget -> VHCCS04I_LIST). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  deleteCar, deleteError, fetchCars, fetchErrors, fetchOptions, fetchPrintOptions, listMessages, printMessages, saveCar, saveError, saveMessage,
  type Car, type Criteria, type Listing, type Message, type MessageError, type Options, type PrintOptions,
} from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const str = (v: unknown) => v == null ? "" : typeof v === "object" ? "" : String(v);
/** a drop-down's entry (1-based) for a value; 0 = none */
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
const pick = (items: string[], i: number) => i > 0 ? (items[i - 1] ?? "").trim() : "";

/** VHCCS04I's table: its columns' record attributes, in the old screen's order */
const LIST_COLS = ["tsMsgRcvd", "msgTranCd", "processedByCntrl", "msgProcessedCd", "iCurrLoc", "iCurrYrd", "scanner", "iConTo", "iConNo", "iSize", "iCars",
  "iTrainDir", "msgRejectCd", "msgVers", "msgData", "msgLength", "conCurrLoc", "conCurrYrd", "conNoTo", "conNo", "dateTrans", "timeTrans", "msgSeqNo", "dashNo",
  "originLoc", "originLocIcs", "originTrkId", "destLoc", "destLocIcs", "destTrkId", "conSize", "dateCreate", "timeCreate", "conCurrTrkId", "inZoneFlag",
  "dateIcsCreate", "timeIcsCreate", "dateMsgCmplt", "timeMsgCmplt", "termMsgCmplt", "userGrpMsgCmplt", "funcMsgCmplt", "dateInsrvRev", "currConNo",
  "noCarsInd", "pseudoCmpltCd", "dateLastUpd", "timeLastUpd", "termLastUpd"];

/* what the list shows, kept while a child screen is open over it */
const EMPTY: Criteria = { fromDate: "", fromTime: "", toTime: "", tranCode: "", conNo: "", yard: "", location: "", scanner: "", processed: "" };
const kept: { c: Criteria; listing: Listing | null; sel: number; listed: boolean } = { c: EMPTY, listing: null, sel: 0, listed: false };
let optionsOnce: Promise<Options> | null = null;
const options = () => optionsOnce ??= fetchOptions().catch(e => { optionsOnce = null; throw e; });

/** VHCCS04I – MRS Messages Received */
export function MessagesPage() {
  const app = useApp();
  const [o, setO] = useState<Options | null>(null);
  const [c, setC] = useState<Criteria>(kept.c);
  const [listing, setListing] = useState<Listing | null>(kept.listing);
  const [sel, setSel] = useState(kept.sel);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { c, listing, sel }); }, [c, listing, sel]);

  const list = async (crit = c) => {
    setBusy(true);
    try { const l = await listMessages(crit); setListing(l); setSel(0); kept.listed = true; if (l.message) app.toast(l.message); }
    catch (e) { app.toast(text(e), "err"); setListing(null); }
    finally { setBusy(false); }
  };
  // opening: the lists and the proposed date / times (VHCCS04I_INIT); back from a child screen: list again
  useEffect(() => {
    options().then(x => { setO(x); if (!kept.c.fromDate) setC(v => ({ ...v, fromDate: x.fromDate, fromTime: x.fromTime, toTime: x.toTime })); x.warnings.forEach(w => app.toast(w)); })
      .catch(e => app.toast(text(e), "err"));
    if (kept.listed) void list(kept.c);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const yards = o?.yards ?? [], codes = o?.tranCodes ?? [], locs = o?.locations ?? [], scans = (o?.scanners ?? []).map(s => s.id), procs = o?.processedCodes ?? [];
  const rows = listing?.messages ?? [];
  const chosen = sel ? rows[sel - 1] : undefined;
  const win = { ts: chosen ? str(chosen.tsMsgRcvd) : "", from: listing?.compareFrom ?? "", to: listing?.compareTo ?? "" };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text2: { value: c.fromDate }, Text3: { value: c.fromTime }, Text4: { value: c.toTime }, Text6: { value: c.conNo },
    Text5: { value: listing ? String(listing.toBeProcessed) : "" }, Text7: { value: listing ? String(listing.threshold) : "" },
    "Drop-down_List1": { items: yards, selected: [at(yards, c.yard)] },
    "Drop-down_List2": { items: codes, selected: [at(codes, c.tranCode)] },
    "Drop-down_List3": { items: locs, selected: [at(locs, c.location)] },
    "Drop-down_List4": { items: scans, selected: [at(scans, c.scanner)] },
    "Drop-down_List5": { items: procs, selected: [at(procs, c.processed)] },
    VAGen_Container_Details1: { rows: rows.map(m => LIST_COLS.map(k => str(m[k]))), selected: [sel] },
    // Delete: MARIS's VHCCS4B has no clean API (the old screen sent no time stamp to it); it stays off
    Push_Button3: { enabled: false },
    Push_Button1: { enabled: !!chosen }, Push_Button2: { enabled: !!chosen },
  }), [c, listing, sel, yards, codes, locs, scans, procs, rows, chosen]);

  const field: Record<string, keyof Criteria> = { Text2: "fromDate", Text3: "fromTime", Text4: "toTime", Text6: "conNo" };
  const lists: Record<string, [keyof Criteria, string[]]> = { "Drop-down_List1": ["yard", yards], "Drop-down_List2": ["tranCode", codes], "Drop-down_List3": ["location", locs],
    "Drop-down_List4": ["scanner", scans], "Drop-down_List5": ["processed", procs] };
  const open = (key: string, label: string, params: Record<string, unknown>) => app.open({ kind: "screen", key, label, params });
  return (
    <BoundScreen code="VHCCS04I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (field[w]) setC(x => ({ ...x, [field[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "VAGen_Container_Details1") setSel(i); else if (lists[w]) setC(x => ({ ...x, [lists[w][0]]: pick(lists[w][1], i) })); }}
      onPress={w => {
        if (w === "Push_Button8") return void list();
        if (w === "Push_Button5") { setC({ ...EMPTY, fromDate: o?.fromDate ?? "", fromTime: o?.fromTime ?? "", toTime: o?.toTime ?? "" }); setListing(null); setSel(0); kept.listed = false; return; }
        if (w === "Push_Button1" && chosen) return open("egl:VHCCS05I", "Message Detail", { message: chosen, update: true });
        if (w === "Push_Button2" && chosen) return open("egl:VHCCS05I", "Message Detail", { message: chosen, update: false });
        if (w === "Push_Button6") return open("egl:VHCCS06I", "Messages Received Cars", { win });
        if (w === "Push_Button7") return open("egl:VHCCS07I", "Msgs Rcv Errors", { win });
        if (w === "Push_Button9") return open("egl:Vhccs18i", "Messages Received Hard Copy", { c });
        if (w === "Push_Button4") return app.back();
      }} />
  );
}

/** VHCCS05I – one message: every field of MRS_MSGS_RCV, Update saves it (VHCCS5C) */
export function MessageDetailPage() {
  const app = useApp();
  const { message } = usePageParams<{ message: Message; update: boolean }>();
  const [m, setM] = useState<Message>(message ?? {});
  const [o, setO] = useState<Options | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { options().then(setO).catch(() => { /* lists only */ }); }, []);
  const yards = o?.yards ?? [], scans = (o?.scanners ?? []).map(s => s.id);
  const cars = str(m.iCars).padEnd(50);
  /** Text… -> record attribute, as VHCCS05IConnections binds them to VHCCS05A_ADDUPDT */
  const F: Record<string, string> = { Text1: "tsMsgRcvd", Text28: "dateIcsCreate", Text29: "timeIcsCreate", Text3: "msgRejectCd", Text6: "dateTrans", Text7: "timeTrans",
    Text30: "dateMsgCmplt", Text31: "timeMsgCmplt", Text20: "dateCreate", Text21: "timeCreate", Text35: "dateInsrvRev", Text34: "funcMsgCmplt", Text22: "msgProcessedCd",
    Text9: "conNo", Text11: "conNoTo", Text19: "conSize", Text27: "inZoneFlag", Text26: "iTrainDir", Text23: "conCurrLoc", Text24: "conCurrLocIcs", Text25: "conCurrTrkId",
    Text33: "userGrpMsgCmplt", Text32: "termMsgCmplt", Text2: "processedByCntrl", Text10: "dashNo", Text12: "dashNoTo", Text8: "msgSeqNo", Text4: "msgVers", Text5: "msgTranCd",
    Text13: "originLoc", Text15: "originTrkId", Text14: "originLocIcs", Text16: "destLoc", Text17: "destLocIcs", Text18: "destTrkId", Text38: "iSize", Text39: "iCurrLoc",
    Text40: "iCurrYrd", Text41: "iConTo", Text42: "iConNo", Text44: "noCarsInd", Text45: "currConNo", Text46: "pseudoCmpltCd", Text47: "dateLastUpd", Text48: "termLastUpd",
    Text49: "timeLastUpd", Text36: "msgLength", "Multi-line_Edit1": "msgData" };
  const CARS = ["Text43", "Text50", "Text51", "Text52", "Text53", "Text54", "Text55", "Text56", "Text57", "Text58"];   // I-CARS: ten cars of five places
  const widgets: Record<string, BoundWidget> = {
    ...Object.fromEntries(Object.entries(F).map(([w, k]) => [w, { value: str(m[k]) }])),
    ...Object.fromEntries(CARS.map((w, i) => [w, { value: cars.slice(5 * i, 5 * i + 4).trim() }])),
    "Drop-down_List1": { items: yards, selected: [at(yards, str(m.conCurrYrd))] },
    "Drop-down_List2": { items: scans, selected: [at(scans, str(m.scanner ?? m.scannerId))] },
  };
  const save = async () => {
    setBusy(true);
    try { const r = await saveMessage(m); app.toast(r.message, r.ok ? "ok" : "err"); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHCCS05I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setM(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setM(x => ({ ...x, conCurrYrd: pick(yards, i) })); if (w === "Drop-down_List2") setM(x => ({ ...x, scanner: pick(scans, i) })); }}
      onPress={w => {
        if (w === "Push_Button1") return void save();
        if (w === "Push_Button2") return setM(message ?? {});
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

type Win = { ts?: string; from?: string; to?: string };

/** VHCCS06I – the cars of the messages listed: change one (VHCCS6C) or delete it (VHCCS6D) */
export function MessageCarsPage() {
  const app = useApp();
  const { win = {} } = usePageParams<{ win: Win }>();
  const [cars, setCars] = useState<Car[]>([]);
  const [orients, setOrients] = useState<string[]>([]);
  const [sel, setSel] = useState(0);
  const [car, setCar] = useState<Car | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => fetchCars(win).then(r => { setCars(r.cars); setOrients(r.orientations); setSel(0); setCar(null); }).catch(e => app.toast(text(e), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (f: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(true);
    try { const r = await f(); app.toast(r.message, r.ok ? "ok" : "err"); if (r.ok) await load(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const F: Record<string, keyof Car> = { Text2: "timestamp", Text3: "carNo", Text4: "dashNo", Text5: "carOrder", Text6: "orientationDirection", Text7: "conNo", Text8: "dateInService" };
  const widgets: Record<string, BoundWidget> = {
    VAGen_Container_Details1: { rows: cars.map(x => [x.timestamp, x.carNo, String(x.dashNo), x.orientation, String(x.carOrder), x.orientationDirection, x.conNo, x.dateInService]), selected: [sel] },
    ...Object.fromEntries(Object.entries(F).map(([w, k]) => [w, { value: car ? str(car[k]) : "" }])),
    "Drop-down_List1": { items: orients, selected: [car ? at(orients, car.orientation) : 0] },
    Push_Button4: { enabled: !!car }, Push_Button5: { enabled: !!car },
  };
  return (
    <BoundScreen code="VHCCS06I" widgets={widgets} busy={busy}
      onChange={(w, v) => { const k = F[w]; if (k && car) setCar({ ...car, [k]: k === "carOrder" || k === "dashNo" ? Number(v) || 0 : String(v) }); }}
      onSelect={(w, i) => {
        if (w === "VAGen_Container_Details1") { setSel(i); setCar(i ? { ...cars[i - 1] } : null); }
        if (w === "Drop-down_List1" && car) setCar({ ...car, orientation: pick(orients, i) });
      }}
      onPress={w => {
        if (w === "Push_Button4" && car) return void run(() => saveCar(car));
        if (w === "Push_Button5" && car) return void app.confirm("Are you sure?").then(ok => { if (ok) void run(() => deleteCar(car)); });
        if (w === "Push_Button3") { setSel(0); setCar(null); return; }
        if (w === "Push_Button6") return app.open({ kind: "screen", key: "egl:VHCCS07I", label: "Msgs Rcv Errors", params: { win } });
        if (w === "Push_Button2") return app.back();
      }} />
  );
}

/** VHCCS07I – the errors of the messages listed: change one (VHCCS7C) or delete it (VHCCS7D) */
export function MessageErrorsPage() {
  const app = useApp();
  const { win = {} } = usePageParams<{ win: Win }>();
  const [errors, setErrors] = useState<MessageError[]>([]);
  const [sel, setSel] = useState(0);
  const [err, setErr] = useState<MessageError | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => fetchErrors(win).then(r => { setErrors(r); setSel(0); setErr(null); }).catch(e => app.toast(text(e), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (f: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(true);
    try { const r = await f(); app.toast(r.message, r.ok ? "ok" : "err"); if (r.ok) await load(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const F: Record<string, keyof MessageError> = { Text1: "timestamp", Text2: "count", Text3: "function", Text4: "type", Text5: "fieldName", Text6: "description" };
  const widgets: Record<string, BoundWidget> = {
    VAGen_Container_Details1: { rows: errors.map(x => [x.timestamp, String(x.count), x.function, x.type, x.fieldName, x.description]), selected: [sel] },
    ...Object.fromEntries(Object.entries(F).map(([w, k]) => [w, { value: err ? str(err[k]) : "" }])),
    Push_Button2: { enabled: !!err }, Push_Button3: { enabled: !!err },
  };
  return (
    <BoundScreen code="VHCCS07I" widgets={widgets} busy={busy}
      onChange={(w, v) => { const k = F[w]; if (k && err) setErr({ ...err, [k]: k === "count" ? Number(v) || 0 : String(v) }); }}
      onSelect={(w, i) => { if (w === "VAGen_Container_Details1") { setSel(i); setErr(i ? { ...errors[i - 1] } : null); } }}
      onPress={w => {
        if (w === "Push_Button2" && err) return void run(() => saveError(err));
        if (w === "Push_Button3" && err) return void app.confirm("Are you sure?").then(ok => { if (ok) void run(() => deleteError(err)); });
        if (w === "Push_Button4") { setSel(0); setErr(null); return; }
        if (w === "Push_Button5") return app.back();
      }} />
  );
}

/** Vhccs18i – hard copy of the messages for the criteria of the list (VHCCSHA) */
export function MessagesPrintPage() {
  const app = useApp();
  const { c: from = EMPTY } = usePageParams<{ c: Criteria }>();
  const [c, setC] = useState<Criteria>(from);
  const [o, setO] = useState<PrintOptions | null>(null);
  const [printer, setPrinter] = useState(0);
  const [sort, setSort] = useState(1);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchPrintOptions().then(setO).catch(e => app.toast(text(e), "err")); }, [app]);
  const codes = o?.tranCodes ?? [], yards = o?.yards ?? [], locs = o?.locations ?? [], scans = o?.scanners ?? [], procs = o?.processedCodes ?? [];
  const lists: Record<string, [keyof Criteria, string[]]> = { "Drop-down_List1": ["tranCode", codes], "Drop-down_List2": ["yard", yards], "Drop-down_List3": ["location", locs],
    "Drop-down_List4": ["scanner", scans], "Drop-down_List5": ["processed", procs] };
  const field: Record<string, keyof Criteria> = { Text1: "fromDate", Text2: "fromTime", Text3: "toTime", Text4: "conNo" };
  const widgets: Record<string, BoundWidget> = {
    ...Object.fromEntries(Object.entries(field).map(([w, k]) => [w, { value: c[k] }])),
    ...Object.fromEntries(Object.entries(lists).map(([w, [k, items]]) => [w, { items, selected: [at(items, c[k])] }])),
    VAGen_Container_Details1: { rows: (o?.printers ?? []).map(p => [p.name, p.vtam]), selected: [printer] },
    Radio_Button_Set1: { items: o?.sorts, selected: [sort] },
    Push_Button1: { enabled: printer > 0 },
  };
  const print = async () => {
    const p = o?.printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      await printMessages({ printer: p.vtam, fromDate: c.fromDate, fromTime: c.fromTime, toTime: c.toTime, tranCode: c.tranCode, conNo: c.conNo, yard: c.yard,
        location: c.location, scanner: c.scanner, sort });
      await app.info("Job is submitted, please go to your printer and pick up your report", "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="Vhccs18i" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (field[w]) setC(x => ({ ...x, [field[w]]: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "VAGen_Container_Details1") setPrinter(i);
        else if (w === "Radio_Button_Set1") setSort(i);
        else if (lists[w]) setC(x => ({ ...x, [lists[w][0]]: pick(lists[w][1], i) }));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void print();
        if (w === "Push_Button3") { setC(EMPTY); setPrinter(0); return; }
        if (w === "Push_Button2") return app.back();
      }} />
  );
}
