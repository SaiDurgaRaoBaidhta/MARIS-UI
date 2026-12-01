/* The old printer selection windows (VHCSH2I, VHHF02I, VHDVS4I and the like): the printers (WS70A01) in cntPrinterdet,
 * Hard Copy on once one is picked (…IS-HARD-COPY), off again after the job is submitted (…IS-SUBMIT); Return closes. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import type { Printer } from "./api";
import { printerRows, text } from "./bound";

export interface PrinterWindowProps {
  code: string;
  /** the printers the window lists */
  load: () => Promise<Printer[]>;
  /** submits the job on the chosen printer's VTAM address; its message is the old Information Message */
  submit: (vtam: string) => Promise<{ message: string }>;
  /** the old window's own message when the middleware gives none */
  submitted: string;
  table?: string; hardCopy?: string; ret?: string;
}

export function PrinterWindow({ code, load, submit, submitted, table = "cntPrinterdet", hardCopy = "pbtHardcopy", ret = "pbtMainmenu" }: PrinterWindowProps) {
  const app = useApp();
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { load().then(setPrinters).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    [table]: { rows: printerRows(printers), selected: [sel] },
    [hardCopy]: { enabled: sel > 0 && !busy },
  }), [printers, sel, busy, table, hardCopy]);
  const print = async () => {
    const p = printers[sel - 1]; if (!p) return;
    setBusy(true);
    try { const r = await submit(p.vtam); setSel(0); await app.info(r.message || submitted, "Information Message"); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code={code} widgets={widgets} busy={busy}
      onSelect={(w, i) => { if (w === table) setSel(i); }}
      onPress={w => {
        if (w === hardCopy) return void print();
        if (w === ret) return app.back();
      }} />
  );
}
