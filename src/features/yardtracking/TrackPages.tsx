/* One track's cars (old VHYT08I) and the windows it opens: the report printer (VHYT02I), a car's move reason (VHYT06I) and
 * fixing the order of the cars (VHYT14I), on the clean API (/api/v1/yard-tracking). Each page is the old screen's layout
 * (BoundScreen) with its widgets bound by their EGL names, as VHYT08IConnections … bound them (tools/egl-connections.mjs).
 * A window opened from another page (a yard map, the track) gets the old pass values (yrdTrkgYrd, yrdSubLoc, carNo, posnNo)
 * in its key and params; closing a child re-reads the track (the old closedWidget -> VHYT08IS-CK-USER / INIT-X). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { at, openWindow, pick, text, useLink } from "./bound";
import { slotWidgets } from "./trackSlots";
import {
  changeReason, fetchFixOrder, fetchReason, fetchReportOptions, fetchTrack, fixOrder, printTrackReport, trackAction,
  type FixView, type ReasonView, type ReportOptions, type Track, type TrackAction,
} from "./trackApi";

const SLOTS = Array.from({ length: 30 }, (_, i) => ({ slot: i + 1, ...slotWidgets(i + 1) }));
const BY_POS = Object.fromEntries(SLOTS.map(x => [x.pos, x.slot]));
const BY_STAT = Object.fromEntries(SLOTS.map(x => [x.stat, x.slot]));

/* what the track window keeps while a child window is open over it */
const kept: { key: string; t: Track | null; page: number } = { key: "", t: null, page: 1 };

/** old VHYT08I – Yard Detail Inquiry: click positions, then Change Reason, Fix Order, Move Car or Move Yrd */
export function TrackPage() {
  const app = useApp();
  const link = useLink();
  const linked = !!(link.yrdTrkgYrd && link.yrdSubLoc);
  // opened on its own (not from a map): the yard and track are typed into Text2 / Text1, shown when Text1 loses focus
  const [typed, setTyped] = useState({ yard: "", track: "", shown: "" });
  const yard = linked ? link.yrdTrkgYrd : typed.yard, track = linked ? link.yrdSubLoc : typed.track;
  const key = linked ? `${yard}|${track}` : `typed|${typed.shown}`;
  const [t, setT] = useState<Track | null>(kept.key === key ? kept.t : null);
  const [page, setPage] = useState(kept.key === key ? kept.page : 1);
  const [clicked, setClicked] = useState<number[]>([]);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { key, t, page }); }, [key, t, page]);

  const load = async (p: number) => {
    setBusy(true); setClicked([]);
    try { const r = await fetchTrack(yard, track, p); setT(r); setPage(r.page); if (r.message.trim()) app.toast(r.message.trim()); }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  // opening (VHYT08IS-CK-USER .. INIT) and back from a child window: read the track again
  useEffect(() => {
    if (yard && track && (linked || typed.shown)) void load(kept.key === key ? kept.page : 1);
    else if (!linked) app.toast("Type a yard and a track (or open a track from a yard map) to see its cars.");
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (action: TrackAction) => {
    setBusy(true);
    try {
      const r = await trackAction(yard, track, page, clicked, action, to || undefined);
      setT(r.track); setClicked([]);
      if (r.message.trim()) app.toast(r.message.trim());
      if (r.opens) openWindow(app, r.opens, r.opens, r.with);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };

  const locs = (t?.locations ?? []).map(l => l.code);
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      Text2: { value: linked ? t?.yard ?? yard : typed.yard }, Text1: { value: linked ? t?.subLocation ?? track : typed.track, ...(linked ? {} : { enabled: true }) },
      Push_Button2: { enabled: !!t?.previous }, Push_Button21: { enabled: !!t?.next },
      Push_Button1: { enabled: !!t?.userMayChange },
      "Drop-down_List1": { items: locs, selected: [at(locs, to)] },
    };
    for (const s of SLOTS) {
      const p = t?.positions.find(x => x.slot === s.slot);
      const on = clicked.includes(s.slot);
      w[s.pos] = { value: p ? String(p.position || "") : "", enabled: !!p && p.position > 0, ...(on ? { bg: "yellow" } : {}) };
      w[s.car] = { value: p?.carShown ?? "", ...(p?.usable ? { bg: "skyblue" } : {}), ...(p?.alert ? { fg: "red" } : {}) };
      w[s.home] = { value: p?.homeYard ?? "" };
      w[s.con] = { value: p?.pseudoTrain ?? "" };
      w[s.stat] = { value: p?.status ?? "", enabled: !!p?.car };
    }
    return w;
  }, [t, yard, track, clicked, to, locs, linked, typed]);

  return (
    <BoundScreen code="VHYT08I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (linked) return;
        if (w === "Text2") setTyped(x => ({ ...x, yard: String(v).toUpperCase().trim() }));
        if (w === "Text1") setTyped(x => ({ ...x, track: String(v).toUpperCase().trim() }));
      }}
      onCommit={w => { if (!linked && (w === "Text1" || w === "Text2") && typed.yard && typed.track) setTyped(x => ({ ...x, shown: `${x.yard}|${x.track}` })); }}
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
        if (w === "Push_Button1") return void act("change-reason");
        if (w === "Push_Button412") return void act("fix-order");
        if (w === "Push_Button42") return void act("move-car");
        if (w === "Push_Button41") return void act("move-yard");
        if (w === "Push_Button411") return openWindow(app, "VHYT02I", "Yard Detail Report", { yrdTrkgYrd: t?.yard ?? yard, yrdSubLoc: t?.subLocation ?? track });
        if (w === "Push_Button4") { setClicked([]); setTo(""); return; }
        if (w === "Push_Button6") { setClicked([]); return app.back(); }
      }} />
  );
}

