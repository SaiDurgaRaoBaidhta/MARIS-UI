/* Make / break overrides (old VHYT34I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL names, as
 * VHYT34IConnections bound them. Opened with the yard (VHYT34I-PASSVALUE.YRD-TRK-YRD, yrdTrkgYrd). Opening runs VHYT34I-INITIAL,
 * -REV-DATE (VHYT34A/B/C), -TIMES (VHYT34D), -SCHED-ADJ (VHYT34E), -TRAIN-DROP (VHYT34H) and -LISTSINGLE (VHYT34N), one call;
 * leaving the revenue date re-opens it for that date (VHYT34I-DATE-CHGED / -AFTER-DATE). Make/Break Overrides runs
 * VHYT34I-OVERRIDES (VHYT34F) with the chosen times and ticks; a train lists its arrivals (VHYT34I-TRAIN-SEL: VHYT34J) and an
 * arrival what it is scheduled for (VHYT34I-SCHED-FOR: VHYT34K/L/M). Single Train Override (VHYT34G) is hidden as the old
 * window hid it on opening. Clear re-opens the window (VHYT34I-CLEAR). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { at, pick, text, useCheckNames, useLink } from "./bound";
import { openOverrides, saveOverrides, saveSingle, trainTimes, type OverridesState } from "./overridesApi";

/** the time drop-downs: EGL name -> request name (VHYT34IW.<x>-FROM/TO-TIME) */
const TIMES: Record<string, string> = { "Drop-down_List31": "amMakeFrom", "Drop-down_List41": "amMakeTo", "Drop-down_List3": "amBreakFrom",
  "Drop-down_List6": "amBreakTo", "Drop-down_List4": "pmMakeFrom", "Drop-down_List7": "pmMakeTo", "Drop-down_List5": "pmBreakFrom", "Drop-down_List8": "pmBreakTo" };
/** the cancel / re-activate toggles: EGL name -> request name */
const BOXES: Record<string, string> = { Toggle_Button1211: "allCancel", Toggle_Button11711: "allReactivate", Toggle_Button12: "amMakeCancel",
  Toggle_Button117: "amMakeReactivate", Toggle_Button111: "amBreakCancel", Toggle_Button112: "amBreakReactivate", Toggle_Button113: "pmMakeCancel",
  Toggle_Button114: "pmMakeReactivate", Toggle_Button115: "pmBreakCancel", Toggle_Button116: "pmBreakReactivate" };
/** the single train toggles */
const SINGLE = { Toggle_Button12111: "breakCancel", Toggle_Button12112: "makeCancel", Toggle_Button121111: "breakScheduled", Toggle_Button121112: "makeScheduled" } as const;
/** the status fields: EGL name -> VHYT34IW field */
const STATS: Record<string, string> = { Text3: "ALL-STAT", Text311: "AM-MAKE-STAT", Text3211: "AM-BREAK-STAT", Text3311: "PM-MAKE-STAT", Text3411: "PM-BREAK-STAT" };

type Single = Record<(typeof SINGLE)[keyof typeof SINGLE], boolean>;
const NO_SINGLE: Single = { breakCancel: false, makeCancel: false, breakScheduled: false, makeScheduled: false };

export function OverridesPage() {
  const app = useApp();
  const yard = (useLink().yrdTrkgYrd ?? "").trim().toUpperCase();
  const checks = useCheckNames("VHYT34I");
  const [s, setS] = useState<OverridesState | null>(null);
  const [date, setDate] = useState("");
  const [times, setTimes] = useState<Record<string, string>>({});
  const [boxes, setBoxes] = useState<Record<string, boolean>>({});
  const [train, setTrain] = useState("");
  const [arrivals, setArrivals] = useState<string[]>([]);
  const [arrival, setArrival] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [single, setSingle] = useState<Single>(NO_SINGLE);
  const [round, setRound] = useState(0);                          // a new round draws the toggles unticked again
  const [busy, setBusy] = useState(false);

  const show = (x: OverridesState) => {
    setS(x); setDate(x.revenueDate); setTimes({}); setBoxes({}); setTrain(""); setArrivals([]); setArrival(""); setScheduledFor(""); setSingle(NO_SINGLE);
    setRound(r => r + 1);
    if (x.message.trim()) app.toast(x.message);
  };
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  useEffect(() => { void run(async () => show(await openOverrides(yard))); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const trains = s?.trains ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      Text4: { value: s?.yard || yard }, Text5: { value: date }, Text2: { value: scheduledFor },
      ...Object.fromEntries(Object.entries(STATS).map(([k, f]) => [k, { value: s?.statuses[f] ?? "" }])),
      ...Object.fromEntries(Object.entries(TIMES).map(([k, t]) => { const items = s?.times[t] ?? []; return [k, { items, selected: [at(items, times[t] ?? "")] }]; })),
      "Drop-down_List211": { items: trains, selected: [at(trains, train)] },
      "Drop-down_List111": { items: arrivals, selected: [at(arrivals, arrival)] },
      VAGen_Container_Details_DATA_ROW: { rows: (s?.singleTrains ?? []).map(x => [x.train, x.arrival, x.breakScheduled, x.breakCancelled, x.makeScheduled, x.makeCancelled]), selected: [0] },
      Push_Button1: { enabled: !busy && Object.values(boxes).some(Boolean) },   // a toggle ticked -> Push_Button1.enable
      Push_Button3: { visible: false },                                        // aboutToOpenWidget -> Push_Button3.hide
    };
    return w;
  }, [s, yard, date, scheduledFor, times, trains, train, arrivals, arrival, boxes, busy]);

  const chooseTrain = (t: string) => {
    setTrain(t); setArrival(""); setScheduledFor(""); setArrivals([]);
    if (t) void run(async () => setArrivals((await trainTimes(yard, date, t)).arrivals));
  };
  const chooseArrival = (a: string) => {
    setArrival(a); setScheduledFor("");
    if (a) void run(async () => setScheduledFor((await trainTimes(yard, date, train, a)).scheduledFor));
  };
  return (
    <BoundScreen key={round} code="VHYT34I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "Text5") return setDate(String(v));
        const name = checks[w] ?? w;
        if (BOXES[name]) setBoxes(b => ({ ...b, [BOXES[name]]: !!v }));
        if (name in SINGLE) setSingle(x => ({ ...x, [SINGLE[name as keyof typeof SINGLE]]: !!v }));
      }}
      onCommit={w => { if (w === "Text5" && s && date.trim() !== s.revenueDate.trim()) void run(async () => show(await openOverrides(yard, date))); }}
      onSelect={(w, i) => {
        if (TIMES[w]) return setTimes(t => ({ ...t, [TIMES[w]]: pick(s?.times[TIMES[w]] ?? [], i) }));
        if (w === "Drop-down_List211") return chooseTrain(pick(trains, i));
        if (w === "Drop-down_List111") return chooseArrival(pick(arrivals, i));
      }}
      onPress={w => {
        if (w === "Push_Button1") return void run(async () => show(await saveOverrides(yard, date, times, boxes)));
        if (w === "Push_Button3" && arrival) return void run(async () => show(await saveSingle(yard, date, { train, arrival, ...single })));
        if (w === "Push_Button4") return void run(async () => show(await openOverrides(yard, date)));
        if (w === "Push_Button2") return app.back();
      }} />
  );
}
