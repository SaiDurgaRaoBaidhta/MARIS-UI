/* VHCF16I – Config Component Inquiry, drawn as the old screen (BoundScreen) with its widgets bound by their EGL names
 * (tools/egl-connections.mjs VHCF16I): Drop-down_List1 = HOME-YRD, Drop-down_List3 = STOCK-DISPLAY (VHCF16C), Text1 = serial,
 * Radio_Button_Set1 = SORT, the table = VHCF16A's rows. Opening runs VHCF16IS-INITIAL (VHCF16B/C/D -> /component-options) and
 * clears; List runs VHCF16I-GET-DATA (VHCF16A -> /components); Clear empties the criteria, the list and sets the first order;
 * Print has no clean API. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { fetchComponentOptions, fetchComponents, type Component, type ComponentOptions, type ComponentSearch } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const EMPTY: ComponentSearch = { stock: "", serial: "", status: "", homeYard: "", equipmentType: "", sort: "1" };
/** the table's columns, in the old order */
const COLS: ((c: Component) => string | number)[] = [c => c.car, c => c.homeYard, c => c.equipmentType, c => c.stock, c => c.serial, c => c.position, c => c.status,
  c => c.dateRebuilt, c => c.hours, c => c.trackingCode, c => c.configured, c => c.parentEquipmentType, c => c.parentStock, c => c.parentSerial, c => c.parentPosition,
  c => c.employee, c => c.shopLocation];

export function ComponentsPage() {
  const app = useApp();
  const [o, setO] = useState<ComponentOptions | null>(null);
  const [s, setS] = useState<ComponentSearch>(EMPTY);
  const [rows, setRows] = useState<Component[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchComponentOptions().then(x => { setO(x); x.warnings.forEach(w => app.toast(w, "err")); }).catch(e => app.toast(text(e), "err")); }, [app]);

  const yardList = o?.homeYards ?? ["CY", "DY", "HY", "RY"];
  const yards = useMemo(() => yardList[0] === "--" ? yardList : ["--", ...yardList], [yardList]);
  const stocks = o?.stocks ?? [];
  const stockItems = useMemo(() => ["-- Select --", ...stocks.map(x => `${x.stock} ${x.description}`.trim())], [stocks]);
  const list = async () => {
    if (s.homeYard && !s.stock) return app.toast("IF YOU ENTER A HOME YARD YOU MUST ALSO ENTER A STOCK NUMBER", "err");   // VHCF16I-GET-DATA
    setBusy(true);
    try { const r = await fetchComponents(s); setRows(r.rows); setSel(0); if (r.message) app.toast(r.message); }
    catch (e) { setRows([]); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items: yards, selected: [s.homeYard ? Math.max(1, yards.indexOf(s.homeYard) + 1) : 1] },
    "Drop-down_List3": { items: stockItems, selected: [s.stock ? stocks.findIndex(x => x.stock === s.stock) + 2 : 1] },
    Text1: { value: s.serial },
    Radio_Button_Set1: { selected: [Number(s.sort) || 1] },
    "VAGen_Container_Details_DATA-ROW": { rows: rows.map(c => COLS.map(f => String(f(c) ?? ""))), selected: [sel] },
  }), [yards, stockItems, stocks, s, rows, sel]);
  return (
    <BoundScreen code="VHCF16I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setS(x => ({ ...x, serial: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "Drop-down_List1") setS(x => ({ ...x, homeYard: i > 1 ? yards[i - 1] : "" }));
        if (w === "Drop-down_List3") setS(x => ({ ...x, stock: i > 1 ? stocks[i - 2]?.stock ?? "" : "" }));
        if (w === "Radio_Button_Set1") setS(x => ({ ...x, sort: String(i) }));
        if (w === "VAGen_Container_Details_DATA-ROW") setSel(i);
      }}
      onPress={w => {
        if (w === "Push_Button1") return void list();
        if (w === "Push_Button3") { setS(EMPTY); setRows([]); setSel(0); return; }
        if (w === "Push_Button2") return app.toast("Print is not available yet: the component report job has no clean API.", "err");
        if (w === "Push_Button4") return app.back();
      }} />
  );
}
