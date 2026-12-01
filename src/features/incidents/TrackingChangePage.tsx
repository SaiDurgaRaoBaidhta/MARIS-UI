/* Vehicle tracking change incident (old VHCI02I), drawn as the old screen (BoundScreen, widgets bound by their EGL names as
 * VHCI02IConnections bound them): pick an action (rbtActions), list a car's incidents for it (pbtList), mark them in the
 * Change column and apply the action (pbtUpdate). The old table's Change column was typed into; the frame's tables are not
 * editable, so the selected row's Change value is typed in a small field under the screen. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { applyChange, listIncidents, trackingChangeOptions, type Listing, type TrackingChangeOptions } from "./trackingChangeListApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);

/** the screen key's query (a link may carry ?carNo=…) */
function useKeyQuery(): URLSearchParams {
  const app = useApp();
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  return new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : "");
}

type Form = { date: string; time: string; narrative: string; pmLocation: string; pmTeam: string };

/* what the page shows, kept while a child screen is open over it */
type Kept = { action: number; status: string; car: string; list: Listing | null; marks: Record<string, string>; sel: number; f: Form | null; child: boolean };
const START: Kept = { action: 1, status: "", car: "", list: null, marks: {}, sel: 0, f: null, child: false };
let kept: Kept = { ...START };
/** a fresh opening starts empty; coming back from a child screen shows what was there */
const restored = () => { if (!kept.child) kept = { ...START }; kept.child = false; return { ...kept }; };

