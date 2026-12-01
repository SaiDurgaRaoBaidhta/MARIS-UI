/* Home yard fleet summary (old VHHF01I) drawn as the old screen: VHHF01IS-INIT (VHHF01A) fills cntCarsSummary through
 * /home-yard-fleet, one block of car types + Tot per home yard (Concord, Daly City, Hayward, Richmond); Print opens the
 * old printer window VHHF02I (VHHF02A). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { homeYardFleet, printHomeYardFleet, printers, type Fleet } from "./api";
import { text } from "./bound";
import { PrinterWindow } from "./PrinterWindow";

let keptFleet: Fleet | null = null;

export function HomeYardFleetPage() {
  const app = useApp();
  const [fleet, setFleet] = useState<Fleet | null>(keptFleet);
  useEffect(() => {
    homeYardFleet().then(f => { keptFleet = f; setFleet(f); if (f.message) app.toast(f.message); }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    cntCarsSummary: { rows: (fleet?.rows ?? []).map(r => [r.name, ...(fleet?.yards ?? []).flatMap(y => {
      const c = r.yards[y]; return c ? [...c.byType, c.total].map(n => r.name ? String(n) : "") : [];
    })]), selected: [0] },
  }), [fleet]);
  return (
    <BoundScreen code="VHHF01I" widgets={widgets}
      onPress={w => {
        if (w === "Push_Button1") return app.open({ kind: "screen", key: "egl:VHHF02I", label: "Printer Selection" });
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/** VHHF02I – the home yard fleet's printer window (VHHF02A) */
export function HomeYardFleetPrintPage() {
  return <PrinterWindow code="VHHF02I" load={printers} submit={printHomeYardFleet}
    submitted="The report is sumitted, please go to your local printer to pick up your report" />;
}
