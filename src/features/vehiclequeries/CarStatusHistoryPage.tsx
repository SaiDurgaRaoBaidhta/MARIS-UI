/* Car status history (old VHCSH1I) drawn as the old screen: List runs VHCSH1IS-RET-DATA (VHINC6A, VHCSH1A) through
 * /car-status-history; Print opens the old printer window VHCSH2I (VHCSH2A) with the car and dates. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { carStatusHistory, printCarStatusHistory, printers, type History } from "./api";
import { keeper, text } from "./bound";
import { toIso, toMdy } from "./dates";
import { PrinterWindow } from "./PrinterWindow";

type Crit = { car: string; from: string; to: string };
const EMPTY: Crit = { car: "", from: "", to: "" };
/* what the screen shows, kept while the printer window is open over it */
const kept = keeper<{ c: Crit; h: History | null }>();

export function CarStatusHistoryPage() {
  const app = useApp();
  const [c, setC] = useState<Crit>(() => kept.take()?.c ?? EMPTY);
  const [h, setH] = useState<History | null>(() => kept.take()?.h ?? null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { kept.settled(); }, []);
  useEffect(() => { kept.save({ c, h }); }, [c, h]);

  const list = async () => {
    setBusy(true);
    try {
      const r = await carStatusHistory(c.car.trim(), toIso(c.from), toIso(c.to));
      setH(r); setC(x => ({ ...x, from: toMdy(r.fromDate) || x.from, to: toMdy(r.toDate) || x.to }));
      if (r.message) app.toast(r.message);
    } catch (e) { app.toast(text(e), "err"); setH(null); } finally { setBusy(false); }
  };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtCarNo: { value: c.car }, txtFromDate: { value: c.from }, txtToDate: { value: c.to }, txtHomeYrd: { value: h?.homeYard ?? "" },
    cntCarStatDetails: { rows: (h?.changes ?? []).map(x => [x.location, toMdy(x.date), x.time, String(x.hours), String(x.minutes), x.statusNew, x.statusPrevious, x.incident,
      x.symptom, x.action, x.dvsImpact, toMdy(x.lastUpdateDate), x.lastUpdateTime, x.lastUpdateTerminal, toMdy(x.maintUpdateDate), x.maintUpdateTime, x.maintUpdateTerminal, x.function]),
      selected: [0] },
    lblFooter: { visible: !!h?.footer },
  }), [c, h]);
  const F: Record<string, keyof Crit> = { txtCarNo: "car", txtFromDate: "from", txtToDate: "to" };
  return (
    <BoundScreen code="VHCSH1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setC(x => ({ ...x, [F[w]]: String(v) })); }}
      onPress={w => {
        if (w === "pbtList") return void list();
        if (w === "pbtClear") { setC(EMPTY); setH(null); return; }
        if (w === "pbtPrint") return kept.leave(), app.open({ kind: "screen", key: "egl:VHCSH2I", label: "Printer Selection", params: { ...c, car: c.car.trim() } });
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHCSH2I – the car status history's printer window (VHCSH2A) */
export function CarStatusHistoryPrintPage() {
  const { car = "", from = "", to = "" } = usePageParams<Crit>();
  return <PrinterWindow code="VHCSH2I" load={printers} submit={p => printCarStatusHistory(car, toIso(from), toIso(to), p)}
    submitted="The report is sumitted, please go to your local printer to pick up your report" />;
}
