/* A secondary repair sub job logged out the door (old screen VHSR04I), drawn as the old screen (BoundScreen, widgets by their
 * EGL names as VHSR04IConnections bound them). Opening loads the work types and fault codes (VHSR04IS-INIT: VHSRWT, VHSR04A); the
 * Doc No. losing focus finds the sub job (VHSR04IS-RET-DATA: VHSR02E); Update sends it out the door (VHSR04IS-UPDATE: VHSR04B). */
import { useEffect, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { findSubJob, goOut, outOptions, type Disposition, type OutOptions, type SubJob } from "./outTheDoorApi";
import { toIso, toMdy } from "./SecondaryRepairJobPages";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
/** the old toggle buttons: tbtLongTermStorInd, tbtOutToVendor, tbtDeferSubJob, tbtSubJobAwaitingPart */
const TOGGLES: Record<string, Disposition> = { tbtLongTermStorInd: "LONG_TERM_STORAGE", tbtOutToVendor: "OUT_TO_VENDOR", tbtDeferSubJob: "DEFERRED",
  tbtSubJobAwaitingPart: "AWAITING_PARTS" };

export function OutTheDoorPage() {
  const app = useApp();
  const [options, setOptions] = useState<OutOptions | null>(null);
  const [jobNo, setJobNo] = useState(""), [doc, setDoc] = useState("1");
  const [sub, setSub] = useState<SubJob | null>(null);
  const [dateOut, setDateOut] = useState(""), [qtyOut, setQtyOut] = useState("0"), [qtyScrapped, setQtyScrapped] = useState("0");
  const [faultCode, setFaultCode] = useState(""), [workType, setWorkType] = useState(""), [inspector, setInspector] = useState("");
  const [disposition, setDisposition] = useState<Disposition | null>(null), [vendorId, setVendorId] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { outOptions().then(o => { setOptions(o); setDoc(String(o.doc)); }).catch(e => app.toast(text(e), "err")); }, [app]);

  const details = () => { setSub(null); setDateOut(""); setQtyOut("0"); setQtyScrapped("0"); setFaultCode(""); setWorkType(""); setInspector(""); setDisposition(null); setVendorId(""); };
  const lookup = async () => {
    if (!jobNo.trim()) return;
    setBusy(true);
    try {
      const s = await findSubJob(jobNo.trim(), Number(doc) || 0);
      setSub(s);
      if (s.canGoOut) { setDateOut(toMdy(s.dateOut)); setQtyOut(String(s.qtyOut)); setQtyScrapped(String(s.qtyScrapped)); }
      else if (s.message) app.toast(s.message, "err");
    } catch (e) { setSub(null); app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const update = async () => {
    setBusy(true);
    try {
      const r = await goOut({ jobNo: jobNo.trim(), doc: Number(doc) || 0, dateOut: toIso(dateOut), qtyOut: Number(qtyOut) || 0, qtyScrapped: Number(qtyScrapped) || 0,
        faultCode, workType, inspector, disposition, vendorId: disposition === "OUT_TO_VENDOR" ? vendorId : "" });
      app.toast(r.message, "ok"); details(); setJobNo(""); setDoc(String(options?.doc ?? 1));
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const open = !!sub?.canGoOut;
  const faults = options?.faultCodes ?? [], types = (options?.workTypes ?? []).map(w => w.code);
  const widgets: Record<string, BoundWidget> = {
    txtJobNo: { value: jobNo }, txtDocNo: { value: doc }, txtSubJobStat: { value: sub?.status ?? "" },
    txtDateOut: { value: dateOut, enabled: open }, txtCntCmpntsOut: { value: qtyOut, enabled: open }, txtCntCmpntsScrappd: { value: qtyScrapped, enabled: open },
    txtQAInspectId: { value: inspector, enabled: open },
    cmbCmpntFaultCd: { items: faults, selected: [at(faults, faultCode)], enabled: open },
    cmbDiagnosticWorkType: { items: types, selected: [at(types, workType)], enabled: open },
    ...Object.fromEntries(Object.entries(TOGGLES).map(([w, d]) => [w, { checked: disposition === d, enabled: open }])),
    txtVendorId: { value: vendorId, visible: disposition === "OUT_TO_VENDOR" },
    pbtUpdate: { enabled: open && !busy },
  };
  const fields: Record<string, (v: string) => void> = { txtJobNo: v => setJobNo(v.toUpperCase()), txtDocNo: setDoc, txtDateOut: setDateOut, txtCntCmpntsOut: setQtyOut,
    txtCntCmpntsScrappd: setQtyScrapped, txtQAInspectId: v => setInspector(v.toUpperCase()), txtVendorId: setVendorId };
  return (
    <BoundScreen code="VHSR04I" widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (fields[w]) { if (w === "txtJobNo" || w === "txtDocNo") details(); return fields[w](String(v)); }
        if (TOGGLES[w]) setDisposition(v ? TOGGLES[w] : null);
      }}
      onCommit={w => { if (w === "txtDocNo") void lookup(); }}
      onSelect={(w, i) => {
        if (w === "cmbCmpntFaultCd") setFaultCode(i > 0 ? faults[i - 1] : "");
        if (w === "cmbDiagnosticWorkType") setWorkType(i > 0 ? types[i - 1] : "");
      }}
      onPress={w => {
        if (w === "pbtUpdate") return void update();
        if (w === "pbtClear") { details(); setJobNo(""); setDoc(String(options?.doc ?? 1)); return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
