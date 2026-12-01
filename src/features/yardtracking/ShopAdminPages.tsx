/* The shop administration maps (old VHYT10I Hayward shop, VHYT95I Richmond shop) and the shop car move they open (old
 * VHYT03I, with its reason check window VHYT42I) on the clean API.
 * - the map: every track and spot of the old map, the cars with the old label and home-yard colour. Two clicks move a
 *   car: the first picks it, the second the place it goes to (the server replays the old map's own click rules and
 *   says when the move window opens, and with what). SV/HV, CI - Service, CI - Never Go, Yard Map, Reports, Change
 *   Reason and Print open their old screens by screen code.
 * - the move (VHYT03I, drawn as the old screen with BoundScreen): the car, its current reason, a new reason and a new shop
 *   location; Update. When the reason did not change the old reason check window (VHYT42I) opens over it first. */
import { useCallback, useEffect, useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { useLink } from "./bound";
import {
  fetchShopMap, openMove, selectSpots, updateMove, type MoveContext, type MoveView, type ShopCar, type ShopMap,
} from "./shopAdminApi";

const button = "h-9 rounded-lg border border-slate-300 px-4 font-semibold disabled:opacity-50 dark:border-line-dark";
const panel = "mx-2 mb-6 rounded-2xl border border-slate-200 bg-white p-4 dark:border-line-dark dark:bg-panel-dark";
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const query = (params: Record<string, string | number>) => "?" + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();

/** an old screen colour name as CSS ("DARK ORANGE" -> darkorange) */
const css = (name: string | null) => (name ? name.replace(/\s+/g, "").toLowerCase() : undefined);

function Note({ text, error }: { text: string; error?: boolean }) {
  if (!text) return null;
  return <p role={error ? "alert" : "status"} className={`mb-3 rounded-lg px-3 py-2 ${error ? "bg-red-50 text-red-800" : "bg-slate-50 text-slate-700"}`}>{text}</p>;
}

export function ShopAdminMapPage({ map, code, title }: { map: string; code: string; title: string }) {
  const app = useApp();
  const [data, setData] = useState<ShopMap | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [clicks, setClicks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true); setError(""); setClicks([]); setNote("");
    try { setData(await fetchShopMap(map)); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }, [map]);
  useEffect(() => { void load(); }, [load]);

  const open = (screen: string, params: Record<string, string | number> = {}) =>
    app.open({ kind: "screen", key: "egl:" + screen + (Object.keys(params).length ? query(params) : ""), label: screen });
  const yard = data?.yard ?? "";
  const picked = clicks.length ? data?.cars.find(c => `${c.track}/${c.position}` === clicks[0]) : undefined;

  const click = async (spot: string) => {
    const next = [...clicks, spot];
    try {
      const s = await selectSpots(map, next);
      setNote(s.message);
      if (s.open) { setClicks([]); open(s.open, s.params); }
      else setClicks(next.length >= 2 ? [] : next);
    } catch (e) { setError(message(e)); }
  };

  const byKey = new Map<string, ShopCar>();
  for (const c of data?.cars ?? []) byKey.set(`${c.track}/${c.position}`, c);
  const tracks = new Map<string, number[]>();
  for (const s of data?.spots ?? []) tracks.set(s.track, [...(tracks.get(s.track) ?? []), s.position]);
  const carParams = { carNo: picked?.car ?? "", whichGuiFrom: code, yrdTrkgYrd: yard };

  return (
    <>
      <PageHead title={title} code={code} />
      <section aria-label="Shop map" className={panel}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => void load()}>Refresh</button>
          <button type="button" className={button} disabled={!picked} onClick={() => open("VHSV06I", { carNo: picked?.car ?? "" })}>SV / HV</button>
          <button type="button" className={button} onClick={() => open("VHCI02I", carParams)}>CI - Service</button>
          <button type="button" className={button} onClick={() => open("VHCI03I", carParams)}>CI - Never Go</button>
          <button type="button" className={button} onClick={() => open("VHYT06I", { yrdTrkgYrd: yard })}>Change Reason</button>
          <button type="button" className={button} onClick={() => open("VHYT07I")}>Yard Map</button>
          <button type="button" className={button} onClick={() => open("VHYTM3I", { yrdTrkgYrd: yard })}>Reports</button>
          {data && <button type="button" className={button} onClick={() => open("VHYT27I", { whichReport: data.report.whichReport, yrdTrkgYrd: data.report.yard })}>Print</button>}
          {data && <p className="text-sm text-slate-600">{data.cars.length} car{data.cars.length === 1 ? "" : "s"} in yard {yard}</p>}
          {!data && !error && <p role="status" className="text-slate-500">Loading the map from MARIS…</p>}
        </div>
        <Note text={error} error />
        <Note text={note} />
        {clicks.length === 1 && <p className="mb-2 text-sm text-slate-600">Now choose where {picked ? `car ${picked.car}` : "the car"} goes.</p>}
        <div className="flex flex-col gap-2 overflow-x-auto">
          {[...tracks.entries()].map(([t, positions]) => (
            <div key={t} role="group" aria-label={`Track ${t}`} className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-[13px] font-semibold text-slate-600">{t}</span>
              <ol className="flex gap-1">
                {positions.map(p => {
                  const key = `${t}/${p}`, car = byKey.get(key);
                  const clickable = data?.spots.find(s => s.track === t && s.position === p)?.clickable ?? false;
                  return (
                    <li key={p} className="min-w-14">
                      <button type="button" disabled={!clickable} aria-pressed={clicks.includes(key)}
                              aria-label={car ? `Car ${car.car}` : `${t} spot ${p}`} onClick={() => void click(key)}
                              style={car ? { color: css(car.colour) } : undefined}
                              title={car ? `Car ${car.car}, consist ${car.consist || "-"}, ${car.status}, home yard ${car.homeYard}` : undefined}
                              className={`h-7 w-full rounded border px-1 text-center font-mono text-[12px] font-bold ${car ? "border-slate-400" : "border-dashed border-slate-300"} ${clicks.includes(key) ? "ring-2 ring-bart-600" : ""}`}>
                        {car?.label ?? ""}
                      </button>
                    </li>);
                })}
              </ol>
            </div>))}
        </div>
      </section>
    </>
  );
}

