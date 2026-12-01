/* VHCBP1I – Car Thorough Clean Processing Screen, drawn as the old screen (BoundScreen) with its widgets bound by their EGL
 * names (tools/egl-connections.mjs VHCBP1I): Drop-down_List1 = BRIT-LOC, txtDate / txtTime = the cleaning's date and time,
 * txtCar1..20 = CAR-NO-1..20. Opening and Clear run VHCBP1IS-INIT + VHCBP1I-REV-DATE2 (VHIE01B -> /thorough-cleanings/defaults);
 * Add runs VHCBP1IS-ADD (VHCBR2C per car, VHCBP1A -> POST /thorough-cleanings) and, when it worked, starts again
 * (VHCBP1IS-AFT-ADD). The per-car message fields (Text1, Text11..Text119) stay empty: the API answers with the old joined message. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { addCleaning, cleaningDefaults, type CleaningDefaults } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
const CARS = Array.from({ length: 20 }, (_, i) => `txtCar${i + 1}`);

export function ThoroughCleanPage() {
  const app = useApp();
  const [d, setD] = useState<CleaningDefaults | null>(null);
  const [yard, setYard] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [cars, setCars] = useState<string[]>(Array(20).fill(""));
  const [busy, setBusy] = useState(false);

  const start = async () => {
    const x = await cleaningDefaults();
    setD(x); setYard(x.yard); setDate(x.date); setTime(x.time); setCars(Array(20).fill(""));
  };
  useEffect(() => { start().catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const add = async () => {
    setBusy(true);
    try { const r = await addCleaning(yard, date, time, cars); app.toast(r.message, "ok"); await start(); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const yards = d?.yards ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items: yards, selected: [at(yards, yard)] },
    txtDate: { value: date }, txtTime: { value: time },
    ...Object.fromEntries(CARS.map((w, i) => [w, { value: cars[i] ?? "" }])),
  }), [yards, yard, date, time, cars]);
  return (
    <BoundScreen code="VHCBP1I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "txtDate") setDate(String(v));
        else if (w === "txtTime") setTime(String(v));
        else { const i = CARS.indexOf(w); if (i >= 0) setCars(cs => cs.map((x, j) => (j === i ? String(v).slice(0, 4) : x))); }
      }}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setYard(i > 0 ? (yards[i - 1] ?? "").trim() : ""); }}
      onPress={w => {
        if (w === "pbtAdd") return void add();
        if (w === "pbtClear") return void start().catch(e => app.toast(text(e), "err"));
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
