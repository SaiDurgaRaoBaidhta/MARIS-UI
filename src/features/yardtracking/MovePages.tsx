/* Moving cars on a track (old VHYT11I), changing a car's orientation (VHYT13I) and the yard car list hard copy (VHYT24I), on
 * the clean API (/api/v1/yard-tracking). Each page is the old screen's layout (BoundScreen) with its widgets bound by their
 * EGL names, as VHYT11IConnections … bound them. A window opened from another page (a yard map) gets the old pass values in
 * its key and params (yrdTrkgYrd, yrdSubLoc / fromYrdSubLoc, toYrdSubLoc); closing a child re-reads the track
 * (the old closedWidget -> VHYT11IS-CLEAR-X). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { at, openWindow, pick, text, useLink } from "./bound";
import {
  changeOrientation, fetchMoveTrack, fetchOrientation, fetchYardPrint, moveAction, printYard,
  type MoveAction, type MoveTrack, type Orientation, type PrintOptions,
} from "./moveApi";

/** an old screen colour name as CSS: "SKY BLUE" -> skyblue, X11 "GREY80" -> 80 % grey */
function cssColour(name: string): string | undefined {
  if (!name) return undefined;
  const grey = /^GRE[YA](\d{1,3})$/i.exec(name.replace(/\s+/g, ""));
  if (grey) { const v = Math.round(Number(grey[1]) * 2.55); return `rgb(${v}, ${v}, ${v})`; }
  return name.replace(/\s+/g, "").toLowerCase();
}

/* VHYT11I's 30 slots: position (LABEL-n), car (CAR-NO-n), home yard (HOME-YRD-n), train (CON-n) and status (VEH-STAT-n) */
const POS = ["Push_Button1", "Push_Button11", "Push_Button12", "Push_Button4", "Push_Button14", "Push_Button15", "Push_Button16", "Push_Button17", "Push_Button181",
  "Push_Button19", "Push_Button182", "Push_Button11112", "Push_Button1211", "Push_Button1311", "Push_Button1411", "Push_Button1511", "Push_Button1611", "Push_Button1711",
  "Push_Button18111", "Push_Button191", "Push_Button1821", "Push_Button111111", "Push_Button12111", "Push_Button13111", "Push_Button14111", "Push_Button151111",
  "Push_Button16111", "Push_Button17111", "Push_Button1811111", "Push_Button1911"];
const CAR = ["Text2121211", "Text2131211", "Text2221211", "Text2321211", "Text2421211", "Text2521211", "Text5", "Text2721211", "Text2821211", "Text2921211",
  "Text21212111", "Text213121111", "Text22212111", "Text232121111", "Text2421211111", "Text2521211111", "Text2621211111", "Text2721211111", "Text2821211111",
  "Text2921211111", "Text21212112", "Text213121121", "Text22212112", "Text23212112", "Text24212112", "Text252121121", "Text26212112", "Text27212112",
  "Text282121121", "Text29212112"];
const HOME = ["Text212122", "Text213122", "Text222122", "Text232122", "Text242122", "Text252122", "Text262122", "Text272122", "Text282122", "Text292122",
  "Text2121221", "Text21312211", "Text2221221", "Text2321221", "Text2421221", "Text2521221", "Text2621221", "Text2721221", "Text2821221", "Text2921221",
  "Text2121222", "Text21312221", "Text2221222", "Text2321222", "Text2421222", "Text25212221", "Text2621222", "Text2721222", "Text28212221", "Text2921222"];
const CON = ["Text2121211111", "Text21312111111", "Text2221211111", "Text23212111111", "Text242121111111", "Text252121111111", "Text262121111111",
  "Text272121111111", "Text282121111111", "Text292121111111", "Text212121111", "Text2131211111", "Text222121111", "Text2321211111", "Text24212111111",
  "Text25212111111", "Text26212111111", "Text27212111111", "Text28212111111", "Text29212111111", "Text212121121", "Text2131211211", "Text222121121",
  "Text232121121", "Text242121121", "Text2521211211", "Text262121121", "Text272121121", "Text2821211211", "Text292121121"];
