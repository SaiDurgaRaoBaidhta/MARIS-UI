/* Repeater cars (old VHRC01I criteria and its incident list VHRC02I), drawn as the old screens. VHRC01IS-INIT (VHYS01A)
 * fills the home yards and VHRC01IS-INIT-X (WS70A01) the printers (/repeater-cars/options); Display checks the car
 * (VHCI01B) and opens VHRC02I, whose VHRC02IS-RET-DATA (VHRC02A) lists the incidents (/repeater-cars); Hard Copy (VHRC011)
 * is on once a printer is picked. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { printRepeaterCars, repeaterCars, repeaterOptions, type RepeaterIncidents, type RepeaterOptions } from "./api";
import { at, keeper, pick, printerRows, text } from "./bound";
import { toMdy } from "./dates";

const kept = keeper<{ yard: string; car: string }>();

export function RepeaterCarsPage() {
  const app = useApp();
  const [o, setO] = useState<RepeaterOptions | null>(null);
  const [yard, setYard] = useState(() => kept.take()?.yard ?? "");
  const [car, setCar] = useState(() => kept.take()?.car ?? "");
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { kept.save({ yard, car }); }, [yard, car]);
  useEffect(() => {
    const back = !!kept.take(); kept.settled();
    repeaterOptions().then(x => { setO(x); if (!back) setYard(x.homeYard); }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const yards = o?.homeYards ?? [];
  const printers = o?.printers ?? [];
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const display = () => run(async () => {
    const r = await repeaterCars(yard, car.trim());
    kept.leave();
    app.open({ kind: "screen", key: "egl:VHRC02I", label: "Repeater Car Summary Report", params: { result: r, yard, car: car.trim() } });
  });
  const print = () => run(async () => {
    const p = printers[sel - 1]; if (!p) return;
    const m = await printRepeaterCars(yard, car.trim(), p.vtam);
    setSel(0);
    await app.info(m.message || "The report has been submitted. Please go to your local printer to pick up your report.", "Information Message");
  });
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    ddlHomeYard: { items: yards, selected: [at(yards, yard)] },
    txtCarNo: { value: car },
    cntPrinterdet: { rows: printerRows(printers), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [yards, yard, car, printers, sel, busy]);
  return (
    <BoundScreen code="VHRC01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtCarNo") setCar(String(v)); }}
      onSelect={(w, i) => { if (w === "ddlHomeYard") setYard(pick(yards, i)); if (w === "cntPrinterdet") setSel(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return void display();
        if (w === "pbtHardcopy") return void print();
        if (w === "pbtClear") { setCar(""); setYard(o?.homeYard ?? "ALL"); setSel(0); return; }
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** VHRC02I – the repeater cars' incidents for the home yard and car(s) of VHRC01I */
export function RepeaterIncidentsPage() {
  const app = useApp();
  const { result, yard = "", car = "" } = usePageParams<{ result?: RepeaterIncidents; yard: string; car: string }>();
  const [r, setR] = useState<RepeaterIncidents | null>(result ?? null);
  useEffect(() => { if (!result && (yard || car)) repeaterCars(yard, car).then(setR).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtCarno: { value: r?.car ?? car }, txtHomeYard: { value: r?.homeYard ?? yard }, txtTotalincd: { value: r ? String(r.total) : "" },
    cntIncdreprdet: { rows: (r?.incidents ?? []).map(i => [i.car, i.location, i.status, i.incident, toMdy(i.date), i.time, String(i.hoursBetween), String(i.hoursFromLast), i.symptom]),
      selected: [0] },
    lblFooter: { visible: !!r?.footer },
  }), [r, car, yard]);
  return <BoundScreen code="VHRC02I" widgets={widgets} onPress={w => { if (w === "pbtReturn") app.back(); }} />;
}
