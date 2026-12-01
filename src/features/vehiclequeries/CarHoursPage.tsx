/* Car hours report (old VHCHR1I) drawn as the old screen: List runs VHCHR1IS-LIST (VHINC6A, VHCHR1A) through /car-hours
 * and shows the actual dates and total hours; Hard Copy (VHCHR01) is on once a printer is picked (VHCHR01IS-HARD-CPY). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { carHours, printCarHours, printers, type CarHours, type Printer } from "./api";
import { printerRows, text } from "./bound";
import { toIso, toMdy } from "./dates";

type Crit = { car: string; from: string; to: string };
const EMPTY: Crit = { car: "", from: "", to: "" };

export function CarHoursPage() {
  const app = useApp();
  const [c, setC] = useState<Crit>(EMPTY);
  const [r, setR] = useState<CarHours | null>(null);
  const [printerList, setPrinterList] = useState<Printer[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { printers().then(setPrinterList).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const list = () => run(async () => {
    setR(null);
    const h = await carHours(c.car.trim(), toIso(c.from), toIso(c.to));
    setR(h); setC(x => ({ ...x, from: toMdy(h.fromDate) || x.from, to: toMdy(h.toDate) || x.to }));
    if (h.message) app.toast(h.message);
  });
  const print = () => run(async () => {
    const p = printerList[sel - 1]; if (!p) return;
    const m = await printCarHours(c.car.trim(), toIso(c.from), toIso(c.to), p.vtam);
    setSel(0);
    await app.info(m.message || "Your job has been submitted. Please go to your printer to pick up your report.", "Information Message");
  });
  const shown = r && !r.message ? r : null;
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtCarno: { value: c.car }, txtFromdate: { value: c.from }, txtTodate: { value: c.to },
    txtFromdate1: { value: toMdy(shown?.actualFrom) }, txtTodate1: { value: toMdy(shown?.actualTo) },
    txtHours: { value: shown ? String(shown.hours) : "" }, txtMin: { value: shown ? String(shown.minutes).padStart(2, "0") : "" },
    cntPrinter: { rows: printerRows(printerList), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [c, shown, printerList, sel, busy]);
  const F: Record<string, keyof Crit> = { txtCarno: "car", txtFromdate: "from", txtTodate: "to" };
  return (
    <BoundScreen code="VHCHR1I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setC(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => { if (w === "cntPrinter") setSel(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return void list();
        if (w === "pbtHardcopy") return void print();
        if (w === "pbtClear") { setC(EMPTY); setR(null); setSel(0); return; }
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}
