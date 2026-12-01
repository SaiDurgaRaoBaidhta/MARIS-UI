/*
 * Home yard status (old VHYS01I with its reports VHYS02I Base / Status, VHYS03I NOGO, VHYS04I Summary, VHYS05I the summary
 * by car type) and yard status (VHYS06I with VHYS07I .. VHYS10I), drawn as the old screens (BoundScreen).
 * The criteria screen: one report option of four (…IS-CHK-CHG-1..4 keep one ticked), its yard / status / narrative, the car
 * range (for Base, Status and NOGO), the printers (WS70A01). Display checks the criteria (…IS-CHK-SEL, MOVE-VAL) and opens the
 * report's window; Print (VHYS01C / VHYS06C) is on once a printer is picked. Closing a report clears the car range.
 */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import {
  printStatus, statusCars, statusIncidents, statusNarrative, statusNogo, statusOptions, statusSummary, statusTypeSummary,
  type Checked, type NogoIncident, type StatusCar, type StatusCriteria, type StatusFamily, type StatusIncident, type StatusOption, type StatusReportOptions,
  type SummaryCar, type TypeSummary,
} from "./api";
import { at, keeper, pick, printerRows, text } from "./bound";
import { toMdy } from "./dates";

const OPTIONS: StatusOption[] = ["base", "status", "nogo", "summary"];
interface Fam {
  code: string; toggles: string[]; yards: string[]; status: string; clear: string;
  cars: string; nogo: string; summary: string; types: string;
}
const FAMILY: Record<StatusFamily, Fam> = {
  "home-yard-status": { code: "VHYS01I", toggles: ["tbnHomeYardBase", "tbnHomeYardStatus", "tbnHomeYardNogo", "tbnHomeYardSummary"],
    yards: ["cboYard1", "cboYard2", "cboYard3", "cboYard4"], status: "cboVeh-Status", clear: "pbtClear",
    cars: "VHYS02I", nogo: "VHYS03I", summary: "VHYS04I", types: "VHYS05I" },
  "yard-status": { code: "VHYS06I", toggles: ["tbnOptYardBase", "tbnOptYardStatus", "tbnOptYardNogo", "tbnOptYardSummary"],
    yards: ["cboYardBase", "cboYardStatus", "cboYardNoGo", "cboYardSummary"], status: "cboStatus", clear: "pbtClearButton",
    cars: "VHYS07I", nogo: "VHYS08I", summary: "VHYS09I", types: "VHYS10I" },
};

/** what the criteria screen holds: the option ticked (none at first), a yard per option, the status, the two Narr (Y/N) */
interface Form { option: StatusOption | null; yards: string[]; status: string; narrBase: string; narrStatus: string; carFrom: string; carTo: string }
const EMPTY: Form = { option: null, yards: ["", "", "", ""], status: "", narrBase: "N", narrStatus: "N", carFrom: "", carTo: "" };
const kept = { "home-yard-status": keeper<Form>(), "yard-status": keeper<Form>() };

const criteriaOf = (f: Form): StatusCriteria => {
  const i = f.option ? OPTIONS.indexOf(f.option) : 0;
  return { option: f.option ?? "base", yard: f.yards[i], status: f.option === "status" ? f.status : "",
    narr: f.option === "status" ? f.narrStatus : f.option === "base" ? f.narrBase : "N", carFrom: f.carFrom.trim(), carTo: f.carTo.trim() };
};

export function HomeYardStatusPage() { return <StatusReportPage family="home-yard-status" />; }
export function YardStatusPage() { return <StatusReportPage family="yard-status" />; }

