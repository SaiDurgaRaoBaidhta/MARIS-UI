/* Shop status report (old screen VHYT25I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL names, as
 * VHYT25IConnections bound them. VHYT27I's Display opens it with the yard (VHYT25W_PASSVALUE.YRD-TRKG-YRD); opening runs
 * VHYT25IS-GET-DATA (VHYT25A) and VHYT30IS-GET-DATA (VHYT30A), one call. The cells are the old REFORMAT's: the car with its
 * orientation marks, the status with TI, the elapsed time as "N-Days H-Hrs" (shop) and "N-Day H-Hrs M-Min" (exchange). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { fetchShopStatus, type ShopCar, type ShopStatus } from "./api";
import { text, today, useLink } from "./bound";

const tag = (c: ShopCar) => `${c.leftEnd || " "}${c.car}${c.rightEnd || " "}`;
const status = (c: ShopCar) => `${c.status}${c.incident ? " TI" : ""}`;
const shopTime = (d?: number, h?: number) => (d === undefined ? "" : `${d}-Days ${h ?? 0}-Hrs`);

export function ShopStatusPage({ yard: given }: { yard?: string } = {}) {
  const app = useApp();
  const link = useLink();
  const yard = (given ?? link.yrdTrkgYrd ?? "").trim().toUpperCase();
  const [r, setR] = useState<ShopStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [runDate] = useState(today);
  useEffect(() => {
    if (!yard) { app.toast("Open the shop status report from the reports window (VHYT27I) with a yard.", "err"); return; }
    setBusy(true);
    fetchShopStatus(yard).then(setR).catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, [yard]);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text1: { value: r?.shop ?? "" }, Text2: { value: r ? runDate : "" }, Text3: { value: r?.runTime ?? "" },
    Text4: { value: r ? String(r.totalCars) : "" }, Text5: { value: r ? shopTime(r.averageDays, r.averageHours) : "" },
    Text7: { value: r ? String(r.grandTotal) : "" },
    VAGen_Container_Details_DATA: { rows: (r?.cars ?? []).map(c => [c.track, String(c.position), tag(c), status(c), c.dateIn, c.timeIn,
      shopTime(c.elapsedDays, c.elapsedHours), c.reason]), selected: [0] },
    VAGen_Container_Details_DATA1: { rows: (r?.outOfYard.cars ?? []).map(c => [c.origin, c.track, String(c.position), tag(c), status(c), c.dateIn, c.timeIn,
      `${c.elapsedDays ?? 0}-Day ${c.elapsedHours ?? 0}-Hrs ${c.elapsedMinutes}-Min`, c.reason]), selected: [0] },
  }), [r, runDate]);

  return <BoundScreen code="VHYT25I" widgets={widgets} busy={busy} onPress={w => { if (w === "Push_Button1") app.back(); }} />;
}
