/* WS17I – Search Stock No Table, drawn as the old screen (BoundScreen) with its widgets bound by their EGL names
 * (tools/egl-connections.mjs WS17I): Text1 = the description searched (10 characters), the table = DEPT-CD / STOCK-NO / STOCK-DESC
 * of WS17A05. Search runs WS17IS-SEARCH (WS17A05) through /api/v1/wayside/stock-numbers; Clear empties the description and the
 * list (WS17IS-CLEAR, also run when the window opens); vaReturn closes the window. The department is the one the opening screen
 * promoted (DEPT-CD); the screen has no field for it. */
import { useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { searchStock, type StockNumber } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function StockSearchPage() {
  const app = useApp();
  const { dept = "" } = usePageParams<{ dept: string }>();
  // the window opens cleared (aboutToOpenWidget -> Clear.click)
  const [description, setDescription] = useState("");
  const [rows, setRows] = useState<StockNumber[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    try {
      const r = await searchStock(description, dept);
      setRows(r.stockNumbers ?? []); setSel(0);
      if (r.message) app.toast(r.message);
    } catch (e) { setRows([]); setSel(0); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: description },
    Hpt_Container_Details_View1: { rows: rows.map(s => [s.dept, s.stockNo, s.description]), selected: [sel] },
  }), [description, rows, sel]);
  return (
    <BoundScreen code="WS17I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setDescription(String(v).slice(0, 10)); }}
      onSelect={(w, i) => { if (w === "Hpt_Container_Details_View1") setSel(i); }}
      onPress={w => {
        if (w === "Search") return void search();
        if (w === "Clear") { setDescription(""); setRows([]); setSel(0); return; }
        if (w === "vaReturn") return app.back();
      }} />
  );
}
