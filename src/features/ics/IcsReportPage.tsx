/* ICS / MARIS messages received on the clean API (/api/v1/ics), drawn as the old screens: VHIC32I (the sub-menu), VHIC30I
 * (criteria: revenue date, report order, yard or location, message train code, printer; Display and Hard Copy) and VHIC31I
 * (the report). Each page is the old screen's layout (BoundScreen) with its widgets bound by their EGL names, as the old
 * VHIC3xIConnections bound them (tools/egl-connections.mjs VHIC30I …). The old screen's rules the page keeps
 * (VHIC30IS-RPT-TYPE / -LOC-TYPE / -HARD-COPY / -SELECT): consist order turns the message code list and the yard / location
 * choice off; yard turns the location list off and location the yard list; Hard Copy waits for a printer; a bad or future
 * revenue date is refused before anything runs. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { fetchMessages, fetchOptions, printReport, type Code, type IcsCriteria, type IcsOptions, type IcsReport } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const BAD_DATE = "You Have Entered an Invalid Date  or A Future Date";
const PICKUP = "The Report You Requested Has Been Submitted, You Make Pick It Up at your Selected printer";

/** yyyy-mm-dd <-> the old screen's MM-DD-YYYY */
const toMdy = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim()); return m ? `${m[2]}-${m[3]}-${m[1]}` : iso; };
const toIso = (mdy: string) => { const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(mdy.trim()); return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : ""; };
/** VHIC30IS-SELECT: a real date, from 2001 on, not after today */
function goodDate(mdy: string): boolean {
  const iso = toIso(mdy); if (!iso) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d || y < 2001) return false;
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return dt <= today;
}
/** the old lists' entries: CODE - DESCRIPTION, ALL last */
const entries = (codes: Code[]) => codes.map(c => `${c.code} - ${c.description}`);
const codeAt = (codes: Code[], i: number) => (i > 0 ? codes[i - 1]?.code : undefined) ?? "ALL";
const allAt = (codes: Code[]) => Math.max(1, codes.findIndex(c => c.code === "ALL") + 1);

/** what VHIC30I passes to VHIC31I (VHIC30I-PASSVALUE) */
export type IcsPass = { c: IcsCriteria; revDate: string }

/* what the criteria show, kept while the report is open over them */
type Kept = { revDate: string; report: number; loc: number; yard: number; location: number; msg: number; printer: number };
const kept: { v: Kept | null } = { v: null };
let optionsOnce: Promise<IcsOptions> | null = null;
const options = () => optionsOnce ??= fetchOptions().catch(e => { optionsOnce = null; throw e; });

