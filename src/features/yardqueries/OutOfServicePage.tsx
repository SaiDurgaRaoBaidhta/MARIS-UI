/* Reason out of service report (old screen VHYT32I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL
 * names, as VHYT32IConnections bound them. VHYT27I's Display opens it with the yard, the dates (MM-DD-YYYY) and the report
 * (GUI-INDEX 6 detail, 7 summary). Opening runs VHYT32IS-GET-DATA (VHYT32A, VHYT32B) and, for the summary, the window's own
 * Show Summary press (VHYT32IS-PRESS-SUM: VHYT32C, VHYT32D), one call. As the old window: Show Summary / Show Detail are
 * hidden; the summary shows the reason totals (sorted by occurrences) in place of the detail. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { iso, mdy, text, useLink } from "./bound";
import { fetchOutOfService, type OutOfService } from "./reportsApi";

export function OutOfServicePage() {
  const app = useApp();
  const link = useLink();
  const yard = (link.yrdTrkgYrd ?? "").trim().toUpperCase();
  const start = link.startDate ?? "", end = link.endDate ?? "";
  const summary = link.guiIndex === "7";
  const [r, setR] = useState<OutOfService | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!start || !end) { app.toast("Open this report from the reports window (VHYT27I): it needs a date range.", "err"); return; }
    setBusy(true);
    fetchOutOfService(yard, iso(start), iso(end), summary).then(setR).catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: r?.from ?? mdy(start) }, Text6: { value: r?.to ?? mdy(end) }, Text2: { value: r?.heading ?? "" }, Text4: { value: r?.shop ?? "" },
    VAGen_Container_Details_DATA: { rows: r?.detail.rows ?? [], selected: [0], visible: !summary },
    VAGen_Container_Details_DATA_ROW: { rows: r?.summary?.rows ?? [], selected: [0], visible: summary },
    Label1: { visible: summary }, Label6: { visible: !summary }, Label8: { visible: !summary }, Label9: { visible: !summary }, Label10: { visible: !summary },
    Push_Button2: { visible: false }, Push_Button3: { visible: false },
  }), [r, summary, start, end]);

  return <BoundScreen code="VHYT32I" widgets={widgets} busy={busy} onPress={w => { if (w === "Push_Button1") app.back(); }} />;
}
