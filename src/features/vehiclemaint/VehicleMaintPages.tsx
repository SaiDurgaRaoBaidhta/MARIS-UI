/* Vehicle maintenance read-only windows on the clean API (/api/v1/vehicle-maintenance), drawn as the old screens (BoundScreen)
 * with their widgets bound by their EGL names (tools/egl-connections.mjs VHNAR02I VHVM12I VHVM13I): an incident's narrative
 * (VHNAR02I: VHNARX), the vehicle event report's printer selection (VHVM12I: WS70A01, VHVM12A) and the MOD batch parameters
 * (VHVM13i: WS70A01, VHVM13B, VHVM13A). */
import { useEffect, useState } from "react";
import { BoundScreen } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { narrative, printCarEvents, printEvents, reportOptions, type EventsPrint, type Narrative, type ReportOptions } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const pad = (n: number) => String(n).padStart(2, "0");
/** MARIS's screen date (MM-DD-YYYY) */
const mdy = (d: Date) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}`;
/** the API's date (yyyy-MM-dd) from a screen date; other text is sent as typed */
const iso = (s: string) => { const m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s.trim()); return m ? `${m[3]}-${m[1]}-${m[2]}` : s.trim(); };
/** a drop-down's "nothing" entries */
const val = (s: string) => /^-+( Select -+)?$/.test(s.trim()) ? "" : s.trim();

let optionsOnce: Promise<ReportOptions> | null = null;
const options = () => optionsOnce ??= reportOptions().catch(e => { optionsOnce = null; throw e; });

/** VHNAR02I – Incident Narrative Display: the incident the opening screen promoted (VHNAR02IW-PASSVAL.INCD-NO) */
export function IncidentNarrativePage({ incdNo }: { incdNo?: string }) {
  const app = useApp();
  const p = usePageParams<{ incdNo: string; incident: string }>();
  const incident = String(incdNo ?? p.incdNo ?? p.incident ?? "").trim();
  const [n, setN] = useState<Narrative | null>(null);
  const [busy, setBusy] = useState(false);
  // VHNAR02IS-RETNARR (VHNARX) on opening
  useEffect(() => {
    if (!incident) return;
    setBusy(true);
    narrative(incident).then(setN).catch(e => app.toast(text(e), "err")).finally(() => setBusy(false));
  }, [incident]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <BoundScreen code="VHNAR02I" busy={busy} onPress={w => { if (w === "pbtReturn") app.back(); }} widgets={{
    txtIncdNo: { value: incident }, cntIncdNarr: { rows: (n?.lines ?? []).map(l => [l]) },
  }} />;
}

type EventCriteria = Omit<EventsPrint, "printer">;
const NO_EVENTS: EventCriteria = { dateFrom: "", dateTo: "", car: "", carType: "", homeYard: "", eventType: "", eventSubType: "", eventStatus: "", location: "",
  trackingRefNo: "", sortOrder: "" };

/** VHVM12I – Printer Selection for the vehicle event report: the criteria the tracking screen passed (VHVM12IW-PASS-DATA) */
export function VehicleEventReportPage() {
  const app = useApp();
  const pass = usePageParams<{ print: Partial<EventCriteria>; criteria: Partial<EventCriteria> }>();
  const given = pass.print ?? pass.criteria;   // VHVM11I's Print passes its criteria as params.print
  const start = () => {
    const today = new Date(), from = new Date(today); from.setDate(from.getDate() - 90);
    return { ...NO_EVENTS, dateFrom: mdy(from), dateTo: mdy(today), ...given };
  };
  const [c, setC] = useState<EventCriteria>(start);
  const [o, setO] = useState<ReportOptions | null>(null);
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);
  // VHVM12I-BEGIN: the printers (WS70A01)
  useEffect(() => { options().then(setO).catch(e => app.toast(text(e), "err")); }, [app]);
  const printers = o?.printers ?? [];
  /** VHVM12IS-SUBMIT (VHVM12A); the prompt's OK deselects the printer */
  const submit = async () => {
    const p = printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      const r = await printEvents({ ...c, dateFrom: iso(c.dateFrom), dateTo: iso(c.dateTo), printer: p.vtam });
      await app.info(r.message, "Information Message");
      setPrinter(0);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHVM12I" busy={busy} widgets={{
      Text1: { value: c.dateFrom }, Text2: { value: c.dateTo },
      // the criteria are shown, not changed (aboutToOpenWidget disables them)
      Text6: { value: c.car, enabled: false }, Text31: { value: c.eventType, enabled: false }, Text3: { value: c.eventSubType }, Text4: { value: c.eventStatus, enabled: false },
      Text81: { value: c.trackingRefNo, enabled: false }, Text7: { value: c.location, enabled: false }, Text8: { value: c.homeYard, enabled: false },
      Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [printer] },
      Push_Button2: { enabled: printer > 0 },   // VHVM12IS-HARD-COPY: ENABLE-HARD / DISABLE-HARD
    }}
      onChange={(w, v) => { if (w === "Text1") setC(x => ({ ...x, dateFrom: String(v) })); if (w === "Text2") setC(x => ({ ...x, dateTo: String(v) })); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setPrinter(i); }}
      onPress={w => {
        if (w === "Push_Button2") return void submit();
        if (w === "Push_Button4") return setPrinter(0);
        if (w === "Push_Button1") return app.back();
      }} />
  );
}

const STATS = ["--", "ALL", "OPEN", "CLOSED"];
interface ModCriteria { carType: string; date: string; eventType: number; eventStatus: string; trackingRefNo: string; comments: string; homeYard: string }

/** VHVM13i – Add Mods: submit the batch parameters of the MOD event report */
export function CarEventReportPage() {
  const app = useApp();
  // VHVM13IS-INIT: today's date; openedWidget: the second event type, the third status (OPEN)
  const fresh = (): ModCriteria => ({ carType: "", date: mdy(new Date()), eventType: 2, eventStatus: STATS[2], trackingRefNo: "", comments: "", homeYard: "" });
  const [c, setC] = useState<ModCriteria>(fresh);
  const [o, setO] = useState<ReportOptions | null>(null);
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);
  // VHVM13I-BEGIN: the printers (WS70A01) and the event types (VHVM13B)
  useEffect(() => { options().then(setO).catch(e => app.toast(text(e), "err")); }, [app]);
  const printers = o?.printers ?? [], events = o?.eventTypes ?? [];
  /** VHVM13IS-SUBMIT (VHVM13A): car type, date, tracking ref no and comment are needed (the old MISSING-… prompts) */
  const submit = async () => {
    const p = printers[printer - 1]; if (!p) return;
    setBusy(true);
    try {
      const r = await printCarEvents({ carType: val(c.carType), date: iso(c.date), eventType: val(events[c.eventType - 1] ?? ""), eventStatus: val(c.eventStatus),
        trackingRefNo: c.trackingRefNo.trim(), comments: c.comments, homeYard: val(c.homeYard), printer: p.vtam });
      await app.info(r.message, "Information Message");
      setPrinter(0);
    } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  const field: Record<string, keyof ModCriteria> = { "Drop-down_List1": "carType", "Drop-down_List3": "eventStatus", "Drop-down_List4": "homeYard",
    Text4: "date", Text7: "trackingRefNo", Text1: "comments" };
  return (
    <BoundScreen code="VHVM13i" busy={busy} widgets={{
      "Drop-down_List1": { value: c.carType }, "Drop-down_List3": { value: c.eventStatus }, "Drop-down_List4": { value: c.homeYard },
      "Drop-down_List2": { items: events, selected: [events.length ? Math.min(c.eventType, events.length) : 0] },
      Text4: { value: c.date }, Text7: { value: c.trackingRefNo }, Text1: { value: c.comments },
      Container_Details1: { rows: printers.map(p => [p.description, p.vtam]), selected: [printer] },
      Push_Button2: { enabled: printer > 0 },
    }}
      onChange={(w, v) => { const k = field[w]; if (k) setC(x => ({ ...x, [k]: k === "trackingRefNo" ? String(v).toUpperCase() : String(v) })); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setPrinter(i); if (w === "Drop-down_List2") setC(x => ({ ...x, eventType: i })); }}
      onPress={w => {
        if (w === "Push_Button2") return void submit();
        if (w === "Push_Button4") { setC({ ...fresh(), eventType: 0 }); setPrinter(0); return; }   // Clear: no event type
        if (w === "Push_Button1") return app.back();
      }} />
  );
}