const STAT = ["Push_Button312211", "Push_Button3132113", "Push_Button331211", "Push_Button341211", "Push_Button351211", "Push_Button361211", "Push_Button37121",
  "Push_Button3812", "Push_Button3912", "Push_Button31012", "Push_Button3122111", "Push_Button31321111", "Push_Button3312111", "Push_Button3412111",
  "Push_Button3512111", "Push_Button36121111", "Push_Button371211", "Push_Button38121", "Push_Button391211", "Push_Button310121", "Push_Button3122112",
  "Push_Button31321121", "Push_Button3312112", "Push_Button3412112", "Push_Button3512112", "Push_Button36121121", "Push_Button371212", "Push_Button38122",
  "Push_Button391221", "Push_Button310122"];
const BY_POS = Object.fromEntries(POS.map((w, i) => [w, i + 1]));
const BY_STAT = Object.fromEntries(STAT.map((w, i) => [w, i + 1]));
/** the buttons that run a car-move action */
const ACTIONS: Record<string, MoveAction> = { Push_Button3: "move", Push_Button31: "reverse", Push_Button5: "pseudo-train", Push_Button41: "fix-order",
  Push_Button9: "orientation", Push_Button61: "move-yard", Push_Button6: "print" };

/* what the window keeps while a child window is open over it */
const kept: { key: string; t: MoveTrack | null; page: number; to: string } = { key: "", t: null, page: 1, to: "" };

/** old VHYT11I – Yard Detail Update: click one car or the two ends of a range, then Move (to the "Move to Location" track),
 *  Reverse, Pseudo MT, Fix Order, Orientation, Mve Yrd or Print */
export function CarMovePage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "", track = link.yrdSubLoc ?? link.fromYrdSubLoc ?? "";
  const key = `${yard}|${track}|${link.toYrdSubLoc ?? ""}`;
  const back = kept.key === key;
  const [t, setT] = useState<MoveTrack | null>(back ? kept.t : null);
  const [page, setPage] = useState(back ? kept.page : 1);
  const [to, setTo] = useState(back ? kept.to : link.toYrdSubLoc ?? "");
  const [clicked, setClicked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { key, t, page, to }); }, [key, t, page, to]);

  const load = async (n: number, dest = to) => {
    setBusy(true); setClicked([]);
    try { const r = await fetchMoveTrack(yard, track, dest, n); setT(r); setPage(r.page); setTo(r.toSubLocation); if (r.message.trim()) app.toast(r.message.trim()); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => {                                               // opening, and back from a child window (VHYT11IS-CLEAR-X)
    if (yard && track) void load(back ? kept.page : 1, back ? kept.to : link.toYrdSubLoc ?? "");
    else app.toast("Open a track from a yard update map to move its cars.");
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (action: MoveAction, confirm?: boolean): Promise<void> => {
    setBusy(true);
    try {
      const r = await moveAction(yard, track, to, page, clicked, action, confirm);
      if (r.question) { setBusy(false); return act(action, await app.confirm(r.question)); }   // the old Pseudo-con-message
      setT(r.track); setClicked([]);
      if (r.message.trim()) app.toast(r.message.trim());
      if (r.opens) openWindow(app, r.opens, r.opens, r.with as Record<string, string>);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };

  const locs = (t?.moveTo ?? []).map(l => l.code);
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      Text2: { value: t?.yard ?? yard }, Text1: { value: t?.subLocation ?? track }, Text3: { value: t?.message ?? "" },
      Push_Button2: { enabled: !!t?.previous }, Push_Button21: { enabled: !!t?.next },
      "Drop-down_List1": { items: locs, selected: [at(locs, to)] },
      Push_Button3: { enabled: !!t && clicked.length > 0 },
      Push_Button5: { enabled: !!t?.canPseudoTrain },
      Push_Button61: { visible: !!t?.canMoveYard },
    };
    for (let i = 0; i < 30; i++) {
      const p = t?.positions.find(x => x.slot === i + 1);
      const on = clicked.includes(i + 1);
      w[POS[i]] = { value: p ? String(p.position || p.slot) : `-${i + 1}-`, enabled: !!p?.enabled, ...(on ? { bg: "yellow" } : {}) };
      w[CAR[i]] = { value: p?.carShown ?? "", ...(p?.color ? { bg: cssColour(p.color) } : {}), ...(p?.statusColor ? { fg: cssColour(p.statusColor) } : {}) };
      w[HOME[i]] = { value: p?.homeYard ?? "" };
      w[CON[i]] = { value: p?.pseudoTrain ?? "" };
      w[STAT[i]] = { value: p?.status ?? "", enabled: !!p?.car };
    }
    if (t?.pseudoCaption) for (const l of ["Label5", "Label6", "Label61"]) w[l] = { value: t.pseudoCaption };
    return w;
  }, [t, yard, track, clicked, to, locs]);

  return (
    <BoundScreen code="VHYT11I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setTo(pick(locs, i)); }}
      onPress={w => {
        if (BY_POS[w]) { const s = BY_POS[w]; return setClicked(c => (c.includes(s) ? c.filter(x => x !== s) : [...c, s])); }
        if (BY_STAT[w]) {                                                  // VHYT08IS-SV06-n: the car's status window
          const p = t?.positions.find(x => x.slot === BY_STAT[w]);
          if (p?.car) openWindow(app, "VHSV06I", "VHSV06I", { carNo: p.car });
          return;
        }
        if (w === "Push_Button2" && t?.previous) return void load(page - 1);
        if (w === "Push_Button21" && t?.next) return void load(page + 1);
        if (ACTIONS[w]) return void act(ACTIONS[w]);
        if (w === "Push_Button7") { setClicked([]); setTo(""); return; }
        if (w === "Push_Button8") { setClicked([]); return app.back(); }
      }} />
  );
}

