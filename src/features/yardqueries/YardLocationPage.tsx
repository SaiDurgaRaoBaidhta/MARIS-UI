/* Yard location status report (old screen VHYT26I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL
 * names, as VHYT26IConnections bound them. VHYT27I's Display opens it with the yard; opening runs VHYT26IS-GET-DATA (VHYT26A),
 * VHYT30IS-GET-DATA (VHYT30A) and VHYT26IS-SORT (VHYT26C), one call, and the middleware sends each table as the old window shows
 * it (its cells in the old column order). Hm Yrd Sum / Out Srv Sum switch the summary table as the old buttons did. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { text, useLink } from "./bound";
import { fetchYardLocation, type YardLocation } from "./reportsApi";

export function YardLocationPage({ yard: given }: { yard?: string } = {}) {
  const app = useApp();
  const link = useLink();
  const yard = (given ?? link.yrdTrkgYrd ?? "").trim().toUpperCase();
  const [r, setR] = useState<YardLocation | null>(null);
  const [homeYards, setHomeYards] = useState(false);              // Push_Button2 pressed: the out of town summary shows
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!yard) { app.toast("Open this report from the reports window (VHYT27I) with a yard.", "err"); return; }
    setBusy(true);
    fetchYardLocation(yard).then(setR).catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, [yard]);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: r?.yardName ?? "" }, Text2: { value: r?.runDate ?? "" }, Text3: { value: r?.runTime ?? "" }, Text4: { value: r?.totalCars ?? "" },
    Label5: { visible: !!r?.testTracksNote },                                         // aboutToOpen hides it; INC-TEST-TRACK shows it
    VAGen_Container_Details_DATA: { rows: r?.cars.rows ?? [], selected: [0] },
    VAGen_Container_Details_DATA_ROW: { rows: r?.reasons.rows ?? [], selected: [0], visible: !homeYards },
    VAGen_Container_Details_DATA_ROW1: { rows: r?.homeYards.rows ?? [], selected: [0], visible: homeYards },
    VAGen_Container_Details_DATA1: { rows: r?.exchange.rows ?? [], selected: [0] },
    Push_Button2: { enabled: !homeYards }, Push_Button3: { enabled: homeYards },
  }), [r, homeYards]);

  return (
    <BoundScreen code="VHYT26I" widgets={widgets} busy={busy}
      onPress={w => {
        if (w === "Push_Button2") setHomeYards(true);
        if (w === "Push_Button3") setHomeYards(false);
        if (w === "Push_Button1") app.back();
      }} />
  );
}
