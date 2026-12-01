/* Consist tracking, drawn as the old screens (BoundScreen): status trains (VHST05I criteria with VHST02I summary list and
 * VHST04I car details) and the symptom view (VHST01I criteria with VHST03I). The criteria screens list the printers
 * (VHST01IS-PRINTER: WS70A01) and print (VHST011) once one is picked; Display opens the report (VHST2A1 / VHST04A-B /
 * VHST3A1), which pages through the consists (VHST02IS-UP / DOWN). Closing a report clears the criteria (closedWidget -> Clear). */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  carDetails, consistOptions, consistSymptoms, printConsists, printConsistSymptoms, statusTrains,
  type ConsistOptions, type Details, type Symptoms, type Trains,
} from "./consistApi";
import { printerRows, text } from "./bound";
import { toMdy } from "./dates";

const SUBMITTED = "The report is sumitted, please go to your local printer to pick up your report";
/** the old car colours: red for an incident or a car not fit for service, green for usable, black for GO */
const carFg = (c: { alert: boolean; usable: boolean }) => c.alert ? "RED" : c.usable ? "Green" : "BLACK";
/** the car fields of a consist block in the old screens' order (GR-CAR1 .. GR-CAR10) */
const CARS = [7, 11, 16, 8, 12, 13, 9, 14, 15, 10];
const HY = [17, 18, 19, 20, 21, 22, 23, 24, 25, 26];

