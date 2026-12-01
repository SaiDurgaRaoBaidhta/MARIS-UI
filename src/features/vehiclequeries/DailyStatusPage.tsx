/* Daily vehicle status, drawn as the old screens (BoundScreen): VHDVS1I (opening and Retrieve Data: VHDVS11, VHDVS03,
 * VHDVS01 through /daily-status), its Next pages VHDVS2I and VHDVS3I (the same report's other tables) and its printer window
 * VHDVS4I (VHDVS04). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { dailyStatus, dailyStatusPrinters, printDailyStatus, type DailyStatus } from "./consistLogApi";
import { keeper, text } from "./bound";
import { toIso, toMdy } from "./dates";
import { PrinterWindow } from "./PrinterWindow";

/** each screen's tables, in the order the middleware gives them */
const TABLES: Record<string, string[]> = {
  VHDVS1I: ["Container_Details1", "Container_Details3"],
  VHDVS2I: ["Container_Details1", "Container_Details3"],
  VHDVS3I: ["Container_Details1", "Container_Details3", "Container_Details2"],
};

function tableWidgets(screen: string, r: DailyStatus | null): Record<string, BoundWidget> {
  const w: Record<string, BoundWidget> = { Text1: { value: r?.validAsOf ?? "" }, Text2: { value: toMdy(r?.revenueDate) } };
  const tables = (r?.tables ?? []).filter(t => t.screen === screen);
  TABLES[screen].forEach((name, i) => {
    const t = tables[i];
    w[name] = { rows: (t?.rows ?? []).map(row => (t?.columns ?? []).map(c => row[c.field] == null ? "" : String(row[c.field]))), selected: [0] };
  });
  return w;
}

const kept = keeper<DailyStatus>();

/** VHDVS1I – Daily Vehicle Status */
export function DailyStatusPage() {
  const app = useApp();
  const [r, setR] = useState<DailyStatus | null>(() => kept.take());
  const [date, setDate] = useState(() => toMdy(kept.take()?.revenueDate));
  const [busy, setBusy] = useState(false);
  const load = async (d?: string) => {
    setBusy(true);
    try { const x = await dailyStatus(d); kept.save(x); setR(x); setDate(toMdy(x.revenueDate)); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => { const back = !!kept.take(); kept.settled(); if (!back) void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets = useMemo(() => ({ ...tableWidgets("VHDVS1I", r), Text2: { value: date }, Push_Button4: { enabled: !!r } }), [r, date]);
  return (
    <BoundScreen code="VHDVS1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text2") setDate(String(v)); }}
      onPress={w => {
        if (w === "Push_Button5") return void load(toIso(date) || undefined);
        if (w === "Push_Button2") { setR(null); return; }
        if (w === "Push_Button4" && r) return kept.leave(), app.open({ kind: "screen", key: "egl:VHDVS2I", label: "Daily Vehicle Status", params: { report: r } });
        if (w === "Push_Button1") return kept.leave(), app.open({ kind: "screen", key: "egl:VHDVS4I", label: "Printer Selection", params: { revenueDate: toIso(r?.revenueDate ?? date) } });
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** VHDVS2I – the cars returned to service and the availability gain / loss per yard */
export function DailyStatusPage2() {
  const app = useApp();
  const { report = null } = usePageParams<{ report: DailyStatus | null }>();
  const g = report?.gains;
  const widgets: Record<string, BoundWidget> = {
    ...tableWidgets("VHDVS2I", report),
    Text4: { value: g ? String(g.concord) : "" }, Text5: { value: g ? String(g.dalyCity) : "" }, Text7: { value: g ? String(g.hayward) : "" },
    Text6: { value: g ? String(g.richmond) : "" }, Text3: { value: g ? String(g.total) : "" },
  };
  return (
    <BoundScreen code="VHDVS2I" widgets={widgets}
      onPress={w => {
        if (w === "Push_Button4") return app.open({ kind: "screen", key: "egl:VHDVS3I", label: "Daily Vehicle Status", params: { report } });
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** VHDVS3I – the out of service reasons and the fleet */
export function DailyStatusPage3() {
  const app = useApp();
  const { report = null } = usePageParams<{ report: DailyStatus | null }>();
  // Print: the old screen wires nothing to it
  return <BoundScreen code="VHDVS3I" widgets={tableWidgets("VHDVS3I", report)} onPress={w => { if (w === "Push_Button3") app.back(); }} />;
}

/** VHDVS4I – the daily status's printer window (VHDVS04) */
export function DailyStatusPrintPage() {
  const { revenueDate = "" } = usePageParams<{ revenueDate: string }>();
  return <PrinterWindow code="VHDVS4I" load={() => dailyStatusPrinters().then(l => l.map(p => ({ description: p.name, vtam: p.vtamName })))}
    submit={p => printDailyStatus(revenueDate, p)} submitted="The report is sumitted, please go to your local printer to pick up your report" />;
}
