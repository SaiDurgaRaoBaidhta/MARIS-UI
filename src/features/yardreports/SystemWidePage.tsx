/* The BART system-wide map (old screen VHSW01I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL names,
 * as VHSW01IConnections bound them. Opening and ReFresh run VHSW01IS-INIT (VHSW01A for yard SW); a place's square shows "T"
 * when MARIS has a car there (VHSW01IS-LOAD: MACART, OKS, BAYFAIR, M90). A square opens that track's window (VHSW01IS-TRACK ->
 * VHYT08I, yard SW), the T-95 square the pseudo track (VHSW01IS-PSEUDO), Print the yard car list (VHSW01IS-PRINT -> VHYT24I);
 * back from the track window the map loads again (Vhyt08i closedWidget -> VHSW01IS-INIT: the page opens afresh). */
import { useCallback, useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { openWindow, text } from "@/features/yardqueries/bound";
import { useApp } from "@/shared/lib/app-state";
import { fetchSystemWide, type SystemWide } from "./api";

/** the squares: EGL name -> the place (VHSW01IW field / YRD-SUB-LOC) */
const PLACES: Record<string, string> = { Push_Button414: "MACART", Push_Button4141: "OKS", Push_Button4142: "BAYFAIR", Push_Button4143: "M90" };
const YARD = "SW";

export function SystemWidePage() {
  const app = useApp();
  const [data, setData] = useState<SystemWide | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    try { setData(await fetchSystemWide()); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  }, [app]);
  useEffect(() => { void load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets = useMemo<Record<string, BoundWidget>>(() => Object.fromEntries(Object.entries(PLACES).map(([w, place]) =>
    [w, { value: data?.locations.find(l => l.location.trim() === place)?.cars.length ? "T" : "" }])), [data]);
  const yard = data?.yard || YARD;
  return (
    <BoundScreen code="VHSW01I" widgets={widgets} busy={busy}
      onPress={w => {
        if (PLACES[w]) return openWindow(app, "VHYT08I", PLACES[w], { yrdTrkgYrd: yard, yrdSubLoc: PLACES[w] });
        if (w === "Push_Button41411") return openWindow(app, "VHYT08I", "T-95", { yrdTrkgYrd: yard, yrdSubLoc: "T-95" });
        if (w === "Push_Button1") return void load();
        if (w === "Push_Button3") return openWindow(app, "VHYT24I", "Yard Car List", { yrdTrkgYrd: yard });
        if (w === "Push_Button2") return app.back();
      }} />
  );
}
