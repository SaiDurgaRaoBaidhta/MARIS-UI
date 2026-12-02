/* Component serials on the clean API (/api/v1/tables-3), drawn as the old screens (BoundScreen) with their widgets bound by
 * their EGL names (tools/egl-connections.mjs VHCF49I VHCF50I VHCF51I VHCF52I):
 *   VHCF49I – the list: Drop-down_List1 = stock (VHCF49B -> /options), Text1 = serial, Text3 = car; List runs VHCCS49I_LIST
 *     (VHCF49E, VHCF49A -> /component-serials). View Details / Update open VHCF50I for the row picked, Serial No Hrs / Serial Geo
 *     Data open VHCF51I / VHCF52I for it (no row: every serial, as SERIAL-NO-HRS / SERIAL-GEO-DAT did). Closing one lists again.
 *   VHCF50I – the row's detail (VHCF50IS_INIT lists + VHCF50IS_SELECT -> /component-serials/form); in VIEW every field is off,
 *     in UPDATE all but Stock No / Cmpnt Ser No / the audit fields are on; Update runs VHCF50IS_SAVE (VHCF50D, VHCF50A ->
 *     /component-serials/update), Refresh shows the row again.
 *   VHCF51I – serial hours (VHCF51A -> /serial-hours); picking a row fills Text2..Text6; Update (VHCF51B) lists again.
 *   VHCF52I – serial geo data (VHCF52C, VHCF52A -> /serial-geo-data); picking a row fills Text2..Text11 and the location;
 *     Update (VHCF52B) lists again. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { fetchForm, fetchGeo, fetchHours, fetchOptions, fetchSerials, saveGeo, saveHours, saveSerial, type Choice, type Form, type Row, type Stock } from "./api";
import { errText as text } from "@/shared/lib/errors";
import { at } from "@/shared/lib/lists";
import { scalarText as str } from "@/shared/lib/values";
import { bindFields } from "@/shared/lib/bind";


/** VHCF49I's table: its columns' record attributes, in the old order */
const LIST_COLS = ["stockNo", "cmpntSerialNo", "carNo", "carNoPrev", "posnCd", "serialStat", "cmpntEquipType", "configStat", "cmpntTrackingCd", "serialConfigdInd",
  "parentStockNo", "parentSerialNo", "parentPosnCd", "parentEquipType", "dateAxle", "dateInstalled", "dateLastRemoved", "lastRemovedBy", "dateBuyRebuilt", "posnCd",
  "emplNo", "homeYrd", "shopLoc", "dateHubCoupRepl", "secCmpntStat", "cmpntFailureCd", "jobNo", "subJobDocNo", "armatureNo", "dateCmpntEvaluat", "dateCmpntRepr",
  "dateLastUpd", "prevTrkSerialNo", "prevTrkPosCd", "prevTrkStockNo", "prevAxlSerialNo", "prevAxlePosCd", "dateTrkRemove", "timeTrkRemove", "truckStat",
  "timeLastUpd", "termLastUpd", "dateMaintUpd", "timeMaintUpd", "termMaintUpd"];

/* what the list shows, kept while a child window is open over it */
const kept = { stock: "", serial: "", car: "", rows: null as Row[] | null, listed: false };

