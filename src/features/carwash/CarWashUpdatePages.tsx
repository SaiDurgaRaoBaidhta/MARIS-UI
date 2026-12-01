/* Car wash updates, drawn as the old screens (BoundScreen) with their widgets bound by their EGL names
 * (tools/egl-connections.mjs VHCWA2I VHCWA3I).
 * VHCWA2I (a consist): txtFromdate = CON-NO, Text6 = the wash date (the revenue date, VHCWA2I-CAL-REV / VHIE01B ->
 * /consist-washes/start), leaving it gets the consist's cars (VHCWA2I-GET-CARS: VHCWA5, VHCWA3 -> /consist-washes/consist):
 * txtTodate = DASH-NO, Text7 Text8 Text2 Text9..Text15 = CAR-NO1..10, Text5 = the message. Text4 = wash location, Text1 = time;
 * Update (VHCWA2IS-UPDATE: VHCWA6 -> POST /consist-washes) is on only when VHCWA2IW-OK would allow it.
 * VHCWA3I (single cars under the dummy consist): Text4 yard, Text6 date, Text1 time (checked when left, VHCWA3IS-A-TIME ->
 * /car-washes/time, which turns Update on), txtFromdate the dummy consist, Text7 Text8 Text2 Text9..Text15 the cars and
 * Text3 Text16..Text24 their "B" marks; Update runs VHCWA3IS-VALID (VHCWA3A/B/D -> POST /car-washes). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { toIso, toMdy } from "./dates";
import { carsStart, checkTime, consistStart, findConsist, invalidBoxes, washCars, washConsist, type Consist } from "./updateApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** CAR-NO1..10 and BAD1..10 by widget, in the old order */
const CARS = ["Text7", "Text8", "Text2", "Text9", "Text10", "Text11", "Text12", "Text13", "Text14", "Text15"];
const BADS = ["Text3", "Text16", "Text17", "Text18", "Text19", "Text20", "Text21", "Text22", "Text23", "Text24"];
const WASH_YARDS = ["DY", "HY", "CY", "RY"];

