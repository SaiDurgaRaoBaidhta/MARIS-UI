/* Car status / history inquiry, drawn as the old screens: VHSV07I asks for the car; Display (VHSV07IS-DISPLAY) opens
 * VHSV06I, whose VHSV06IS-RETDATA (VHSV06F, VHSV06A) and M-REASON (VHSV06B) read the car (/car-inquiry/{car}); an incident at
 * a time (Prv / Nxt: VHSV06N narrative and consist, VHSV06C repairs), a repair at a time (VHNARY, VHSV06D). Closing VHSV06I
 * clears VHSV07I (closedWidget -> Clear). Print opens the car history print window VHYT22I. */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { carInquiry, carInquiryIncident, carInquiryRepair, carInquiryRepairs, type CarInquiry, type Repair, type RepairDetails } from "./api";
import { text } from "./bound";
import { toMdy } from "./dates";

/** VHSV07I – the car to inquire on */
export function CarInquiryPage() {
  const app = useApp();
  const [car, setCar] = useState("");
  const [busy, setBusy] = useState(false);
  const display = async () => {
    setBusy(true);
    try {
      const r = await carInquiry(car.trim());
      app.open({ kind: "screen", key: "egl:VHSV06I", label: r.title || "Status / History Vehicle", params: { inquiry: r, car: car.trim() } });
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHSV07I" widgets={{ Text1: { value: car } }} busy={busy}
      onChange={(w, v) => { if (w === "Text1") setCar(String(v)); }}
      onPress={w => {
        if (w === "Push_Button1") return void display();
        if (w === "Push_Button2") return setCar("");
        if (w === "Push_Button3") return app.back();
      }} />
  );
}

/** VHSV06I – Status / History Vehicle – Inquiry */
export function CarInquiryReportPage() {
  const app = useApp();
  const { inquiry, car = "" } = usePageParams<{ inquiry: CarInquiry; car: string }>();
  const incidents = inquiry?.incidents ?? [];
  const [ii, setIi] = useState(0);
  const [inc, setInc] = useState<{ narrative: string[]; consist: string; cars: string[] } | null>(null);
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [ri, setRi] = useState(0);
  const [details, setDetails] = useState<RepairDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const showRepair = (no: string, list: Repair[], i: number) => run(async () => {
    setRi(i); setDetails(null);
    if (list[i]) setDetails(await carInquiryRepair(no, list[i].document));
  });
  const showIncident = (i: number) => run(async () => {
    setIi(i); setInc(null); setRepairs([]); setRi(0); setDetails(null);
    const x = incidents[i]; if (!x) return;
    setInc(await carInquiryIncident(x.incident));
    const list = await carInquiryRepairs(x.incident);
    setRepairs(list);
    if (list.length) setDetails(await carInquiryRepair(x.incident, list[0].document));
  });
  useEffect(() => { if (incidents.length) void showIncident(0); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const c = inquiry?.car, m = inquiry?.moveReason, x = incidents[ii], rp = repairs[ri];
  const widgets: Record<string, BoundWidget> = {
    txtCarno1: { value: c?.carShown ?? "" }, txt_VehStat: { value: c?.status ?? "" }, txtLoc: { value: c?.location ?? "" }, txtHomeyrd: { value: c?.homeYard ?? "" },
    txtATO: { value: c?.ato ?? "" }, txtWar: { value: c?.warranty ?? "" }, txtMTBI: { value: c ? String(c.mtbi) : "" },
    txtHrslastpm: { value: c ? String(c.hoursFromLastPm) : "" }, txt_Cum_Hrs: { value: c ? String(c.cumulativeHours) : "" },
    // VHSV06A's PM schedule, wash, clean, battery and camera fields: the clean API does not give them (API gap)
    txtNextschdpm: { value: "" }, txtCurrschdpm: { value: "" }, txtOverdue: { value: "" }, txtCarBritInd: { value: "" }, txtDateCarBrit: { value: "" },
    txtBatteryRepl: { value: "" }, txt_CameraCD: { value: "" }, txt_DueDay: { value: "" }, txtDateCarBrit1: { value: "" },
    txt_MoveReason: { value: m?.code ?? "" }, txt_MoveReason_Des: { value: m?.description ?? "" }, txtHomeyrd1: { value: m?.subLocation ?? "" },
    txtIncdNo: { value: x?.incident ?? "" }, txtDateincd: { value: toMdy(x?.date) }, txtTimeincd: { value: x?.time ?? "" }, txtSympcd: { value: x?.symptom ?? "" },
    txtIncdloc: { value: x?.location ?? "" }, txtDir: { value: x?.direction ?? "" }, txtIncdstat: { value: x?.status ?? "" },
    txtDef: { value: x?.deferredPriority ?? "" }, txtCumHrs: { value: x ? String(x.hours) : "" },
    cntIncdNarr: { rows: (inc?.narrative ?? []).map(n => [n]), selected: [0] },
    txt_ConAndDash: { value: inc?.consist ?? "" },
    ...Object.fromEntries(Array.from({ length: 10 }, (_, k) => [`txt_Car${k + 1}`, { value: inc?.cars[k] ?? "" }])),
    txtReprdocno: { value: rp ? String(rp.document) : "" }, txtSystemsub: { value: rp ? `${rp.system}/${rp.subSystem}` : "" },
    txtReprdispcd: { value: rp?.disposition ?? "" }, txtSernoon: { value: rp?.serialOn ?? "" }, txtSernooff: { value: rp?.serialOff ?? "" },
    txtPrtctlno: { value: rp?.partControl ?? "" },
    cntReprNarr: { rows: (details?.narrative ?? []).map(n => [n]), selected: [0] },
    cntCmpntDetails: { rows: (details?.components ?? []).map(d => [String(d.document), d.component, d.serialOff, d.disposition, d.fault]), selected: [0] },
    btn_NarrPRE: { enabled: ii > 0 && !busy }, btn_NarrNXT: { enabled: ii < incidents.length - 1 && !busy },
    btn_RepairePRV: { enabled: ri > 0 && !busy }, btn_RepaireNXT: { enabled: ri < repairs.length - 1 && !busy },
  };
  return (
    <BoundScreen code="VHSV06I" widgets={widgets} busy={busy} title={inquiry?.title || undefined}
      onPress={w => {
        if (w === "btn_NarrPRE" && ii > 0) return void showIncident(ii - 1);
        if (w === "btn_NarrNXT" && ii < incidents.length - 1) return void showIncident(ii + 1);
        if (w === "btn_RepairePRV" && ri > 0 && x) return void showRepair(x.incident, repairs, ri - 1);
        if (w === "btn_RepaireNXT" && ri < repairs.length - 1 && x) return void showRepair(x.incident, repairs, ri + 1);
        if (w === "btn_Print") return app.open({ kind: "screen", key: "egl:VHYT22I", label: "Car History Report", params: { carNo: c?.car ?? car } });
        if (w === "btn_Return") return app.back();
      }} />
  );
}