/** VHCF49I – MRS_Serial_No */
export function ComponentSerialsPage() {
  const app = useApp();
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [c, setC] = useState({ stock: kept.stock, serial: kept.serial, car: kept.car });
  const [rows, setRows] = useState<Row[] | null>(kept.rows);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, c, { rows }); }, [c, rows]);

  const list = async (crit = c) => {
    setBusy(true);
    try { const r = await fetchSerials(crit.car.trim(), crit.stock, crit.serial.trim()); setRows(r.rows); setSel(0); kept.listed = true; if (r.message) app.toast(r.message); }
    catch (e) { setRows(null); setSel(0); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  // opening: the stock list (VHCCS49I_INIT); back from a child window: list again (closedWidget -> VHCCS49I_LIST)
  useEffect(() => {
    fetchOptions().then(o => { setStocks(o.stocks.filter(s => ![s.stock, s.text].some(x => x.trim().toUpperCase() === "ALL"))); /* the page adds its own ALL: the backend's would show twice */ if (o.warning) app.toast(o.warning, "err"); }).catch(e => app.toast(text(e), "err"));
    if (kept.listed) void list(kept);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => ["ALL", ...stocks.map(s => s.text)], [stocks]);
  const stockIdx = c.stock ? stocks.findIndex(s => s.stock === c.stock) + 2 : 1;
  const row = sel && rows ? rows[sel - 1] : undefined;
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items, selected: [Math.max(1, stockIdx)] },
    Text1: { value: c.serial }, Text3: { value: c.car },
    VAGen_Container_Details1: { rows: (rows ?? []).map(r => LIST_COLS.map(k => str(r[k]))), selected: [sel] },
    // Delete: VHCF49D has no clean API; it stays off
    Push_Button71: { enabled: false },
    // only Update (and Delete) start off, until a row is picked; View Details, Serial No Hrs and Serial Geo Data stay on (View Details asks for a row; the other two open with no row as before)
    Push_Button31: { enabled: !!row },
  }), [items, stockIdx, c, rows, sel, row]);
  const open = (key: string, label: string, params: Record<string, unknown>) => app.open({ kind: "screen", key, label, params });
  const range = { stock: str(row?.stockNo), serial: str(row?.cmpntSerialNo) };
  return (
    <BoundScreen code="VHCF49I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setC(x => ({ ...x, serial: String(v) })); if (w === "Text3") setC(x => ({ ...x, car: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "VAGen_Container_Details1") setSel(i);
        if (w === "Drop-down_List1") setC(x => ({ ...x, stock: i > 1 ? stocks[i - 2]?.stock ?? "" : "" }));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void list();
        if (w === "Push_Button2") { setC({ stock: "", serial: "", car: "" }); setRows(null); setSel(0); kept.listed = false; return; }
        if ((w === "Push_Button41" || w === "Push_Button31") && !row) return app.toast("PLEASE SELECT AN ROW", "err");
        if (w === "Push_Button41") return open("egl:VHCF50I", "Serial No Detail", { row, update: false });
        if (w === "Push_Button31") return open("egl:VHCF50I", "Serial No Detail", { row, update: true });
        if (w === "Push_Button51") return open("egl:VHCF51I", "Serial No Hrs", range);
        if (w === "Push_Button61") return open("egl:VHCF52I", "Serial Geo Data", range);
        // the old Print button was wired to VHCF36I, a screen that was never migrated (Filtered Artifacts: the connection is removed), so it opened nothing:
        // opening an error page for it is no better, so say so and stay on the list
        if (w === "Push_Button3") return app.toast("Print is not available: its report screen (VHCF36I) was never migrated.", "err");
        if (w === "Push_Button81") { kept.listed = false; return app.back(); }
      }} />
  );
}

/** VHCF50I's fields: widget -> record attribute */
const DETAIL: Record<string, string> = {
  Text1: "stockNo", Text2: "carNo", Text3: "carNoPrev", Text5: "cmpntSerialNo", Text14: "dateLastRemoved", Text15: "emplNo", Text16: "lastRemovedBy",
  Text19: "parentSerialNo", Text28: "dateLastUpd", Text29: "timeLastUpd", Text30: "termLastUpd", Text31: "dateMaintUpd", Text32: "timeMaintUpd", Text33: "termMaintUpd",
  Text7: "dateBuyRebuilt", Text8: "dateAxle", Text9: "dateInstalled", Text4: "dateHubCoupRepl", Text6: "secCmpntStat", Text10: "cmpntFailureCd", Text13: "jobNo",
  Text17: "subJobDocNo", Text11: "armatureNo", Text12: "dateCmpntEvaluat", Text18: "dateCmpntRepr", Text201: "prevTrkSerialNo", Text21: "prevTrkPosCd",
  Text22: "prevTrkStockNo", Text23: "prevAxlSerialNo", Text24: "prevAxlePosCd", Text26: "dateTrkRemove", Text25: "timeTrkRemove", Text20: "truckStat",
};
/** VHCF50I's drop-downs: widget -> [record attribute, the program whose rows it lists] */
const DROPS: Record<string, [string, string]> = {
  "Drop-down_List1": ["homeYrd", "VHCF50B"], "Drop-down_List2": ["shopLoc", "VHCF50C"], "Drop-down_List4": ["configStat", "VHCF50E"],
  "Drop-down_List5": ["serialStat", "VHCF50F"], "Drop-down_List6": ["cmpntEquipType", "VHCF50G"], "Drop-down_List7": ["parentEquipType", "VHCF50H"],
  "Drop-down_List8": ["posnCd", "VHCF50J"], "Drop-down_List9": ["parentPosnCd", "VHCF50K"], "Drop-down_List10": ["cmpntTrackingCd", "VHCF50L"],
  "Drop-down_List11": ["parentStockNo", "VHCF50M"],
};
/** the widgets ENABLE-SAVE / DISABLE-SAVE turn on and off (all but the keys and the audit fields) */
const SAVE_WIDGETS = ["Text2", "Text3", "Text14", "Text15", "Text16", "Text19", "Text7", "Text8", "Text9", "Text4", "Text6", "Text10", "Text13", "Text17", "Text11",
  "Text12", "Text18", "Text201", "Text21", "Text22", "Text23", "Text24", "Text26", "Text25", "Text20", "mleNarrative", "Drop-down_List3", ...Object.keys(DROPS)];
