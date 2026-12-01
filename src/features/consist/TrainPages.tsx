/* Lay up a train (old VHLT01I) and reconfigure a train (old VHTR01I, with its confirmation window VHTR02I), on the clean API,
 * drawn as the old screens (BoundScreen, widgets by their EGL names as VHLT01IConnections / VHTR01IConnections bound them).
 * The rules and messages are the old screens': the middleware runs their own statement groups. The reconfigure page keeps
 * the user's steps (at module level, while VHTR02I is open over it) and sends them all on each call, as the old window kept
 * them; VHTR02I's answer comes back to it when it closes (the old VHTR02I closedWidget -> VHTR01IS-CONT-REC). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import {
  checkLayUpTrain, fetchLayUpOptions, fetchLayUpTracks, fetchReconfigureOptions, fetchReconfigureTracks, layUpTrain, reconfigureState,
  reconfigureTrain, type LayUpOptions, type LayUpTrain, type ReconfigureOptions, type ReconfigureState, type Steps,
} from "./trainsApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
const pick = (items: string[], i: number) => i > 0 ? (items[i - 1] ?? "").trim() : "";

/** VHLT01I – opening lists the yards and proposes the time (VHLT01IS-INIT: VHLT010); a yard lists its tracks (VHLT01IS-LOC: VHLT011);
 * the train losing focus checks it (VHLT01IS-TRAIN: VHLT009) and opens Lay-up Train; Lay-up Train runs VHLT01IS-PROCESS (VHLT012..019) */
export function LayUpPage() {
  const app = useApp();
  const [o, setO] = useState<LayUpOptions | null>(null);
  const [yard, setYard] = useState(""), [track, setTrack] = useState(""), [consist, setConsist] = useState(""), [time, setTime] = useState("");
  const [tracks, setTracks] = useState<string[]>([]);
  const [train, setTrain] = useState<LayUpTrain | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchLayUpOptions().then(x => { setO(x); setYard(x.yard); setTime(x.time); }).catch(e => app.toast(text(e), "err")); }, [app]);
  useEffect(() => { setTrack(""); if (yard) fetchLayUpTracks(yard).then(setTracks).catch(e => app.toast(text(e), "err")); else setTracks([]); }, [yard, app]);
  const check = async () => {
    setTrain(null);
    if (!consist.trim()) return;
    try { const t = await checkLayUpTrain(consist.trim()); setTrain(t); if (t.message) app.toast(t.message, t.layUp ? undefined : "err"); }
    catch (e) { app.toast(text(e), "err"); }
  };
  const layUp = async () => {
    setBusy(true);
    try { app.toast((await layUpTrain({ yard, track, consist: consist.trim(), time })).message, "ok"); setTrain(null); }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const clear = () => { setConsist(""); setTrain(null); setTrack(""); setYard(""); if (o) setTime(o.time); };
  const yards = o?.yards ?? [];
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: consist }, Text2: { value: time }, Text11: { value: train?.pseudoConsist ?? "" },
    "Drop-down_List1": { items: yards, selected: [at(yards, yard)] },
    "Drop-down_List11": { items: tracks, selected: [at(tracks, track)] },
    Push_Button1: { enabled: !!train?.layUp && !busy },
  };
  return (
    <BoundScreen code="VHLT01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") { setConsist(String(v)); setTrain(null); } if (w === "Text2") setTime(String(v)); }}
      onCommit={w => { if (w === "Text1") void check(); }}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setYard(pick(yards, i)); if (w === "Drop-down_List11") setTrack(pick(tracks, i)); }}
      onPress={w => {
        if (w === "Push_Button1") return void layUp();
        if (w === "Push_Button4") return clear();
        if (w === "Push_Button2") return app.back();
      }} />
  );
}

const blank: Steps = { action: 2, consist: "", splits: [] };
/** the train's car boxes, the split squares between them (their car position), the resulting consists' boxes */
const CARS = ["txtLeftCon1", "txtLeftCon2", "txtLeftCon3", "txtLeftCon4", "txtLeftCon5", "txtLeftCon61", "txtLeftCon7", "txtLeftCon8", "txtLeftCon9", "txtLeftCon10"];
const SPLITS: Record<string, number> = { pbtSplitButton3: 3, pbtSplitButton4: 4, pbtSplitButton5: 5, pbtSplitButton61: 6, pbtSplitButton7: 7, pbtSplitButton8: 8,
  pbtSplitButton9: 9 };
const LEFT = ["txtLeftCon111", "txtLeftCon211", "txtLeftCon311", "txtLeftCon411", "txtLeftCon511", "txtLeftCon6111", "txtLeftCon711", "txtLeftCon811", "txtLeftCon911",
  "txtLeftCon102"];
const RIGHT = ["txtLeftCon1111", "txtLeftCon2111", "txtLeftCon3111", "txtLeftCon4111", "txtLeftCon5111", "txtLeftCon61111", "txtLeftCon7111", "txtLeftCon8111",
  "txtLeftCon9111", "txtLeftCon1021"];

/* the window's state, kept while VHTR02I is open over it; VHTR02I's answer */
interface Kept { steps: Steps; state: ReconfigureState | null; yard: string; track: string; time: string; answer: "" | "Yes" | "No" }
const kept: Kept = { steps: blank, state: null, yard: "", track: "", time: "", answer: "" };

/** VHTR01I – opening lists the yards and proposes the time (VHTR01IS-INIT: VHLT010); a yard lists its tracks (VHLT011); the train,
 * the left / right consists and the new pseudo train losing focus, and the split squares (VHTR01IS-MV-RIGHT: VHSC2A1, MOVE-LR), are
 * the steps the window keeps; Reconfigure runs VHTR01IS-RECONFIG and opens VHTR02I, whose Yes runs VHTR01IS-CONT-REC (VHTR015) */