/** old VHYT13I – Change Orientation: a car of the track (VHYT13A), its orientations (VHYT13B), Change (VHYT13E, C, D) */
export function OrientationPage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "", track = link.yrdSubLoc ?? "";
  const [o, setO] = useState<Orientation | null>(null);
  const [mark, setMark] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async (c: string) => {
    setBusy(true);
    try { const r = await fetchOrientation(yard, track, c); setO(r); setMark(r.current); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => { if (yard && track) void load(link.carNo ?? ""); }, [yard, track]);   // eslint-disable-line react-hooks/exhaustive-deps
  const change = async () => {
    if (!o) return;
    setBusy(true);
    try { const r = await changeOrientation(yard, track, o.car, mark); setO(r); setMark(r.current); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const cars = o?.cars ?? [], marks = o?.orientations ?? [];
  const carAt = Math.max(0, cars.findIndex(c => !!o?.car && c.includes(o.car)) + 1);
  const widgets: Record<string, BoundWidget> = {
    "Drop-down_List2": { items: cars, selected: [carAt] },
    "Drop-down_List1": { items: marks, selected: [at(marks, mark)] },
    Text1: { value: o?.message ?? "" },
    pbChange: { enabled: !!o && !!mark && mark !== o.current },
  };
  return (
    <BoundScreen code="VHYT13I" widgets={widgets} busy={busy}
      onSelect={(w, i) => {
        if (w === "Drop-down_List2") void load(pick(cars, i).replace(/[^0-9A-Za-z]/g, ""));   // VHYT13IS-GET-ORIEN
        if (w === "Drop-down_List1") setMark(pick(marks, i));
      }}
      onPress={w => {
        if (w === "pbChange") return void change();
        if (w === "pbReturn") return app.back();
      }} />
  );
}

/** old VHYT24I – Yard Tracking Inventory Report: the printers (WS70A01), Hard Copy (VHYT24A …) */
export function YardPrintPage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "";
  const [o, setO] = useState<PrintOptions | null>(null);
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchYardPrint(yard).then(setO).catch(e => app.toast(text(e), "err")); }, [yard]);   // eslint-disable-line react-hooks/exhaustive-deps
  const printers = o?.printers ?? [];
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: o?.yard || yard },
    cntPrinterdet: { rows: printers.map(p => [p.location, p.name]), selected: [printer] },
    Push_Button21: { enabled: printer > 0 },
  };
  const print = async () => {
    const p = printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      await printYard(yard, p.name);
      setPrinter(0);
      await app.info("The report is sumitted, please go to your local printer to pick up your report", "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHYT24I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "cntPrinterdet") setPrinter(i); }}
      onPress={w => {
        if (w === "Push_Button21") return void print();
        if (w === "Push_Button11") { setPrinter(0); return app.back(); }
      }} />
  );
}
