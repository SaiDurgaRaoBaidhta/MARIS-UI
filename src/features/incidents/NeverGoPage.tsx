/* Vehicle tracking change incident "never go" (old VHCI03I), drawn as the old screen (BoundScreen, widgets bound by their
 * EGL names as VHCI03IConnections bound them): change a car to a never-go status (pbtUpdate, VHCI03IS-VALIDATE2);
 * "Maint. Actions" opens VHVM11I on the incident created (VHCI03IS-OPN-VM). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { neverGo, neverGoOptions, type Maintenance, type NeverGoOptions } from "./trackingChangeApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);

function useKeyQuery(): URLSearchParams {
  const app = useApp();
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  return new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : "");
}

/** VHCI03I – Vehicle Tracking Change Incident Never GO */
export function NeverGoPage() {
  const app = useApp();
  const params = usePageParams<{ carNo: string }>();
  const q = useKeyQuery();
  const [o, setO] = useState<NeverGoOptions | null>(null);
  const [v, setV] = useState({ car: params.carNo ?? q.get("carNo") ?? "", status: "", date: "", time: "", narrative: "" });
  const [current, setCurrent] = useState("");
  const [pass, setPass] = useState<Maintenance | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = (x: NeverGoOptions, car = "") => setV({ car, status: "", date: x.date, time: x.time, narrative: "" });
  // opening (VHCI03IS-INIT): the backend's date and time and the statuses (VHCI03E)
  useEffect(() => { neverGoOptions().then(x => { setO(x); setV(s => ({ ...s, date: x.date, time: x.time })); }).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const change = async () => {
    setBusy(true);
    try {
      const r = await neverGo(v);
      setCurrent(r.status ? `${r.status} ${r.statusDescription}` : "");
      setPass(r.maintenance);
      await app.info(r.message, "Information Message");   // msgRecordsMoved
      if (o) reset(o);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const open = (code: string, label: string, p: Record<string, string>) =>
    app.open({ kind: "screen", key: `egl:${code}${Object.keys(p).length ? `?${new URLSearchParams(p)}` : ""}`, label, params: p });
  const statuses = o?.statuses ?? [];
  const widgets: Record<string, BoundWidget> = {
    txtCarNo: { value: v.car }, txtCurrentStatus: { value: current },
    cmbCarStatus: { items: statuses, selected: [at(statuses, v.status)] },
    txtStatChgDate: { value: v.date }, txtStatChgTime: { value: v.time }, mleNarrative: { value: v.narrative },
    pbtUpdate: { enabled: !busy },
    pbtUpdate1: { enabled: !!o?.canChangeLocation }, pbtUpdate2: { enabled: !!o?.canChangeLocation },
    pbtUpdate3: { enabled: !!pass },
  };
  const F: Record<string, keyof typeof v> = { txtCarNo: "car", txtStatChgDate: "date", txtStatChgTime: "time", mleNarrative: "narrative" };
  return (
    <BoundScreen code="VHCI03I" widgets={widgets} busy={busy}
      onChange={(w, x) => { if (F[w]) setV(s => ({ ...s, [F[w]]: String(x) })); }}
      onSelect={(w, i) => { if (w === "cmbCarStatus") setV(s => ({ ...s, status: statuses[i - 1] ?? "" })); }}
      onPress={w => {
        if (w === "pbtUpdate") return void change();
        if (w === "pbtClear") { if (o) reset(o); setCurrent(""); return; }
        if (w === "pbtUpdate1") return open("VHYT03I", "Change Location", v.car ? { carNo: v.car, whichGui: "VHCI03I" } : { whichGui: "VHCI03I" });
        if (w === "pbtUpdate2") return open("VHCI02I", "CI - Service", v.car ? { carNo: v.car } : {});
        if (w === "pbtUpdate3" && pass) return open("VHVM11I", "Vehicle Parts Status / Mod Tracking", { carNo: pass.car, incdNo: pass.incident, eventStat: pass.status,
          eventType: pass.eventType, dateInitialized: pass.dateInitialized, passFromGui: pass.from });
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
