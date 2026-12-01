/* Configure pseudo trains (old screen VHYT53I), drawn as the old screen (BoundScreen) with its widgets bound by their EGL names,
 * as VHYT53IConnections bound them. The window is opened with the yard (VHYT53IW-PASSVALUE.YRD-TRKG-YRD, yrdTrkgYrd); opening
 * and Refresh run VHYT53IS-INIT / -GET-DATA (VHYT53B, C, D: the consists and the tracks). The new pseudo is built on the page as
 * the old statement groups built it, with their messages: Include a consist's cars from a starting car (VHYT53IS-SEL,
 * -CAR-CNT, -INCLUDE), Add cars from a track (VHYT53IS-INIT3: VHYT53E, -CAR-CN2, -ADD), Insert a car before / after the selected
 * car (VHYT53IS-INIT4: VHYT53M, -INSERT); a Car nn button selects that car (yellow) for Insert and Move. The writes are the
 * middleware's: Create Complete / Partial Pseudo (VHYT53F / VHYT53G), Move (VHYT53H), Reset (VHYT53K, only for a consist
 * marked for it: ENABLE-RESET). The old messages (FINAL-MESSAGE, a hidden field on the old window) come as toasts. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { at, pick, text, useLink } from "@/features/yardqueries/bound";
import { useApp } from "@/shared/lib/app-state";
import { createPseudo, fetchPseudoConfig, fetchPseudoTrackCars, movePseudoCar, resetPseudo, type PseudoCar, type PseudoConfig } from "./api";

const MAX_CARS = 10;
const tag = (c: PseudoCar) => `${c.leftEnd}${c.car}${c.rightEnd}`;
/** the new pseudo's ten car fields and their Car nn buttons, in order */
const CAR_TEXT = ["Text9", "Text91", "Text92", "Text93", "Text910", "Text94", "Text95", "Text98", "Text97", "Text96"];
const CAR_BUTTON = ["Push_Button7", "Push_Button71", "Push_Button72", "Push_Button73", "Push_Button74", "Push_Button75", "Push_Button76", "Push_Button77",
  "Push_Button78", "Push_Button79"];
const red = (c: PseudoCar) => c.serviceable === false || !["GO", "USABLE"].includes(c.status.trim());

