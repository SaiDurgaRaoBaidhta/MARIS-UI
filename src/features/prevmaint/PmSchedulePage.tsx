/* PM scheduling / rescheduling (old VHPMS01I) on the clean API (/api/v1/preventive-maintenance/schedule), drawn as the old
 * screen (BoundScreen) with its widgets bound by their EGL names (tools/egl-connections.mjs VHPMS01I). */
import { useEffect, useState } from "react";
import { BoundScreen } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { fetchPmDescription, fetchScheduleOptions, savePmSchedule, type ScheduleOptions } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** VHPMS01I – PM Scheduling / Rescheduling */
export function PmSchedulePage() {
  const app = useApp();
  const [opts, setOpts] = useState<ScheduleOptions | null>(null);
  const [option, setOption] = useState(1);
  const [car, setCar] = useState("");
  const [pmType, setPmType] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchScheduleOptions().then(setOpts).catch(e => app.toast(text(e), "err")); }, [app]);

  /** VHPMS01IS-PM (txtPMType losing focus: VHPMSA2, VHPMSA1): the PM type's description */
  const describe = async () => {
    if (!car.trim() || !pmType.trim()) return;
    try { const d = await fetchPmDescription(car.trim(), pmType.trim()); setPmType(d.pmType); setDescription(d.description); } catch { setDescription(""); }
  };
  /** VHPMS01IS-SAVE (VHPMSA3, VHXREVA, VHPMS): its checks' messages are the old prompts */
  const save = async () => {
    setBusy(true);
    try { const r = await savePmSchedule(car.trim(), pmType.trim(), option); await app.info(r.message, "Information Message"); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  /** VHPMS01IS-INIT (opening and Clear) */
  const clear = () => { setCar(""); setPmType(""); setDescription(""); setOption(1); };
  // VHPMS01IS-OPT: the Save button's caption is the option's (Schedule / Reschedule)
  const caption = opts?.options.find(o => o.option === option)?.button || (option === 1 ? "Schedule" : "Reschedule");
  return (
    <BoundScreen code="VHPMS01I" busy={busy} widgets={{
      gpbPMOption: { selected: [option] }, txtCarNo: { value: car }, txtPMType: { value: pmType },
      Text1: { value: description, visible: false }, pbtSave: { value: caption },
    }}
      onChange={(w, v) => { if (w === "txtCarNo") setCar(String(v)); if (w === "txtPMType") setPmType(String(v).toUpperCase()); }}
      onCommit={w => { if (w === "txtPMType") void describe(); }}
      onSelect={(w, i) => { if (w === "gpbPMOption") setOption(i); }}
      onPress={w => {
        if (w === "pbtSave") return void save();
        if (w === "pbtClear") return clear();
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