/* what the car move window keeps while its reason check (VHYT42I) is open over it, and that window's answer */
const move: { key: string; view: MoveView | null; car: string; reason: string; location: string; compress: string; answer: "" | "keep" | "change"; reasonShown: string; child: boolean } =
  { key: "", view: null, car: "", reason: "", location: "", compress: "", answer: "", reasonShown: "", child: false };

/** old VHYT03I – Vehicle Shop Location Change: the car (VHYT03D, E, F), its current reason, a new reason (VHYT03A) and shop
 *  location (VHYT03B); Update writes (VHYT03G / VHYT03H) after the reason check window (VHYT42I) when the reason is the same */
export function ShopMovePage() {
  const app = useApp();
  const q = useLink();
  const context: MoveContext = {
    carNo: q.carNo ?? "", yrdTrkgYrd: q.yrdTrkgYrd ?? "", yrdSubLoc: q.yrdSubLoc ?? "", newYrdLoc: q.newYrdLoc ?? "",
    carNo2: q.carNo2 ?? "", posnNoFrom: Number(q.posnNoFrom ?? 0), posnNoTo: Number(q.posnNoTo ?? 0), whichGui: q.whichGui ?? "",
  };
  const ctxKey = JSON.stringify(context);
  const [back] = useState(() => move.child && move.key === ctxKey && !!move.view);   // back from VHYT42I
  const [view, setView] = useState<MoveView | null>(back ? move.view : null);
  const [car, setCar] = useState(back ? move.car : "");
  const [reason, setReason] = useState(back ? move.reason : "");
  const [location, setLocation] = useState(back ? move.location : "");
  const [compress, setCompress] = useState(back ? move.compress : "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(move, { key: ctxKey, view, car, reason, location, compress }); }, [ctxKey, view, car, reason, location, compress]);

  const load = async (typed?: string) => {
    setBusy(true);
    try {
      const v = await openMove(JSON.parse(ctxKey) as MoveContext, typed);
      setView(v); setCar(v.carNo); setReason(v.selectedReason ?? ""); setLocation(v.selectedLocation ?? ""); setMsg(v.message);
    } catch (e) { setMsg(message(e)); app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  const update = async (reasonUnchanged: boolean) => {
    setBusy(true);
    try {
      const r = await updateMove(context, { carNo: car !== view?.carNo ? car : undefined, reason, location, compress, reasonUnchanged });
      if (r.question) {                                                    // VHYT03IW-TRIGGER OPEN-VHYT42I
        move.answer = ""; move.reasonShown = r.question.reason ?? ""; move.child = true;
        app.open({ kind: "screen", key: "egl:VHYT42I", label: r.question.title || "VHYT42I", params: { reason: r.question.reason ?? "", text: r.question.text } });
        return;
      }
      setMsg(r.message); if (r.message.trim()) app.toast(r.message.trim());
    } catch (e) { setMsg(message(e)); app.toast(message(e), "err"); } finally { setBusy(false); }
  };
  useEffect(() => {
    move.child = false;
    if (!back) { void load(); return; }
    const a = move.answer; move.answer = "";
    if (a === "keep") void update(true);                                   // VHYT42I closed -> VHYT03IS-VHYT42
  }, [ctxKey]);   // eslint-disable-line react-hooks/exhaustive-deps

  const reasons = (view?.reasons ?? []).map(r => r.text), rcodes = (view?.reasons ?? []).map(r => r.code);
  const locs = (view?.locations ?? []).map(l => l.text), lcodes = (view?.locations ?? []).map(l => l.code);
  const dirs = ["NORTH", "SOUTH"];
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: car }, Text5: { value: view?.orientation ?? "" }, Text7: { value: view?.status ?? "" },
    Text3: { value: view?.yard ?? "" }, Text4: { value: view?.location ?? "" }, CrntRsnCD_txt: { value: view?.currentReason ?? "" },
    Text6: { value: msg },
    NRsnCD_Drpwn: { items: reasons, selected: [Math.max(0, rcodes.indexOf(reason) + 1)] },
    "Drop-down_List2": { items: locs, selected: [Math.max(0, lcodes.indexOf(location) + 1)] },
    EmptySpace_lbl1: { value: view?.insertLabel[0] ?? "" }, EmptySpace_lbl2: { value: view?.insertLabel[1] ?? "" },
    Radio_Button_Set1: { selected: [Math.max(0, dirs.indexOf(compress) + 1)], visible: !!view?.compressAsked },
    Group_Box3: { visible: !!view?.compressAsked },
    Push_Button1: { enabled: !!view && (!!reason || !!location) },
    Push_Button6: { enabled: !!view?.carNo },
  };
  return (
    <BoundScreen code="VHYT03I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setCar(String(v).toUpperCase()); }}
      onCommit={w => { if (w === "Text1" && car !== view?.carNo) void load(car); }}   // VHYT03IS-CHECK-CAR
      onSelect={(w, i) => {
        if (w === "NRsnCD_Drpwn") setReason(i > 0 ? rcodes[i - 1] ?? "" : "");
        if (w === "Drop-down_List2") setLocation(i > 0 ? lcodes[i - 1] ?? "" : "");
        if (w === "Radio_Button_Set1") setCompress(dirs[i - 1] ?? "");
      }}
      onPress={w => {
        if (w === "Push_Button1") return void update(false);
        if (w === "Push_Button2") { setReason(""); setLocation(""); setCompress(""); setMsg(""); return; }
        if (w === "Push_Button6" && view?.carNo) return app.open({ kind: "screen", key: `egl:VHSV06I?carNo=${view.carNo}`, label: "VHSV06I", params: { carNo: view.carNo } });
        if (w === "Push_Button4111") return app.open({ kind: "screen", key: `egl:VHCI02I${query({ carNo: car, whichGuiFrom: "VHYT03I", yrdTrkgYrd: context.yrdTrkgYrd })}`, label: "VHCI02I" });
        if (w === "Push_Button511") return app.open({ kind: "screen", key: `egl:VHCI03I${query({ carNo: car, whichGuiFrom: "VHYT03I", yrdTrkgYrd: context.yrdTrkgYrd })}`, label: "VHCI03I" });
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** old VHYT42I – Reason Code Change Verification Window, over the car move: "Reason Is Not Changing" updates with the
 *  reason as it is (VHYT42IS, then the car move's VHYT03IS-VHYT42), "Change Reason" goes back to choose one */
export function ReasonCheckPage() {
  const app = useApp();
  const p = useLink();
  const widgets: Record<string, BoundWidget> = { RsnCD_txt: { value: p.reason ?? move.reasonShown } };
  return (
    <BoundScreen code="VHYT42I" widgets={widgets}
      onPress={w => {
        if (w === "RsnNotChged_btn") { move.answer = "keep"; return app.back(); }
        if (w === "RsnIsChged_btn") { move.answer = "change"; return app.back(); }
      }} />
  );
}