/** VHIC30I – ICS Reports Criteria Selection */
export function IcsCriteriaPage() {
  const app = useApp();
  const [o, setO] = useState<IcsOptions | null>(null);
  const [v, setV] = useState<Kept>(kept.v ?? { revDate: "", report: 0, loc: 0, yard: 0, location: 0, msg: 0, printer: 0 });
  const [busy, setBusy] = useState(false);
  useEffect(() => { kept.v = v; }, [v]);
  // opening (VHIC30IS-BEGIN): printers (WS70A01), revenue date (VHIC30A), yards (VHRT04A), locations (VHIC30B), message codes (VHIC30C); ALL chosen
  useEffect(() => {
    options().then(x => {
      setO(x); x.warnings.forEach(w => app.toast(w, "err"));
      setV(s => s.revDate ? s : { ...s, revDate: toMdy(x.revenueDate), yard: allAt(x.yards), location: allAt(x.locations), msg: allAt(x.messageCodes) });
    }).catch(e => app.toast(text(e), "err"));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const yards = o?.yards ?? [], locs = o?.locations ?? [], msgs = o?.messageCodes ?? [], printers = o?.printers ?? [];
  const consist = v.report === 2;
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    Text3: { value: v.revDate },
    Radio_Button_Set1: { selected: [v.report] },
    Radio_Button_Set2: { selected: [v.loc], enabled: !consist },
    "Drop-down_List1": { items: entries(yards), selected: [v.yard], enabled: v.loc !== 2 },
    Label3: { enabled: v.loc !== 2 },
    "Drop-down_List3": { items: entries(locs), selected: [v.location], enabled: v.loc !== 1 },
    Label5: { enabled: v.loc !== 1 },
    "Drop-down_List2": { items: entries(msgs), selected: [v.msg], enabled: !consist },
    Label1: { enabled: !consist },
    Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [v.printer] },
    Push_Button2: { enabled: v.printer > 0 },
  }), [v, consist, yards, locs, msgs, printers]);

  const criteria = (): IcsCriteria => ({ revenueDate: toIso(v.revDate), order: consist ? "consist" : "time", groupBy: v.loc === 2 ? "location" : "yard",
    yard: codeAt(yards, v.yard), location: codeAt(locs, v.location), messageCode: codeAt(msgs, v.msg) });
  const display = async () => {
    if (!goodDate(v.revDate)) return void app.info(BAD_DATE, "Information Message");
    app.open({ kind: "screen", key: "egl:VHIC31I", label: "ICS / MARIS Message Received Report", params: { c: criteria(), revDate: v.revDate } satisfies IcsPass });
  };
  const hardCopy = async () => {
    const p = printers[v.printer - 1]; if (!p) return;
    if (!goodDate(v.revDate)) return void app.info(BAD_DATE, "Information Message");
    setBusy(true);
    try { await printReport(criteria(), p.vtam); await app.info(PICKUP, "Information Message"); }
    catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const clear = () => setV(s => ({ ...s, printer: 0, yard: allAt(yards), location: allAt(locs), msg: allAt(msgs) }));
  return (
    <BoundScreen code="VHIC30I" widgets={widgets} busy={busy}
      onChange={(w, x) => { if (w === "Text3") setV(s => ({ ...s, revDate: String(x) })); }}
      onSelect={(w, i) => {
        if (w === "Radio_Button_Set1") setV(s => ({ ...s, report: i }));
        else if (w === "Radio_Button_Set2") setV(s => ({ ...s, loc: i }));
        else if (w === "Drop-down_List1") setV(s => ({ ...s, yard: i }));
        else if (w === "Drop-down_List3") setV(s => ({ ...s, location: i }));
        else if (w === "Drop-down_List2") setV(s => ({ ...s, msg: i }));
        else if (w === "Container_Details1") setV(s => ({ ...s, printer: i }));
      }}
      onPress={w => {
        if (w === "Push_Button3") return void display();
        if (w === "Push_Button2") return void hardCopy();
        if (w === "Push_Button4") return clear();
        if (w === "Push_Button1") { kept.v = null; return app.back(); }
      }} />
  );
}

/** "MM-DD-YYYY HH:MM:SS" -> [date, time] */
const split = (s: string) => { const t = (s || "").trim(), i = t.indexOf(" "); return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 1).trim()]; };
const num = (n: number) => (n ? String(n) : "");

/** VHIC31I – ICS / MARIS Message Received Report: VHIC31A for the criteria of VHIC30I */
export function IcsReportPage() {
  const app = useApp();
  const { c, revDate = "" } = usePageParams<IcsPass>();
  const [report, setReport] = useState<IcsReport | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!c) return;
    setBusy(true);
    fetchMessages(c).then(setReport).catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const rows = (report?.messages ?? []).map(m => {
    const cars = Array.from({ length: 10 }, (_, i) => m.cars[i] ?? "");
    return [...split(m.received), m.type, m.consist, m.consistTo, num(m.size), m.location, m.icsLocation, m.direction, m.inZone,
      ...split(m.created), ...split(m.icsCreated), num(m.sequence), m.processed, m.function, ...split(m.completed), ...cars, m.revenueDate];
  });
  const widgets: Record<string, BoundWidget> = {
    Text1: { value: revDate },
    Text2: { value: c?.location ?? "" },
    Text3: { value: c?.yard ?? "" },
    Text5: { value: c?.messageCode ?? "" },
    Text4: { value: report ? String(report.count) : "" },
    Label7: { visible: !!report?.maxRowsReached },
    VAGen_Container_Details_DATA_ROW: { rows, selected: [0] },
  };
  return <BoundScreen code="VHIC31I" widgets={widgets} busy={busy} onPress={w => { if (w === "Push_Button1") app.back(); }} />;
}

/** VHIC32I – ICS / Maris Report Sub-Menu: its square opens the criteria (VHIC30I) */
export function IcsMenuPage() {
  const app = useApp();
  return (
    <BoundScreen code="VHIC32I" widgets={{}}
      onPress={w => {
        if (w === "Push_Button17") return app.open({ kind: "screen", key: "egl:VHIC30I", label: "ICS Reports Criteria Selection" });
        if (w === "Push_Button1") return app.back();
      }} />
  );
}