const CONFIG_IND = ["N", "Y"];

/** a drop-down's entries: the program's rows, with the row's own value first when the list lacks it */
function choices(list: Choice[], v: string): { items: string[]; codes: string[] } {
  const codes = list.map(x => x.code), items = list.map(x => x.text || x.code);
  if (v.trim() && !codes.some(x => x.trim() === v.trim())) return { items: [v, ...items], codes: [v, ...codes] };
  return { items, codes };
}

/** VHCF50I – MRS_Serial_No - Detail view */
export function SerialDetailPage() {
  const app = useApp();
  const { row = {}, update = false } = usePageParams<{ row: Row; update: boolean }>();
  const [f, setF] = useState<Form | null>(null);
  const [form, setForm] = useState<Row>({});
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => fetchForm(row).then(x => { setF(x); setForm(x.form); setComments(x.comments); x.warnings.forEach(w => app.toast(w, "err")); })
    .catch(e => app.toast(text(e), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const drops = useMemo(() => Object.fromEntries(Object.entries(DROPS).map(([w, [k, p]]) => [w, choices(f?.lists[p] ?? [], str(form[k]))])), [f, form]);
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const out: Record<string, BoundWidget> = {
      ...bindFields(DETAIL, k => ({ value: str(form[k]) })),
      ...Object.fromEntries(Object.entries(DROPS).map(([w, [k]]) => [w, { items: drops[w].items, selected: [at(drops[w].codes, str(form[k]))] }])),
      "Drop-down_List3": { items: CONFIG_IND, selected: [at(CONFIG_IND, str(form.serialConfigdInd))] },
      mleNarrative: { value: comments },
      Text1: { value: str(form.stockNo), enabled: false }, Text5: { value: str(form.cmpntSerialNo), enabled: false },
      Push_Button1: { enabled: update && !!f },
    };
    if (!update) for (const w of SAVE_WIDGETS) out[w] = { ...out[w], enabled: false };
    return out;
  }, [form, drops, comments, update, f]);
  const save = async () => {
    setBusy(true);
    try { const r = await saveSerial(row, form, comments); app.toast(r.message, r.ok ? "ok" : "err"); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHCF50I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (DETAIL[w]) setForm(x => ({ ...x, [DETAIL[w]]: String(v) }));
        if (w === "mleNarrative") setComments(String(v).slice(0, 1000));
      }}
      onSelect={(w, i) => {
        if (DROPS[w]) setForm(x => ({ ...x, [DROPS[w][0]]: i > 0 ? drops[w].codes[i - 1] ?? "" : "" }));
        if (w === "Drop-down_List3") setForm(x => ({ ...x, serialConfigdInd: CONFIG_IND[i - 1] ?? "" }));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void save();
        if (w === "Push_Button2") { if (f) { setForm(f.form); setComments(f.comments); } return; }
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

const HOURS_COLS = ["stockNo", "cmpntSerialNo", "dateHrsPosted", "cmpntCumHrs", "cmpntCumMin", "dateLastUpd", "timeLastUpd", "termLastUpd", "dateMaintUpd", "timeMaintUpd", "termMaintUpd"];

/** VHCF51I – MRS_Serial_No_Hrs */
export function SerialHoursPage() {
  const app = useApp();
  const { stock = "", serial = "" } = usePageParams<{ stock: string; serial: string }>();
  const [rows, setRows] = useState<Row[]>([]);
  const [sel, setSel] = useState(0);
  const [e, setE] = useState({ stock: "", serial: "", date: "", hours: "0", minutes: "0" });
  const [busy, setBusy] = useState(false);
  const empty = { stock: "", serial: "", date: "", hours: "0", minutes: "0" };
  const load = () => fetchHours(stock, serial).then(r => { setRows(r.rows); setSel(0); if (r.message) app.toast(r.message); }).catch(x => app.toast(text(x), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (i: number) => {
    setSel(i);
    const r = rows[i - 1];
    setE(r ? { stock: str(r.stockNo), serial: str(r.cmpntSerialNo), date: str(r.dateHrsPosted), hours: str(r.cmpntCumHrs), minutes: str(r.cmpntCumMin) } : empty);
  };
  const save = async () => {
    if (!e.stock) return app.toast("PLEASE SELECT AN ROW", "err");
    setBusy(true);
    try {
      const r = await saveHours({ stock: e.stock, serial: e.serial, cumulativeHours: Number(e.hours) || 0, cumulativeMinutes: Number(e.minutes) || 0, datePosted: e.date });
      app.toast(r.message, r.ok ? "ok" : "err");
      if (r.ok) { setE(empty); await load(); }
    } catch (x) { app.toast(text(x), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    VAGen_Container_Details1: { rows: rows.map(r => HOURS_COLS.map(k => str(r[k]))), selected: [sel] },
    Text2: { value: e.stock }, Text3: { value: e.serial }, Text4: { value: e.date }, Text5: { value: e.hours }, Text6: { value: e.minutes },
    // VHCF49I-TRIGGER ENABLE-UPDT: the list screen lets the user update
    Push_Button1: { enabled: true },
  };
  const F: Record<string, keyof typeof e> = { Text4: "date", Text5: "hours", Text6: "minutes" };
  return (
    <BoundScreen code="VHCF51I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setE(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "VAGen_Container_Details1") pick(i); }}
      onPress={w => {
        if (w === "Push_Button1") return void save();
        if (w === "Push_Button3") { setSel(0); setE(empty); return; }
        if (w === "Push_Button4") return app.back();
      }} />
  );
}

const GEO_COLS = ["stockNo", "cmpntSerialNo", "geoDataName", "dateMeasured", "timeMeasured", "measurement", "measuredBy", "inspectorEmplNo", "loc", "posnCd", "carNo",
  "dateLastUpd", "timeLastUpd", "termLastUpd", "dateMaintUpd", "timeMaintUpd", "termMaintUpd"];
/** VHCF52I's fields: widget -> record attribute */
const GEO: Record<string, string> = { Text2: "stockNo", Text3: "cmpntSerialNo", Text4: "geoDataName", Text5: "dateMeasured", Text6: "timeMeasured", Text7: "measurement",
  Text8: "measuredBy", Text9: "inspectorEmplNo", Text10: "posnCd", Text11: "carNo" };

/** VHCF52I – MRS_Serial_Geo_Dat */
export function SerialGeoPage() {
  const app = useApp();
  const { stock = "", serial = "" } = usePageParams<{ stock: string; serial: string }>();
  const [rows, setRows] = useState<Row[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [sel, setSel] = useState(0);
  const [g, setG] = useState<Row>({});
  const [busy, setBusy] = useState(false);
  const load = () => fetchGeo(stock, serial).then(r => { setRows(r.rows); setLocations(r.locations ?? []); setSel(0); if (r.message) app.toast(r.message); })
    .catch(x => app.toast(text(x), "err"));
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    if (!str(g.stockNo)) return app.toast("PLEASE SELECT AN ROW", "err");
    setBusy(true);
    try {
      const r = await saveGeo({ stock: str(g.stockNo), serial: str(g.cmpntSerialNo), geoDataName: str(g.geoDataName), dateMeasured: str(g.dateMeasured),
        timeMeasured: str(g.timeMeasured), measurement: str(g.measurement), measuredBy: str(g.measuredBy), inspector: str(g.inspectorEmplNo), location: str(g.loc),
        position: str(g.posnCd), car: str(g.carNo) });
      app.toast(r.message, r.ok ? "ok" : "err");
      if (r.ok) { setG({}); await load(); }
    } catch (x) { app.toast(text(x), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    VAGen_Container_Details1: { rows: rows.map(r => GEO_COLS.map(k => str(r[k]))), selected: [sel] },
    ...bindFields(GEO, k => ({ value: str(g[k]) })),
    "Drop-down_List1": { items: locations, selected: [at(locations, str(g.loc))] },
    Push_Button1: { enabled: true },
  };
  return (
    <BoundScreen code="VHCF52I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (GEO[w]) setG(x => ({ ...x, [GEO[w]]: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "VAGen_Container_Details1") { setSel(i); setG(i ? { ...rows[i - 1] } : {}); }
        if (w === "Drop-down_List1") setG(x => ({ ...x, loc: i > 0 ? locations[i - 1] ?? "" : "" }));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void save();
        if (w === "Push_Button2") { setSel(0); setG({}); return; }
        if (w === "Push_Button3") return app.back();
      }} />
  );
}