export function StatusReportPage({ family }: { family: StatusFamily }) {
  const app = useApp();
  const fam = FAMILY[family];
  const [o, setO] = useState<StatusReportOptions | null>(null);
  const [f, setF] = useState<Form>(() => kept[family].take() ?? EMPTY);
  const [printer, setPrinter] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { kept[family].save(f); }, [family, f]);
  useEffect(() => {
    kept[family].settled();
    statusOptions(family).then(setO).catch(e => app.toast(text(e), "err"));
    // back from a report: the car range is cleared (VHYS0xI closedWidget -> txtCarFrom / txtCarTo "")
    setF(x => ({ ...x, carFrom: "", carTo: "" }));
  }, [family]);   // eslint-disable-line react-hooks/exhaustive-deps

  const yards = o?.yards ?? [];
  const statuses = (o?.statuses ?? []).map(s => s.status);
  const printers = o?.printers ?? [];
  // old VHYS0xIS-CHK-CHG-1..3 ENABLE-CARS, -4 (Summary) DISABLE-CARS: the car range is open from the start, off only while Summary is ticked
  const range = f.option !== "summary";
  const widgets = useMemo<Record<string, BoundWidget>>(() => {
    const w: Record<string, BoundWidget> = {
      [fam.status]: { items: statuses, selected: [at(statuses, f.status)] },
      ddlNarrBase: { value: f.narrBase }, ddlNarrStatus: { value: f.narrStatus },
      txtCarFrom: { value: f.carFrom, enabled: range }, txtCarTo: { value: f.carTo, enabled: range },
      cntPrinterdet: { rows: printerRows(printers), selected: [printer] },
      pbtHardcopy: { enabled: printer > 0 && !busy },
    };
    fam.toggles.forEach((t, i) => { w[t] = { checked: f.option === OPTIONS[i] }; });
    fam.yards.forEach((y, i) => { w[y] = { items: yards, selected: [at(yards, f.yards[i])] }; });
    return w;
  }, [fam, f, statuses, yards, printers, printer, busy, range]);

  const run = async (g: () => Promise<void>) => { setBusy(true); try { await g(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); } };
  const display = () => run(async () => {
    if (!f.option) { app.toast("Please select one report option", "err"); return; }
    const c = criteriaOf(f);
    kept[family].leave();
    if (c.option === "nogo") {
      const r = await statusNogo(family, c);
      app.open({ kind: "screen", key: "egl:" + fam.nogo, label: r.criteria.title || "NOGO", params: { family, c, result: r } });
    } else if (c.option === "summary") {
      const r = await statusSummary(family, c);
      app.open({ kind: "screen", key: "egl:" + fam.summary, label: r.criteria.title || "Summary", params: { family, c, result: r } });
    } else {
      const r = await statusCars(family, c);
      app.open({ kind: "screen", key: "egl:" + fam.cars, label: r.criteria.title || "Status", params: { family, c, result: r } });
    }
  });
  const print = () => run(async () => {
    const p = printers[printer - 1]; if (!p) return;
    if (!f.option) { app.toast("Please select one report option", "err"); return; }
    const r = await printStatus(family, criteriaOf(f), p.vtam);
    setPrinter(0);
    await app.info(r.message || "Job is submitted, please go to your printer and pick up your report", "Information Message");
  });
  const tick = (name: string, on: boolean) => {
    const i = fam.toggles.indexOf(name);
    if (i >= 0) setF(x => ({ ...x, option: on ? OPTIONS[i] : x.option === OPTIONS[i] ? null : x.option,
      ...(on && OPTIONS[i] === "summary" ? { carFrom: "", carTo: "" } : {}) }));   // CHK-CHG-4 also blanks the range
    return i >= 0;
  };
  // the four option toggles are check boxes inside a box named tbn…: the renderer reports them under their place in the
  // layout, so the box's EGL name is read from the page (see the report: ScreenRenderer change asked for)
  return (
    <div style={{ display: "contents" }} onChangeCapture={e => {
      const t = e.target as HTMLInputElement;
      if (t.type === "checkbox") tick(t.closest("[data-w]")?.getAttribute("data-w") ?? "", t.checked);
    }}>
    <BoundScreen code={fam.code} widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (typeof v === "boolean" && tick(w, v)) return;
        if (w === "ddlNarrBase") return setF(x => ({ ...x, narrBase: String(v) }));
        if (w === "ddlNarrStatus") return setF(x => ({ ...x, narrStatus: String(v) }));
        if (w === "txtCarFrom") return setF(x => ({ ...x, carFrom: String(v) }));
        if (w === "txtCarTo") return setF(x => ({ ...x, carTo: String(v) }));
      }}
      onSelect={(w, i) => {
        const y = fam.yards.indexOf(w);
        if (y >= 0) return setF(x => ({ ...x, yards: x.yards.map((v, k) => k === y ? pick(yards, i) : v) }));
        if (w === fam.status) return setF(x => ({ ...x, status: pick(statuses, i) }));
        if (w === "cntPrinterdet") setPrinter(i);
      }}
      onPress={w => {
        if (w === "pbtDisplay") return void display();
        if (w === "pbtHardcopy") return void print();
        if (w === fam.clear) { setF(EMPTY); setPrinter(0); return; }
        if (w === "pbtMainmenu") { setF(EMPTY); return app.back(); }
      }} />
    </div>
  );
}