export function PseudoConfigPage() {
  const app = useApp();
  const yard = (useLink().yrdTrkgYrd ?? "").trim().toUpperCase();
  const [config, setConfig] = useState<PseudoConfig | null>(null);
  const [row, setRow] = useState(0);                              // the consist picked in the table (SELECTION-IDX)
  const [incStart, setIncStart] = useState(0); const [incCount, setIncCount] = useState("");
  const [addTrack, setAddTrack] = useState(""); const [addCars, setAddCars] = useState<PseudoCar[]>([]); const [addStart, setAddStart] = useState(0); const [addCount, setAddCount] = useState("");
  const [insTrack, setInsTrack] = useState(""); const [insCars, setInsCars] = useState<PseudoCar[]>([]); const [insCar, setInsCar] = useState(0);
  const [where, setWhere] = useState(0);                          // BEFORE-AFTER: 1 before, 2 after
  const [moveTrack, setMoveTrack] = useState("");
  const [cars, setCars] = useState<PseudoCar[]>([]);              // the new pseudo
  const [selected, setSelected] = useState(0);                    // SELECT-CAR (1-based, 0 none)
  const [consistNo, setConsistNo] = useState("");
  const [busy, setBusy] = useState(false);

  const clearNew = () => {   // VHYT53IS-CLR-NEW
    setCars([]); setSelected(0); setConsistNo(""); setIncStart(0); setIncCount(""); setRow(0);
    setAddTrack(""); setAddCars([]); setAddStart(0); setAddCount(""); setInsTrack(""); setInsCars([]); setInsCar(0); setMoveTrack(""); setWhere(0);
  };
  /** VHYT53IS-INIT: everything cleared, the consists and tracks read again */
  const init = async () => {
    clearNew();
    if (!yard) { app.toast("Open Configure Pseudo(s) from a yard (its pseudo train window) so it knows the yard.", "err"); return; }
    try { const c = await fetchPseudoConfig(yard); setConfig(c); if (c.message) app.toast(c.message); c.warnings.forEach(w => app.toast(w, "err")); }
    catch (e) { setConfig(null); app.toast(text(e), "err"); }
  };
  useEffect(() => { void init(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const consists = config?.consists ?? [];
  const picked = row ? consists[row - 1] : undefined;
  const tracks = (config?.tracks ?? []).map(t => t.track);
  const msg = (m: string) => app.toast(m, "err");

  /** the old Include / Add checks; true when the cars went in */
  const put = (more: PseudoCar[], at = cars.length) => {
    if (cars.length + more.length > MAX_CARS) { msg("New Pseudo has more than 10 cars.  Please re-select car(s)"); return false; }
    if (more.some(m => cars.some(c => c.car === m.car))) { msg("Car(s) already exist in the new pseudo train. Please check and re-select"); return false; }
    setCars(c => [...c.slice(0, at), ...more, ...c.slice(at)]); setSelected(0);
    return true;
  };
  const include = () => {   // VHYT53IS-INCLUDE
    if (!picked) return;
    const start = Math.max(1, incStart), n = Number(incCount) || 0;
    if (n + start - 1 > picked.cars.length || n < 1) return msg("Num of cars requested exceeds the length of Pseudo train selected");
    if (put(picked.cars.slice(start - 1, start - 1 + n))) { setRow(0); setIncStart(0); setIncCount(""); }
  };
  const add = () => {   // VHYT53IS-ADD
    const start = Math.max(1, addStart), n = Number(addCount) || 0;
    if (n + start - 1 > addCars.length || n < 1) return msg("Num of cars requested exceeds the length of Pseudo train selected");
    if (put(addCars.slice(start - 1, start - 1 + n))) setAddStart(0);
  };
  const insert = () => {   // VHYT53IS-INSERT
    const c = insCars[Math.max(1, insCar) - 1];
    if (!c) return;
    if (cars.some(x => x.car === c.car)) return msg("Car already exits in the New Con.  Please select another Car to insert. ");
    if (cars.length > 9) return msg("New Consist already has 10 cars.  Car can not be inserted ");
    if (!selected) return msg("No car selected.  Please select a car that you want to insert a new car before or after it");
    if (where !== 1 && where !== 2) return msg(" Please Click before or after radio button before insert a car ");
    put([c], where === 1 ? selected - 1 : selected);
  };
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const create = (partial: boolean) => run(async () => {
    const r = await createPseudo(yard, consistNo.trim(), partial, cars);
    await init();
    if (r.message) app.toast(r.message, r.done ? "ok" : "err");
  });
  const move = () => run(async () => {
    const c = cars[selected - 1];
    if (!c || !moveTrack) { msg("No car / track selected. Please select a car and a track before Move."); return; }
    const r = await movePseudoCar(yard, c.car, moveTrack);
    app.toast(r.message, r.moved ? "ok" : "err");
    if (r.moved) { setCars(list => list.filter((_, i) => i !== selected - 1)); setSelected(0); }
  });
  const reset = () => run(async () => { if (picked) { await resetPseudo(yard, picked); await init(); } });

  const chooseConsist = (i: number) => {   // VHYT53IS-SEL
    setRow(i); setIncStart(i ? 1 : 0);
    const c = consists[i - 1];
    setIncCount(c ? String(c.cars.length) : "");
    if (c?.cars.some(x => x.incident)) msg(`${c.display} has train incident.  Press Include if you still want this train`);
  };
  const chooseAddTrack = (t: string) => {   // VHYT53IS-INIT3 (VHYT53E)
    setAddTrack(t); setAddCars([]); setAddStart(0); setAddCount("");
    if (t) void run(async () => { const l = await fetchPseudoTrackCars(yard, t); setAddCars(l); setAddStart(l.length ? 1 : 0); setAddCount(String(l.length)); });
  };
  const chooseInsTrack = (t: string) => {   // VHYT53IS-INIT4 (VHYT53M)
    setInsTrack(t); setInsCars([]); setInsCar(0);
    if (t) void run(async () => { const l = await fetchPseudoTrackCars(yard, t, true); setInsCars(l); setInsCar(l.length ? 1 : 0); });
  };

  const sel = cars[selected - 1];
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const incItems = (picked?.cars ?? []).map(tag), addItems = addCars.map(tag), insItems = insCars.map(tag);
    return {
      Text1: { value: config?.yard || yard }, Text2: { value: consistNo }, Text8: { value: consistNo },
      VAGen_Container_Details_DATA_ROW: { rows: consists.map(c => [c.display, c.track, ...Array.from({ length: 10 }, (_, i) => c.cars[i] ? tag(c.cars[i]) : "")]), selected: [row] },
      Text3: { value: picked?.consist ?? "" }, Text4: { value: incCount },
      "Drop-down_List21": { items: incItems, selected: [incStart] },
      "Drop-down_List11": { items: tracks, selected: [at(tracks, addTrack)] },
      "Drop-down_List2": { items: addItems, selected: [addStart] }, Text7: { value: addCount },
      "Drop-down_List12": { items: tracks, selected: [at(tracks, insTrack)] },
      "Drop-down_List22": { items: insItems, selected: [insCar] },
      Radio_Button_Set1: { selected: [where] },
      "Drop-down_List1": { items: tracks, selected: [at(tracks, moveTrack)] },
      Text10: { value: sel ? tag(sel) : "" }, Text101: { value: sel ? tag(sel) : "" },
      ...Object.fromEntries(CAR_TEXT.map((w, i) => [w, cars[i]
        ? { value: tag(cars[i]), fg: red(cars[i]) ? "RED" : "BLACK", bg: selected === i + 1 ? "YELLOW" : "GREY" } : { value: "" }])),
      Push_Button1: { enabled: !!picked },
      Push_Button8: { enabled: !busy && !!picked?.resettable },
      Push_Button3: { enabled: !busy }, Push_Button6: { enabled: !busy }, Push_Button61: { enabled: !busy },
      "Multi-line_Edit1": { visible: false },
    };
  }, [config, yard, consistNo, consists, row, picked, incCount, incStart, tracks, addTrack, addCars, addStart, addCount, insTrack, insCars, insCar, where, moveTrack,
    sel, cars, selected, busy]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <BoundScreen code="VHYT53I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (w === "Text2") setConsistNo(String(v).toUpperCase());
        if (w === "Text4") setIncCount(String(v));
        if (w === "Text7") setAddCount(String(v));
      }}
      onSelect={(w, i) => {
        if (w === "VAGen_Container_Details_DATA_ROW") return chooseConsist(i);
        if (w === "Drop-down_List21") { setIncStart(i); setIncCount(String(Math.max(0, (picked?.cars.length ?? 0) - Math.max(1, i) + 1))); return; }   // -CAR-CNT
        if (w === "Drop-down_List11") return chooseAddTrack(pick(tracks, i));
        if (w === "Drop-down_List2") {   // VHYT53IS-CAR-CN2
          setAddStart(i); setAddCount(String(Math.max(0, addCars.length - Math.max(1, i) + 1)));
          const c = addCars[Math.max(1, i) - 1];
          if (c?.incident) msg(`${c.car} has train incident.  Press Add if you still want this car`);
          return;
        }
        if (w === "Drop-down_List12") return chooseInsTrack(pick(tracks, i));
        if (w === "Drop-down_List22") return setInsCar(i);
        if (w === "Radio_Button_Set1") return setWhere(i);
        if (w === "Drop-down_List1") return setMoveTrack(pick(tracks, i));
      }}
      onPress={w => {
        const car = CAR_BUTTON.indexOf(w);
        if (car >= 0) { if (cars[car]) setSelected(s => (s === car + 1 ? 0 : car + 1)); return; }   // VHYT53IS-CAR-nn: a second press unselects
        if (w === "Push_Button1") return include();
        if (w === "Push_Button2") return add();
        if (w === "Push_Button31") return insert();
        if (w === "Push_Button3") return void move();
        if (w === "Push_Button6") return void create(false);
        if (w === "Push_Button61") return void create(true);
        if (w === "Push_Button8") return void reset();
        if (w === "Push_Button62") return void init();
        if (w === "Push_Button63") return clearNew();
        if (w === "Push_Button64") return app.back();
      }} />
  );
}
