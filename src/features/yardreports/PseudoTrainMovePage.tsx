/* Move a pseudo train's cars to another yard (old screen VHIC03I), drawn as the old screen (BoundScreen) with its widgets bound
 * by their EGL names, as VHIC03IConnections bound them. The window is opened with the cars' yard and positions
 * (VHIC03IW-PASSVALUE FROM-YRD-TRKG-YRD, FROM-POSN-NO, TO-POSN-NO); opening lists the yards (VHIC03IS-INIT: VHYT09A). Move
 * checks as VHIC03IS-MOVE did (not the same yard, a yard chosen) and moves (VHIC03IS-MOVEX: VHIC03A, writes); the old
 * messages (VHIC03IW-MESSAGE, a hidden field on the old window) come as toasts. Clear forgets the yard and the message. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { at, pick, text, useLink } from "@/features/yardqueries/bound";
import { useApp } from "@/shared/lib/app-state";
import { fetchMoveYards, movePseudoTrain } from "./api";

export function PseudoTrainMovePage() {
  const app = useApp();
  const link = useLink();
  const fromYard = (link.fromYrdTrkgYrd ?? link.fromYard ?? link.yrdTrkgYrd ?? "").trim().toUpperCase();
  const fromPosition = Number(link.fromPosnNo ?? link.fromPosition ?? 0) || 0;
  const toPosition = Number(link.toPosnNo ?? link.toPosition ?? 0) || 0;
  const [yards, setYards] = useState<string[]>([]);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchMoveYards().then(setYards).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    "Drop-down_List1": { items: yards, selected: [at(yards, to)] },
    Label1: { value: "Move selected cars to Yard - - -" },        // VHIC03IS-INITX: MSGX-1 + MSGX-3
    Text1: { visible: false },
  }), [yards, to]);

  const move = async () => {
    if (fromYard === to) return app.toast("Cars or consists can not be moved from the same yard.", "err");
    if (!to) return app.toast("Please select yard for the car to move", "err");
    setBusy(true);
    try { const r = await movePseudoTrain({ fromYard, fromPosition, toPosition, toYard: to }); app.toast(r.message, r.moved ? "ok" : "err"); }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHIC03I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setTo(pick(yards, i)); }}
      onPress={w => {
        if (w === "Push_Button1") return void move();
        if (w === "Push_Button3") return setTo("");
        if (w === "Push_Button2") return app.back();
      }} />
  );
}