type Params<R> = { family: StatusFamily; c: StatusCriteria; result: R };
const cumHrs = (c: StatusCar) => `${c.hours}:${String(c.minutes).padStart(2, "0")}`;

/** the narrative of an incident, a page per row (…IS-NPRV-NNXT), with its Prv / Nxt */
function useNarrative(family: StatusFamily) {
  const app = useApp();
  const [narr, setNarr] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const load = (car: string, incident: string, yard: string) =>
    statusNarrative(family, car, incident, yard).then(n => { setNarr(n); setPage(0); }).catch(e => { setNarr([]); app.toast(text(e), "err"); });
  const widgets: Record<string, BoundWidget> = {
    mleIncdNarr: { value: narr[page] ?? "" },
    pbtNarrPrev: { enabled: page > 0 }, pbtNarrNext: { enabled: page < narr.length - 1 },
  };
  const press = (w: string) => {
    if (w === "pbtNarrPrev") { setPage(p => Math.max(0, p - 1)); return true; }
    if (w === "pbtNarrNext") { setPage(p => Math.min(narr.length - 1, p + 1)); return true; }
    return false;
  };
  return { widgets, press, load, clear: () => { setNarr([]); setPage(0); } };
}

/** VHYS02I / VHYS07I – Base / Status: a car at a time (Prv / Nxt), its incidents, the chosen incident's narrative */
export function StatusCarsPage({ family }: { family: StatusFamily }) {
  const app = useApp();
  const { c, result } = usePageParams<Params<{ criteria: Checked; cars: StatusCar[]; message?: string | null }>>();
  const fam = FAMILY[family];
  const cars = result?.cars ?? [];
  const [ci, setCi] = useState(0);
  const [incidents, setIncidents] = useState<StatusIncident[]>([]);
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState(result?.message ?? "");
  const narr = useNarrative(family);
  const car = cars[ci];
  const narrYard = (x: StatusCar) => family === "home-yard-status" ? x.homeYard : x.narrativeYard ?? x.location;
  const showIncident = (list: StatusIncident[], i: number, x = car) => {
    setSel(i); narr.clear();
    if (x && list[i - 1] && result?.criteria.narr === "Y") void narr.load(x.car, list[i - 1].incident, narrYard(x));
  };
  const showCar = async (i: number) => {
    setCi(i); setIncidents([]); setSel(0); narr.clear();
    const x = cars[i]; if (!x || !c) return;
    try {
      const r = await statusIncidents(family, c, x.car);
      setIncidents(r.incidents); setMsg(r.message ?? "");
      if (r.incidents.length) showIncident(r.incidents, 1, x);
    } catch (e) { app.toast(text(e), "err"); }
  };
  useEffect(() => {
    if (result?.message) app.toast(result.message);
    if (cars.length) void showCar(0);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets: Record<string, BoundWidget> = {
    txtCarNo: { value: car?.car ?? "" }, txtVehStatus: { value: car?.status ?? "" }, txtMTBI: { value: car ? String(car.mtbi) : "" },
    txtCurrLoc: { value: car?.location ?? "" }, txtATOPresent: { value: car?.ato ?? "" }, txtCummHrs: { value: car ? cumHrs(car) : "" },
    txtHomeYard: { value: car?.homeYard ?? "" },
    cntIncdDetails: { rows: incidents.map(x => [x.incident, x.symptom, x.location, toMdy(x.date), x.time, x.status, x.direction]), selected: [sel] },
    pbtCarPrev: { enabled: ci > 0 }, pbtCarNext: { enabled: ci < cars.length - 1 },
    Text1: { value: msg },
    ...narr.widgets,
  };
  return (
    <BoundScreen code={fam.cars} widgets={widgets} title={result?.criteria.title || undefined}
      onSelect={(w, i) => { if (w === "cntIncdDetails") showIncident(incidents, i); }}
      onPress={w => {
        if (narr.press(w)) return;
        if (w === "pbtCarPrev" && ci > 0) return void showCar(ci - 1);
        if (w === "pbtCarNext" && ci < cars.length - 1) return void showCar(ci + 1);
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** VHYS03I / VHYS08I – NOGO: the cars' incidents, the chosen one's narrative (VHYS02B / VHYS07B) */
export function StatusNogoPage({ family }: { family: StatusFamily }) {
  const app = useApp();
  const { result } = usePageParams<Params<{ criteria: Checked; cars: number; incidents: NogoIncident[]; message?: string | null }>>();
  const fam = FAMILY[family];
  const home = family === "home-yard-status";
  const list = result?.incidents ?? [];
  const [sel, setSel] = useState(0);
  const narr = useNarrative(family);
  const choose = (i: number) => {
    setSel(i); narr.clear();
    const x = list[i - 1]; if (x) void narr.load(x.incidentCar, x.incident, result!.criteria.yard);
  };
  useEffect(() => { if (result?.message) app.toast(result.message); if (list.length) choose(1); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const widgets: Record<string, BoundWidget> = {
    cntIncdDetails: { rows: list.map(x => [x.car, x.status, (home ? x.location : x.homeYard) ?? "", toMdy(x.date), x.time, x.incidentLocation, x.direction, x.incident]), selected: [sel] },
    ...narr.widgets,
  };
  return (
    <BoundScreen code={fam.nogo} widgets={widgets} title={result?.criteria.title || undefined}
      onSelect={(w, i) => { if (w === "cntIncdDetails") choose(i); }}
      onPress={w => { if (narr.press(w)) return; if (w === "pbtMainmenu") app.back(); }} />
  );
}

/** VHYS04I / VHYS09I – Summary: the yard's cars two to a row; Summary opens the summary by car type */
export function StatusSummaryPage({ family }: { family: StatusFamily }) {
  const app = useApp();
  const { result } = usePageParams<Params<{ criteria: Checked; header: string; cars: SummaryCar[]; footer?: string | null; message?: string | null }>>();
  const fam = FAMILY[family];
  const home = family === "home-yard-status";
  const cars = result?.cars ?? [];
  useEffect(() => { if (result?.message) app.toast(result.message); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const cells = (x?: SummaryCar) => !x ? ["", "", "", ""] : home
    ? [`${x.car}${x.atoMissing ? "*" : ""}`, x.status, x.location ?? "", x.homeYard]
    : [`${x.car}${x.atoMissing ? "*" : ""}`, x.status, x.homeYard, x.mtbi == null ? "" : String(x.mtbi)];
  const rows: string[][] = [];
  for (let i = 0; i < cars.length; i += 2) rows.push([...cells(cars[i]), ...cells(cars[i + 1])]);
  const widgets: Record<string, BoundWidget> = {
    lblHeader: { value: result?.header ?? "" },
    cntIncdDetails: { rows, selected: [rows.length ? 1 : 0] },
    pbtHomeYrdSummary: { enabled: cars.length > 0 },
    ...(home ? { lblFooter: { visible: !!result?.footer } } : { Text1: { value: result?.message ?? "" } }),
  };
  return (
    <BoundScreen code={fam.summary} widgets={widgets} title={result?.criteria.title || undefined}
      onPress={w => {
        if (w === "pbtHomeYrdSummary") return app.open({ kind: "screen", key: "egl:" + fam.types, label: "Summary Report", params: { family, yard: result?.criteria.yard ?? "" } });
        if (w === "pbtMainmenu") return app.back();
      }} />
  );
}

/** VHYS05I / VHYS10I – the yard's cars by car type (VHYS05A / VHYS10A) */
export function StatusTypeSummaryPage({ family }: { family: StatusFamily }) {
  const app = useApp();
  const { yard = "" } = usePageParams<{ yard: string }>();
  const fam = FAMILY[family];
  const [t, setT] = useState<TypeSummary | null>(null);
  useEffect(() => { if (yard) statusTypeSummary(family, yard).then(x => { setT(x); if (x.message) app.toast(x.message); }).catch(e => app.toast(text(e), "err")); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // the middleware gives a count per column of the old table (VHYS10I's repeats E): a row is name, counts, total
  const widgets: Record<string, BoundWidget> = {
    lblHeader: { value: t?.header ?? "" },
    cntCarsSummary: { rows: (t?.rows ?? []).map(r => [r.name, ...(r.name ? [...r.byType.map(String), String(r.total)] : [])]), selected: [0] },
  };
  return <BoundScreen code={fam.types} widgets={widgets} onPress={w => { if (w === "pbtReturn") app.back(); }} />;
}