/** VHCWA2I – Consist Wash - Add */
export function ConsistWashPage() {
  const app = useApp();
  const [yards, setYards] = useState<string[]>(WASH_YARDS);
  const [revDate, setRevDate] = useState("");
  const [f, setF] = useState({ consist: "", date: "", yard: "", time: "" });
  const [found, setFound] = useState<Consist | null>(null);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  // opening (VHCWA2I-CAL-REV + VHCWA2IS-BEGIN) and Clear (VHCWA2IS-CLEAR + VHCWA2IS-BEGIN)
  const begin = (date = revDate) => { setF({ consist: "", date, yard: "", time: "" }); setFound(null); setDone(false); setMsg("Enter Data"); };
  useEffect(() => {
    consistStart().then(s => { if (s.yards?.length) setYards(s.yards); const d = toMdy(s.washDate); setRevDate(d); begin(d); if (s.message) setMsg(s.message); })
      .catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const getCars = async () => {
    if (!f.consist.trim()) return;
    setBusy(true);
    try { const c = await findConsist(f.consist.trim(), toIso(f.date)); setFound(c); setDone(false); setMsg(c.message); }
    catch (e) { setFound(null); setMsg(""); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const update = async () => {
    setBusy(true);
    try { const r = await washConsist({ consist: f.consist.trim(), date: toIso(f.date), time: f.time, yard: f.yard.trim().toUpperCase() }); setMsg(r.message); setDone(true); app.toast(r.message, "ok"); }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  // VHCWA2IW-OK: a wash location, the consist's cars found (dash no > 0), a time and a date
  const ok = !!found?.found && !found.alreadyWashed && found.dashNo > 0 && yards.includes(f.yard.trim().toUpperCase()) && !!f.time.trim() && !!f.date.trim() && !done;
  const cars = found?.found ? found.cars : [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtFromdate: { value: f.consist }, Text6: { value: f.date }, Text4: { value: f.yard }, Text1: { value: f.time },
    txtTodate: { value: found?.found ? String(found.dashNo) : "" },
    ...Object.fromEntries(CARS.map((w, i) => [w, { value: cars[i] ?? "" }])),
    Text5: { value: msg },
    pbtDisplay: { enabled: ok },
  }), [f, found, cars, msg, ok]);
  const F: Record<string, keyof typeof f> = { txtFromdate: "consist", Text6: "date", Text4: "yard", Text1: "time" };
  return (
    <BoundScreen code="VHCWA2I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (F[w]) setF(x => ({ ...x, [F[w]]: w === "Text4" ? String(v).toUpperCase() : String(v) })); }}
      onCommit={w => { if (w === "Text6") void getCars(); }}
      onPress={w => {
        if (w === "pbtDisplay") return void update();
        if (w === "Push_Button1") return begin();
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** VHCWA3I – Dummy Consist Wash - Add */
export function CarsWashPage() {
  const app = useApp();
  const [start, setStart] = useState({ date: "", consist: "088", message: "Please Enter Data" });
  const [f, setF] = useState({ yard: "", date: "", time: "", consist: "088" });
  const [cars, setCars] = useState<string[]>(Array(10).fill(""));
  const [bad, setBad] = useState<number[]>([]);
  const [timeOk, setTimeOk] = useState(false);
  const [busy, setBusy] = useState(false);

  // VHCWA3IS-CLEAR: the revenue date, the dummy consist, Update off
  const clear = (s = start) => { setF({ yard: "", date: s.date, time: "", consist: s.consist }); setCars(Array(10).fill("")); setBad([]); setTimeOk(false); };
  useEffect(() => {
    carsStart().then(s => { const x = { date: toMdy(s.washDate), consist: s.consist || "088", message: s.message }; setStart(x); clear(x); if (s.message) app.toast(s.message); })
      .catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const leaveTime = async () => {
    try { const t = await checkTime(f.time); if (t.time) setF(x => ({ ...x, time: t.time })); setTimeOk(t.valid); if (t.message) app.toast(t.message, t.valid ? "ok" : "err"); }
    catch (e) { setTimeOk(false); app.toast(text(e), "err"); }
  };
  const update = async () => {
    setBusy(true); setBad([]);
    try {
      const r = await washCars({ yard: f.yard.trim().toUpperCase(), date: toIso(f.date), time: f.time, consist: f.consist, cars });
      app.toast(r.message, "ok"); setCars(Array(10).fill("")); setTimeOk(false);
    } catch (e) { app.toast(text(e), "err"); setBad(invalidBoxes(e)); } finally { setBusy(false); }
  };
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text4: { value: f.yard }, Text6: { value: f.date }, Text1: { value: f.time }, txtFromdate: { value: f.consist },
    ...Object.fromEntries(CARS.map((w, i) => [w, { value: cars[i] ?? "" }])),
    ...Object.fromEntries(BADS.map((w, i) => [w, { value: bad.includes(i + 1) ? "B" : "" }])),
    pbtDisplay: { enabled: timeOk && !busy },
  }), [f, cars, bad, timeOk, busy]);
  const F: Record<string, keyof typeof f> = { Text4: "yard", Text6: "date", Text1: "time" };
  return (
    <BoundScreen code="VHCWA3I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (F[w]) { setF(x => ({ ...x, [F[w]]: w === "Text4" ? String(v).toUpperCase() : String(v) })); if (w === "Text1") setTimeOk(false); return; }
        const i = CARS.indexOf(w); if (i >= 0) setCars(cs => cs.map((x, j) => (j === i ? String(v).slice(0, 4) : x)));
      }}
      onCommit={w => {
        if (w === "Text1") void leaveTime();
        if (w === "Text4" && f.yard.trim()) app.toast("Enter Car numbers and time then  press Update button to update");   // VHCWA3IS-ENABLE
      }}
      onPress={w => {
        if (w === "pbtDisplay") return void update();
        if (w === "Push_Button1") return clear();
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}