function useCriteria() {
  const app = useApp();
  const [o, setO] = useState<ConsistOptions | null>(null);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { consistOptions().then(setO).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const print = (f: (vtam: string) => Promise<{ message: string }>) => run(async () => {
    const p = o?.printers[sel - 1]; if (!p) return;
    const r = await f(p.vtam);
    setSel(0);
    await app.info(r.message || SUBMITTED, "Information Message");
  });
  return { app, o, sel, setSel, busy, run, print };
}

/** VHST05I – Status Train Criteria: a consist range, report 1 Summary List (VHST02I) or 2 Car Details (VHST04I) */
export function StatusTrainPage() {
  const { app, o, sel, setSel, busy, run, print } = useCriteria();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [report, setReport] = useState(1);
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtFromdate: { value: from }, txtTodate: { value: to },
    Radio_Button_Set1: { selected: [report] },
    Container_Details1: { rows: printerRows(o?.printers ?? []), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [from, to, report, o, sel, busy]);
  return (
    <BoundScreen code="VHST05I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtFromdate") setFrom(String(v)); if (w === "txtTodate") setTo(String(v)); }}
      onSelect={(w, i) => { if (w === "Radio_Button_Set1") setReport(i); if (w === "Container_Details1") setSel(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return void run(async () => {
          if (report === 1) {
            const r = await statusTrains(from.trim(), to.trim());
            app.open({ kind: "screen", key: "egl:VHST02I", label: "Consist Tracking - Status Train", params: { trains: r } });
          } else {
            const r = await carDetails(from.trim(), to.trim());
            app.open({ kind: "screen", key: "egl:VHST04I", label: "Consist Tracking - Status Train Detail", params: { details: r } });
          }
        });
        if (w === "pbtHardcopy") return void print(p => printConsists(report, from.trim(), to.trim(), p));
        if (w === "Push_Button1") { setFrom(""); setTo(""); setReport(1); setSel(0); return; }
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** the page buttons and page fields of VHST02I / VHST04I */
function usePages(count: number, perPage: number) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(count / perPage));
  const widgets: Record<string, BoundWidget> = {
    Text27: { value: String(page + 1) }, Text28: { value: String(pages) }, Text29: { value: String(count) },
    Push_Button2: { enabled: page > 0 }, Push_Button4: { enabled: page < pages - 1 },
  };
  const press = (w: string) => {
    if (w === "Push_Button2") { setPage(p => Math.max(0, p - 1)); return true; }
    if (w === "Push_Button4") { setPage(p => Math.min(pages - 1, p + 1)); return true; }
    return false;
  };
  return { first: page * perPage, widgets, press };
}

const block = (w: Record<string, BoundWidget>, name: string, value: string, extra: Partial<BoundWidget> = {}) => { w[name] = { value, ...extra }; };

/** VHST02I – Status Train: four consists a page, each with its cars (orientation marks, colour) and their home yards */
export function StatusTrainListPage() {
  const app = useApp();
  const { trains } = usePageParams<{ trains: Trains }>();
  const list = trains?.trains ?? [];
  const pg = usePages(list.length, 4);
  const w: Record<string, BoundWidget> = { Text1: { value: trains?.from ?? "" }, Text2: { value: trains?.to ?? "" }, ...pg.widgets };
  const head = [[3, 4, 5, 6, 30, 37, 1734], [31, 41, 51, 61, 34, 371, 1733], [32, 42, 52, 62, 35, 372, 1732], [33, 43, 53, 63, 36, 373, 1731]];
  for (let b = 0; b < 4; b++) {
    const t = list[pg.first + b], s = b === 0 ? "" : String(b);
    const [con, org, date, time, ti, order, orient] = head[b];
    block(w, `Text${con}`, t?.consist ?? "", { bg: t?.warning ? "yellow" : "" });
    block(w, `Text${org}`, t?.origin ?? ""); block(w, `Text${date}`, toMdy(t?.dateInService)); block(w, `Text${time}`, t?.timeInService ?? "");
    block(w, `Text${ti}`, t?.mark ?? ""); block(w, `Text${order}`, t?.orderLocation ?? ""); block(w, `Text${orient}`, t?.orientation ?? "");
    CARS.forEach((n, k) => { const c = t?.cars[k]; block(w, `Text${n}${s}`, c ? `${c.leftMark}${c.car}${c.rightMark}` : "", { fg: c ? carFg(c) : "" }); });
    HY.forEach((n, k) => { const c = t?.cars[k]; block(w, `Text${n}${s}`, c?.homeYard ?? "", { bg: c?.warning ? "yellow" : "" }); });
  }
  return <BoundScreen code="VHST02I" widgets={w} onPress={x => { if (pg.press(x)) return; if (x === "Push_Button3") app.back(); }} />;
}

/** VHST04I – Status Train Detail: two consists a page, each car's home yard, PM hours / schedule, overdue wash and clean */
export function StatusTrainDetailPage() {
  const app = useApp();
  const { details } = usePageParams<{ details: Details }>();
  const list = details?.trains ?? [];
  const pg = usePages(list.length, 2);
  const w: Record<string, BoundWidget> = { Text1: { value: details?.from ?? "" }, Text2: { value: details?.to ?? "" }, ...pg.widgets };
  const head = [[3, 4, 5, 6], [31, 41, 51, 61]];
  for (let b = 0; b < 2; b++) {
    const t = list[pg.first + b], s = b === 0 ? "" : "1";
    const [con, org, date, time] = head[b];
    block(w, `Text${con}`, t?.consist ?? ""); block(w, `Text${org}`, t?.origin ?? "");
    block(w, `Text${date}`, toMdy(t?.dateInService)); block(w, `Text${time}`, t?.timeInService ?? "");
    CARS.forEach((n, k) => {
      const c = t?.cars[k];
      block(w, `Text${n}${s}`, c?.car ?? "");
      block(w, `Text${n}${b === 0 ? "11" : "12"}`, c?.pm ?? "");                                  // PM1..10
    });
    HY.forEach((n, k) => {
      const c = t?.cars[k];
      block(w, `Text${n}${s}`, c?.homeYard ?? "");
      block(w, `Text${n}${b === 0 ? "11" : "12"}`, c ? String(c.washDays) : "");                  // WASH1..10
      block(w, `Text${n}${b === 0 ? "2" : "21"}`, c?.clean ?? "");                                 // CLEAN1..10
    });
  }
  return <BoundScreen code="VHST04I" widgets={w} onPress={x => { if (pg.press(x)) return; if (x === "Push_Button3") app.back(); }} />;
}

/** VHST01I – Status Train Symptom Criteria: one consist and a symptom (opened from incident events) */
export function ConsistSymptomPage() {
  const { app, o, sel, setSel, busy, run, print } = useCriteria();
  const p = usePageParams<{ consist?: string; symptom?: string }>();
  const [consist, setConsist] = useState(p.consist ?? "");
  const [symptom, setSymptom] = useState(p.symptom ?? "");
  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    txtFromdate: { value: consist }, Text2: { value: symptom },
    Container_Details1: { rows: printerRows(o?.printers ?? []), selected: [sel] },
    pbtHardcopy: { enabled: sel > 0 && !busy },
  }), [consist, symptom, o, sel, busy]);
  return (
    <BoundScreen code="VHST01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtFromdate") setConsist(String(v)); if (w === "Text2") setSymptom(String(v)); }}
      onSelect={(w, i) => { if (w === "Container_Details1") setSel(i); }}
      onPress={w => {
        if (w === "pbtDisplay") return void run(async () => {
          const r = await consistSymptoms(consist.trim(), symptom.trim());
          app.open({ kind: "screen", key: "egl:VHST03I", label: "Consist Tracking - Status Train - Symptom", params: { symptoms: r } });
        });
        if (w === "pbtHardcopy") return void print(v => printConsistSymptoms(consist.trim(), symptom.trim(), v));
        if (w === "Push_Button1") { setConsist(""); setSymptom(""); setSel(0); return; }
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** VHST03I – the consist's cars with their symptom counts and home yards */
export function ConsistSymptomViewPage() {
  const app = useApp();
  const { symptoms } = usePageParams<{ symptoms: Symptoms }>();
  const t = symptoms?.trains[0];
  const w: Record<string, BoundWidget> = {
    ConNo: { value: symptoms?.consist ?? "" }, Symptn_cd: { value: symptoms?.symptom ?? "" },
    Consist: { value: t ? `${t.consist}${t.mark ? " " + t.mark : ""}` : "" }, Original: { value: t?.origin ?? "" },
    DateInservice: { value: toMdy(t?.dateInService) }, TimeInservice: { value: t?.timeInService ?? "" },
    MSG: { value: symptoms && !t ? "No consists found." : "" },
  };
  for (let k = 0; k < 10; k++) {
    const c = t?.cars[k];
    w[`GRCar${k + 1}`] = { value: c ? `${c.software ? "$" : ""}${c.leftMark}${c.car}${c.rightMark}` : "", fg: c ? carFg(c) : "" };
    w[`HY${k + 1}`] = { value: c ? String(c.symptomCount) : "" };
    w[`HomeYard${k + 1}`] = { value: c?.homeYard ?? "" };
  }
  return <BoundScreen code="VHST03I" widgets={w} onPress={x => { if (x === "return_btn") app.back(); }} />;
}