/** VHCI02I – Vehicle Tracking Change Incident */
export function TrackingChangePage() {
  const app = useApp();
  const params = usePageParams<{ carNo: string }>();
  const q = useKeyQuery();
  const [k] = useState(restored);
  const [o, setO] = useState<TrackingChangeOptions | null>(null);
  const [action, setAction] = useState(k.action);
  const [status, setStatus] = useState(k.status);
  const [car, setCar] = useState(params.carNo ?? q.get("carNo") ?? k.car);
  const [list, setList] = useState<Listing | null>(k.list);
  const [marks, setMarks] = useState<Record<string, string>>(k.marks);
  const [sel, setSel] = useState(k.sel);
  const [f, setF] = useState<Form>(k.f ?? { date: "", time: "", narrative: "", pmLocation: "", pmTeam: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { Object.assign(kept, { action, status, car, list, marks, sel, f }); }, [action, status, car, list, marks, sel, f]);
  const fresh = (x: TrackingChangeOptions) => setF({ date: x.date, time: x.time, narrative: "", pmLocation: "", pmTeam: "" });
  // opening (VHCI01IS-INIT): the backend's date and time, the actions, the statuses and the default status
  useEffect(() => {
    trackingChangeOptions().then(x => { setO(x); if (!k.f) { setStatus(x.defaultStatus); fresh(x); } }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const say = (m: string, kind: "ok" | "err" = "ok") => { if (m) app.toast(m, kind); };
  // VHCI01IS-CAR-STAT: a new action clears the list; Car Status shows the status list and defaults it
  const pick = (a: number) => { setAction(a); setList(null); setMarks({}); setSel(0); if (o) setStatus(a === 1 ? o.defaultStatus : ""); setF(x => ({ ...x, narrative: "", pmLocation: "" })); };
  const show = async () => {
    setBusy(true);
    try {
      const l = await listIncidents({ action, status: action === 1 ? status : "", car });
      setList(l); setMarks({}); setSel(l.rows.length ? 1 : 0); say(l.message);
    } catch (e) { say(text(e), "err"); } finally { setBusy(false); }
  };
  const rows = list?.rows ?? [];
  const chosen = sel ? rows[sel - 1] : undefined;
  const change = async () => {
    setBusy(true);
    try {
      const r = await applyChange({ action, status: action === 1 ? status : "", car, changes: marks, ...f, selected: chosen?.incident ?? "" });
      say(r.message);
      if (list) setList({ ...r.listing, currentStatus: r.currentStatus || list.currentStatus, heading: list.heading });
      setMarks({}); setSel(0);
    } catch (e) { say(text(e), "err"); } finally { setBusy(false); }
  };
  const open = (code: string, label: string, p: Record<string, string>) => { kept.child = true;
    app.open({ kind: "screen", key: `egl:${code}${Object.keys(p).length ? `?${new URLSearchParams(p)}` : ""}`, label, params: p }); };

  const pm = action === 1 && (status === "PM" || status === "GO");      // VHCI01IS-CHK-PM
  const noNarrative = action === 3 || action === 7;                     // DI and MI take no narrative
  const statuses = o?.statuses ?? [];
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    rbtActions: { items: o?.actions, selected: [action] },
    ddlStatus: { items: statuses, selected: [at(statuses, status)], visible: action === 1 },
    txtCarNo: { value: car }, txtCurrentStatus: { value: list?.currentStatus ?? "" },
    txtStatChgDate: { value: f.date }, txtStatChgTime: { value: f.time },
    txtPMLoc: { value: f.pmLocation, enabled: pm && !noNarrative }, Text1: { value: f.pmTeam, enabled: pm },
    mleNarrative: { value: f.narrative, enabled: !noNarrative },
    // columns: Incd No, Ref # (TRKG-REF-NO: not in the clean API), Event Type, Status, Date, Symp, Change
    cntIncdInfo: { rows: rows.map(r => [r.incident, "", `${r.eventType} ${r.eventSubType}`.trim(), r.status, r.date, r.symptom, marks[r.incident] ?? r.change]), selected: [sel] },
    pbtUpdate: { enabled: !!list?.changeEnabled && !busy },
    pbtList: { enabled: !busy },
    pbtUpdate1: { enabled: !!o?.canChangeLocation }, pbtUpdate2: { enabled: !!o?.canChangeLocation },
    pbtUpdate3: { enabled: !!list && !!car },
  }), [o, action, statuses, status, car, list, f, pm, noNarrative, rows, marks, sel, busy]);

  const F: Record<string, keyof Form> = { txtStatChgDate: "date", txtStatChgTime: "time", txtPMLoc: "pmLocation", Text1: "pmTeam", mleNarrative: "narrative" };
  return (
    <BoundScreen code="VHCI02I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtCarNo") setCar(String(v)); else if (F[w]) setF(x => ({ ...x, [F[w]]: String(v) })); }}
      onSelect={(w, i) => {
        if (w === "rbtActions") return pick(i);
        if (w === "ddlStatus") { setStatus(statuses[i - 1] ?? ""); setList(null); setSel(0); return; }
        if (w === "cntIncdInfo") setSel(i);
      }}
      onPress={w => {
        if (w === "pbtList") return void show();
        if (w === "pbtUpdate") return void change();
        if (w === "pbtClear") { setList(null); setMarks({}); setSel(0); setCar(""); if (o) { fresh(o); setAction(1); setStatus(o.defaultStatus); } return; }
        // VHCI01IS-CHG-LOC -> VHYT03I, VHCI01IS-NGO -> VHCI03I, VHCI02IS-OPN-VM -> VHVM11I
        if (w === "pbtUpdate1") return open("VHYT03I", "Change Location", car ? { carNo: car, whichGui: "VHCI02I" } : { whichGui: "VHCI02I" });
        if (w === "pbtUpdate2") return open("VHCI03I", "CI - Never Go", car ? { carNo: car } : {});
        if (w === "pbtUpdate3") return open("VHVM11I", "Vehicle Parts Status / Mod Tracking", { carNo: car, passFromGui: o?.maintenanceFrom ?? "VHCI02" });
        if (w === "pbtReturn") { kept = { ...START }; return app.back(); }
      }}>
      {chosen && (
        <p className="wv-note">
          <label>{list?.heading || "Change"} for {chosen.incident}{" "}
            <input aria-label={`${list?.heading || "Change"} ${chosen.incident}`} value={marks[chosen.incident] ?? chosen.change} maxLength={4} size={6}
              onChange={e => setMarks(m => ({ ...m, [chosen.incident]: e.target.value }))} />
          </label>{" "}
          <button type="button" onClick={() => open("VHNAR02I", "Incident Narrative", { incdNo: chosen.incident })}>Narrative</button>
        </p>
      )}
    </BoundScreen>
  );
}
