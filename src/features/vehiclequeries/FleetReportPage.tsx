/* Fleet report (old VHFR01I) drawn as the old screen: VHFR01IS-INIT (VHFR01A) fills cntFleetSummary and cntAvailGoCars
 * through /fleet-report, VHFR01IS-INIT-X (WS70A01) the printers; Hard Copy (VHFR01C) is on once a printer is picked. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { fleetReport, printFleetReport, printers, type FleetReport, type FleetReportCells, type Printer } from "./api";
import { printerRows, text } from "./bound";

const cells = (name: string, c: FleetReportCells) => [name, ...[...c.byType, c.total].map(n => name ? String(n) : "")];

export function FleetReportPage() {
  const app = useApp();
  const [report, setReport] = useState<FleetReport | null>(null);
  const [printerList, setPrinterList] = useState<Printer[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fleetReport().then(r => { setReport(r); if (r.message) app.toast(r.message); }).catch(e => app.toast(text(e), "err"));
    printers().then(setPrinterList).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    cntFleetSummary: { rows: (report?.rows ?? []).map(r => cells(r.name, r.cells)), selected: [0] },
    cntAvailGoCars: { rows: (report?.goCarsByYard ?? []).map(r => cells(r.yard, r.cells)), selected: [0] },
    Container_Details12: { rows: printerRows(printerList), selected: [sel] },
    pbtHardCopy: { enabled: sel > 0 && !busy },
  }), [report, printerList, sel, busy]);
  const print = async () => {
    const p = printerList[sel - 1]; if (!p) return;
    setBusy(true);
    try { const r = await printFleetReport(p.vtam); setSel(0); await app.info(r.message || "The report is sumitted, please go to your local printer to pick up your report", "Information Message"); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHFR01I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "Container_Details12") setSel(i); }}
      onPress={w => {
        if (w === "pbtHardCopy") return void print();
        if (w === "pbtMainMenu") return app.back();
      }} />
  );
}