export function ReconfigurePage() {
  const app = useApp();
  const [o, setO] = useState<ReconfigureOptions | null>(null);
  const [steps, setSteps] = useState<Steps>(kept.steps);
  const [state, setState] = useState<ReconfigureState | null>(kept.state);
  const [yard, setYard] = useState(kept.yard), [track, setTrack] = useState(kept.track), [time, setTime] = useState(kept.time);
  const [tracks, setTracks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { steps, state, yard, track, time }); }, [steps, state, yard, track, time]);
  useEffect(() => { fetchReconfigureOptions().then(x => { setO(x); setTime(t => t || x.time); }).catch(e => app.toast(text(e), "err")); }, [app]);
  useEffect(() => { if (yard) fetchReconfigureTracks(yard).then(setTracks).catch(e => app.toast(text(e), "err")); else setTracks([]); }, [yard, app]);

  const refresh = async (s: Steps) => {
    setSteps(s);
    if (!s.consist.trim()) { setState(null); return; }
    try { const st = await reconfigureState(s); setState(st); if (st.message) app.toast(st.message, st.reconfigure ? "ok" : undefined); }
    catch (e) { app.toast(text(e), "err"); }
  };
  const send = async (confirmed: boolean, s = kept) => {
    setBusy(true);
    try {
      const r = await reconfigureTrain({ steps: s.steps, yard: s.yard, track: s.track, time: s.time, confirmed });
      if (r.question && !confirmed) return app.open({ kind: "screen", key: "egl:VHTR02I", label: "Pop Up Message", params: { question: r.question } });
      app.toast(r.message, "ok");
      clear();
    } catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  // back from VHTR02I: Yes applies the reconfiguration, No lets the user change more
  useEffect(() => {
    const a = kept.answer; kept.answer = "";
    if (a === "Yes") void send(true);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const clear = () => { setSteps(blank); setState(null); setYard(""); setTrack(""); setTime(o?.time ?? kept.time); };

  const yards = o?.yards ?? [];
  const build = steps.action === 1;
  const splitOk = !!state && !build && state.split;
  const cars = state?.cars ?? [];
  const widgets: Record<string, BoundWidget> = {
    Radio_Button_Set1: { selected: [steps.action] },
    Text1: { value: steps.consist }, Text2: { value: time },
    "Drop-down_List1": { items: yards, selected: [at(yards, yard)] },
    "Drop-down_List11": { items: tracks, selected: [at(tracks, track)] },
    txtLeftCon: { value: steps.leftConsist ?? "" }, txtRightCon: { value: steps.rightConsist ?? "" },
    txtLeftCon6: { value: steps.pseudo ?? state?.newPseudo ?? "", ...(state && !state.pseudoEnabled ? { enabled: false } : {}) },
    ...Object.fromEntries(CARS.map((w, i) => [w, { value: cars[i] ?? "" }])),
    ...Object.fromEntries(Object.entries(SPLITS).map(([w, p]) => [w, state ? { enabled: splitOk && (o?.splitPositions ?? []).includes(p) } : {}])),
    Text3: { value: state?.left.consist ?? "" }, Text31: { value: state?.right.consist ?? "" },
    ...Object.fromEntries(LEFT.map((w, i) => [w, { value: state?.left.cars[i] ?? "" }])),
    ...Object.fromEntries(RIGHT.map((w, i) => [w, { value: state?.right.cars[i] ?? "" }])),
    Push_Button1: { enabled: !!state?.reconfigure && !busy },
  };
  return (
    <BoundScreen code="VHTR01I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        const s = String(v).toUpperCase();
        if (w === "Text1") setSteps(x => ({ ...x, consist: s }));
        if (w === "Text2") setTime(s);
        if (w === "txtLeftCon") setSteps(x => ({ ...x, leftConsist: s }));
        if (w === "txtRightCon") setSteps(x => ({ ...x, rightConsist: s }));
        if (w === "txtLeftCon6") setSteps(x => ({ ...x, pseudo: s }));
      }}
      onCommit={w => {
        if (w === "Text1") void refresh({ ...steps, splits: [] });
        if (build && (w === "txtRightCon" || w === "txtLeftCon")) void refresh({ ...steps, pseudo: null });
        if (build && w === "txtLeftCon6") void refresh(steps);
      }}
      onSelect={(w, i) => {
        if (w === "Radio_Button_Set1") void refresh({ ...blank, action: i === 1 ? 1 : 2, consist: steps.consist });
        if (w === "Drop-down_List1") { setYard(pick(yards, i)); setTrack(""); }
        if (w === "Drop-down_List11") setTrack(pick(tracks, i));
      }}
      onPress={w => {
        if (SPLITS[w]) return void refresh({ ...steps, splits: [...steps.splits, SPLITS[w]] });
        if (w === "Push_Button1") return void send(false, { ...kept, steps, yard, track, time });
        if (w === "Push_Button2") return clear();
        if (w === "Push_Button3") { Object.assign(kept, { steps: blank, state: null, yard: "", track: "", time: "" }); return app.back(); }
      }} />
  );
}

/** VHTR02I – "Verify reconfiguration is correct": Yes / No back to VHTR01I */
export function ReconfigureConfirmPage() {
  const app = useApp();
  return (
    <BoundScreen code="VHTR02I" widgets={{}}
      onPress={w => {
        if (w === "Push_Button1") { kept.answer = "Yes"; return app.back(); }
        if (w === "Push_Button2") { kept.answer = "No"; return app.back(); }
      }} />
  );
}