/** old VHYT02I – the yard tracking report: printers (WS70A01), yards and their tracks (VHYT02B), Hard Copy (VHYT02A) */
export function TrackReportPage() {
  const app = useApp();
  const link = useLink();
  const [o, setO] = useState<ReportOptions | null>(null);
  const [yard, setYard] = useState(link.yrdTrkgYrd ?? "");
  const [track, setTrack] = useState(link.yrdSubLoc ?? "");
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);
  const options = (y: string) => fetchReportOptions(y).then(r => { setO(r); return r; }).catch(e => { app.toast(text(e), "err"); return null; });
  useEffect(() => { void options(yard).then(r => { if (r && !yard) setYard(r.yard); }); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const yards = o?.yards ?? [], tracks = o?.subLocations ?? [], printers = o?.printers ?? [];
  const widgets: Record<string, BoundWidget> = {
    "Drop-down_List1": { items: yards, selected: [at(yards, yard)] },
    "Drop-down_List2": { items: tracks, selected: [at(tracks, track)] },
    cntPrinterdet: { rows: printers.map(p => [p.description, p.vtam]), selected: [printer] },
    Push_Button1: { enabled: printer > 0 },
  };
  const print = async () => {
    const p = printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      await printTrackReport(yard, track, p.vtam);
      setPrinter(0);
      await app.info("The report is sumitted, please go to your local printer to pick up your report", "Information Message");
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHYT02I" widgets={widgets} busy={busy}
      onSelect={(w, i) => {
        if (w === "cntPrinterdet") setPrinter(i);
        if (w === "Drop-down_List2") setTrack(pick(tracks, i));
        if (w === "Drop-down_List1") { const y = pick(yards, i); setYard(y); setTrack(""); void options(y); }   // VHYT02IS-INIT-A
      }}
      onPress={w => {
        if (w === "Push_Button1") return void print();
        if (w === "Push_Button121") { setPrinter(0); setTrack(""); return; }
        if (w === "Push_Button11") { setPrinter(0); return app.back(); }
      }} />
  );
}

const reasonText = (code: string, desc: string) => (code || desc ? `${code.padEnd(4)} ${desc}`.trimEnd() : "");

/** old VHYT06I – a car's move reason (VHYT06A list, VHYT06B car), Update to a new one (VHYT06C, VHYT06D, VHYT06E) */
export function MoveReasonPage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "", track = link.yrdSubLoc ?? "", car = link.carNo ?? "", position = Number(link.posnNo ?? 0);
  const [v, setV] = useState<ReasonView | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetchReason(yard, track, car, position).then(r => { setV(r); setMsg(r.message); }).catch(e => app.toast(text(e), "err"));
  }, [yard, track, car, position]);   // eslint-disable-line react-hooks/exhaustive-deps
  const reasons = (v?.reasons ?? []).map(r => reasonText(r.code, r.description));
  const codes = (v?.reasons ?? []).map(r => r.code);
  const c = v?.car;
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: c?.car ?? car }, Text31: { value: c?.yard ?? yard }, Text4: { value: c?.subLocation ?? track },
    Text2: { value: c ? String(c.position) : link.posnNo ?? "" }, Text5: { value: c?.orientation ?? "" }, Text7: { value: c?.status ?? "" },
    Text3: { value: c ? reasonText(c.reasonCode, c.reasonDescription) : "" }, Text6: { value: msg },
    "Drop-down_List1": { items: reasons, selected: [at(codes, code)] },
    Push_Button1: { enabled: !!c && !!code }, Push_Button2: { enabled: !!code || !!msg },
  };
  const update = async () => {
    if (!c) return;
    setBusy(true);
    try { const r = await changeReason(yard, track, car, position, code); setMsg(r.message); setV(x => (x ? { ...x, car: r.car } : x)); if (r.updated) setCode(""); }
    catch (e) { setMsg(text(e)); app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHYT06I" widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === "Drop-down_List1") setCode(i > 0 ? codes[i - 1] ?? "" : ""); }}
      onPress={w => {
        if (w === "Push_Button1") return void update();
        if (w === "Push_Button2") { setCode(""); setMsg(""); return; }
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** old VHYT14I – insert a car before or after another car of the track (VHYT14A list; VHYT14B, F, D, C, E on Fix Order) */
export function FixOrderPage() {
  const app = useApp();
  const link = useLink();
  const yard = link.yrdTrkgYrd ?? "", track = link.yrdSubLoc ?? "", position = Number(link.posnNo ?? 0);
  const [v, setV] = useState<FixView | null>(null);
  const [car, setCar] = useState(0);
  const [relative, setRelative] = useState(0);
  const [after, setAfter] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetchFixOrder(yard, track, position).then(r => { setV(r); setCar(r.selected); setRelative(r.selected); setMsg(r.message); }).catch(e => app.toast(text(e), "err"));
  }, [yard, track, position]);   // eslint-disable-line react-hooks/exhaustive-deps
  const cars = (v?.cars ?? []).map(c => c.car);
  const fix = async (confirm: boolean) => {
    setBusy(true);
    try {
      const r = await fixOrder({ yard, subLocation: track, position, carIndex: car, relativeIndex: relative, after, confirm });
      if (r.question) { setBusy(false); if (await app.confirm(r.question)) await fix(true); return; }   // the old CAR-IN-CON … prompts
      setMsg(r.message); setV(r.track); setCar(r.track.selected || 1); setRelative(r.track.selected || 1);
    } catch (e) { setMsg(text(e)); app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const widgets: Record<string, BoundWidget> = {
    "Drop-down_List2": { items: cars, selected: [car] },
    "Drop-down_List1": { items: cars, selected: [relative] },
    Radio_Button_Set1: { selected: [after ? 2 : 1] },
    Text1: { value: msg },
  };
  return (
    <BoundScreen code="VHYT14I" widgets={widgets} busy={busy}
      onSelect={(w, i) => {
        if (w === "Drop-down_List2") setCar(i);
        if (w === "Drop-down_List1") setRelative(i);
        if (w === "Radio_Button_Set1") setAfter(i === 2);
      }}
      onPress={w => {
        if (w === "pbChangeOrder") return void fix(false);
        if (w === "pbReturn") return app.back();
      }} />
  );
}

