/* Consist maintenance on the clean API (/api/v1/consist), drawn as the old screens: VHMT01I make train, VHCM01I combine
 * trains, VHCT01I clear train, VHCC01I change consist, VHSC01I split consist, VHTS01I train swap, VHCY01I change a car's
 * location. Each page is the old screen's layout (BoundScreen) with its widgets bound by their EGL names, as the old
 * VHxx01IConnections bound them (tools/egl-connections.mjs VHMT01I …). The rules are the old screens' own: the middleware
 * runs their statement groups on the steps the page sends (the fields typed, the button pressed) and hands back what the
 * screen then shows, by the same widget names (ConsistMaintenanceService's specs). A question box the old screen asked
 * comes back as `question`: the page asks it (app.confirm) and sends the same call again with the answer. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp } from "@/shared/lib/app-state";
import { carLocation, clearTrainStart, consistPost, moveCar, type CarLocation, type ConsistResult } from "./maintenanceApi";
import { errText as text } from "@/shared/lib/errors";

const nums = (prefix: string, n = 10) => Array.from({ length: n }, (_, i) => prefix + (i + 1));
const TEN = Array.from({ length: 10 }, () => "");

type App = ReturnType<typeof useApp>;

/** the old screens' completion texts ("TRAIN COMPLETE COMBINED", "CHANGE CONSIST COMPLETED", "TRAIN 201 SUCCESSFULLY CLEARED TO ..."); any other message of the line is a refusal */
const DONE = /^(?!.*\b(not|invalid|error|cannot|must|fail|problem)\b).*(success|complete|updated|created|cleared|changed|moved)/i;

/** the old screen's message boxes (Information Message) and its message line (a toast) */
function report(app: App, r: ConsistResult | { message: string; notices: string[] }) {
  void r.notices.reduce((p, n) => p.then(() => app.info(n, "Information Message")), Promise.resolve());
  if (r.message) app.toast(r.message, DONE.test(r.message) ? "ok" : "err");   // the old message line only said "done" or what was wrong
}

/** a call to a consist screen: its questions asked and answered, its messages shown; null when it was refused */
async function ask(app: App, path: string, body: Record<string, unknown>): Promise<ConsistResult | null> {
  let answers: Record<string, boolean> = {};
  try {
    for (let i = 0; i < 10; i++) {
      const r = await consistPost(path, { ...body, answers });
      if (!r.question) { report(app, r); return r; }
      answers = { ...answers, [r.question.name]: await app.confirm(r.question.text) };
    }
    return null;
  } catch (e) { app.toast(text(e), "err"); return null; }
}

/** a column of the screen's car boxes (by car position 1..10) */
const column = (r: ConsistResult | null, col: string) => {
  const out = [...TEN];
  for (const row of r?.cars ?? []) { const p = Number(row.position) - 1; if (p >= 0 && p < 10) out[p] = row[col] ?? ""; }
  return out;
};

interface Spec {
  code: string;
  /** API field -> the widget showing it (ConsistMaintenanceService's spec) */
  fields: Record<string, string>;
  /** the fields the user types (sent with every call) */
  inputs: string[];
  /** the car table's columns: column -> its ten widgets */
  columns: Record<string, string[]>;
  /** the column of car boxes the user types, and the body key it is sent as */
  carInput?: { column: string; body: string };
  /** the lookup the old screen ran when a field lost focus (the fields it needs) */
  list?: { on: string[]; path: string; needs: string };
  /** the button that writes */
  action: { button: string; path: string };
  clear: string;
  ret: string;
  defaults?: Record<string, string>;
  /** buttons / fields the old screen kept disabled until the consist was listed */
  offUntilListed?: string[];
  /** the screen's opening call (its proposed values) */
  start?: () => Promise<ConsistResult>;
}

const SPECS: Record<"makeTrain" | "combine" | "clear" | "change", Spec> = {
  // VHMT01I: Create runs VH01A02, VHMT011..016; the consist losing focus runs VHMT01IS-YT-CON
  makeTrain: { code: "VHMT01I", fields: { consist: "ConNotxt1", date: "DateSrvtxt1", time: "TimeSrvTXT1" }, inputs: ["consist", "date", "time"],
    columns: { car: nums("CarsNumTXT"), location: nums("VehStatusTXT"), orientation: nums("OrintationTXT"), softwareVersion: nums("SoftVerTXT"), error: nums("LocTXT") },
    carInput: { column: "car", body: "cars" }, list: { on: ["ConNotxt1"], path: "make-train/check", needs: "consist" },
    action: { button: "Create_btn1", path: "make-train" }, clear: "Clear_btn2", ret: "Return_btn3" },
  // VHCM01I: Combine runs VH01A02, VHCM011..018; Combine Train / Before-After losing focus list the trains (VHC01IS-COM-TRAIN, VHCM01IS-LIST)
  combine: { code: "VHCM01I", fields: { combineTrain: "Text11", train: "Text31", beforeAfter: "Text2", newTrain: "Text411", time: "Text511", location: "Text3" },
    inputs: ["combineTrain", "train", "beforeAfter", "newTrain", "time", "location"],
    columns: { car: ["Text4", "Text5", "Text6", "Text7", "Text8", "Text9", "Text10", "Text111", "Text12", "Text13"],
      consist: ["Text41", "Text51", "Text61", "Text71", "Text81", "Text91", "Text101", "Text112", "Text121", "Text131"],
      status: ["Text42", "Text52", "Text62", "Text72", "Text82", "Text92", "Text102", "Text113", "Text122", "Text132"] },
    list: { on: ["Text11", "Text2"], path: "combine/list", needs: "combineTrain" }, action: { button: "Push_Button4", path: "combine" },
    clear: "Push_Button2", ret: "Push_Button3", offUntilListed: ["Push_Button4"] },   // Combine: disabled when the window opens and on Clear
  // VHCT01I: Clear Train runs VH01A02, VHCT011..015, VHCT01A with its questions; opening proposes the time (VHCT01IS-INIT)
  clear: { code: "VHCT01I", fields: { consist: "Text1", time: "Text2", yard: "Text13", madeInError: "Text14" }, inputs: ["consist", "time", "yard", "madeInError"],
    columns: {}, action: { button: "Push_Button3", path: "clear-train" }, clear: "Push_Button2", ret: "Push_Button1", defaults: { madeInError: "N" },
    start: clearTrainStart },
  // VHCC01I: the consist losing focus lists its cars (VHCC01IS-TEXT, VHCC011); Update runs VH01A02, VHCC013..017, VHMT014
  change: { code: "VHCC01I", fields: { consist: "Text1", dash: "Text2", time: "Text3", date: "Text4" }, inputs: ["consist"],
    columns: { car: ["Text5", "Text6", "Text7", "Text8", "Text9", "Text10", "Text11", "Text12", "Text13", "Text14"],
      newCar: ["Text15", "Text16", "Text17", "Text18", "Text19", "Text20", "Text21", "Text22", "Text23", "Text24"],
      location: ["Text262", "Text26", "Text27", "Text28", "Text29", "Text30", "Text31", "Text32", "Text33", "Text34"],
      orientation: ["Text51", "Text52", "Text53", "Text54", "Text55", "Text56", "Text57", "Text58", "Text59", "Text510"],
      error: ["Text251", "Text261", "Text271", "Text281", "Text291", "Text301", "Text311", "Text321", "Text331", "Text341"] },
    carInput: { column: "newCar", body: "newCars" }, list: { on: ["Text1"], path: "change/list", needs: "consist" },
    action: { button: "Push_Button1", path: "change" }, clear: "Push_Button2", ret: "Push_Button3",
    offUntilListed: ["Text15", "Text16", "Text17", "Text18", "Text19", "Text20", "Text21", "Text22", "Text23", "Text24", "Push_Button1"] },
};

/** make train, combine trains, clear train, change consist: fields typed, a lookup on losing focus, the writing button */
export function ConsistMaintenancePage({ kind }: { kind: keyof typeof SPECS }) {
  const spec = SPECS[kind];
  const app = useApp();
  const blank = useMemo(() => ({ ...Object.fromEntries(Object.keys(spec.fields).map(k => [k, ""])), ...spec.defaults }), [spec]);
  const [values, setValues] = useState<Record<string, string>>(blank);
  const [cars, setCars] = useState<string[]>(TEN);
  const [result, setResult] = useState<ConsistResult | null>(null);
  const [listed, setListed] = useState(false);
  const [busy, setBusy] = useState(false);
  const opening = () => spec.start?.().then(r => { setValues(v => ({ ...v, ...Object.fromEntries(Object.entries(r.fields).filter(([, x]) => x)) })); report(app, r); })
    .catch(e => app.toast(text(e), "err"));
  useEffect(() => { void opening(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (path: string, write: boolean) => {
    const body: Record<string, unknown> = Object.fromEntries(spec.inputs.map(k => [k, (values[k] ?? "").trim()]));
    if (spec.carInput) body[spec.carInput.body] = cars.map(c => c.trim());
    setBusy(true);
    const r = await ask(app, path, body);
    setBusy(false);
    if (!r) return;
    // the screen as the old one shows it after the steps: a write takes it whole, a lookup keeps what the user typed
    setValues(v => write ? { ...v, ...r.fields } : { ...v, ...Object.fromEntries(Object.entries(r.fields).filter(([k, x]) => x && (!v[k] || !spec.inputs.includes(k)))) });
    if (spec.carInput) { const back = column(r, spec.carInput.column); setCars(c => write ? back : c.map((x, i) => x || back[i])); }
    setResult(r);
    setListed(r.cars.length > 0);
  };
  const clear = () => { setValues(blank); setCars(TEN); setResult(null); setListed(false); void opening(); };

  const widgets: Record<string, BoundWidget> = {};
  for (const [k, w] of Object.entries(spec.fields)) widgets[w] = { value: values[k] ?? "" };
  for (const [col, ws] of Object.entries(spec.columns)) {
    const vals = spec.carInput?.column === col ? cars : column(result, col);
    ws.forEach((w, i) => { widgets[w] = { value: vals[i] }; });
  }
  for (const w of spec.offUntilListed ?? []) widgets[w] = { ...widgets[w], enabled: listed };
  const byWidget = Object.fromEntries(Object.entries(spec.fields).map(([k, w]) => [w, k]));
  const carBox = spec.carInput ? spec.columns[spec.carInput.column] : [];
  return (
    <BoundScreen code={spec.code} widgets={widgets} busy={busy}
      onChange={(w, v) => {
        if (byWidget[w] && spec.inputs.includes(byWidget[w])) setValues(x => ({ ...x, [byWidget[w]]: String(v).toUpperCase() }));
        const i = carBox.indexOf(w); if (i >= 0) setCars(c => c.map((x, j) => j === i ? String(v).toUpperCase() : x));
      }}
      onCommit={w => { if (spec.list?.on.includes(w) && (values[spec.list.needs] ?? "").trim()) void send(spec.list.path, false); }}
      onPress={w => {
        if (w === spec.action.button) {
          // VHCT01I, as MARIS: an empty Yard Code answers "-YARD INVALID" in the message line, without the open-trouble question
          if (kind === "clear" && !(values.yard ?? "").trim()) { app.toast("-YARD INVALID", "err"); return; }
          return void send(spec.action.path, true);
        }
        if (w === spec.clear) return clear();
        if (w === spec.ret) return app.back();
      }} />
  );
}

/* ---- VHSC01I: split consist ----------------------------------------------------------------------------------------- */
const LEFT = nums("txtLeftCon"), RIGHT = nums("txtRightCon", 8);
const SPLIT_FIELDS: Record<string, string> = { consist: "txtConNo", dash: "txtDashNo", time: "txtTimeInService", leftConsist: "txtLeftCon",
  rightConsist: "txtRightCon", splitTime: "txtSplitTime", splitLocation: "txtSplitLocation" };
const SPLIT_INPUTS = ["consist", "leftConsist", "rightConsist", "splitTime", "splitLocation"];

/** VHSC01I: the consist losing focus lists its cars (VHSC01IS-ORG-CON); a split square moves the cars from there on to the right
 * consist (VHSC01IS-MV-RIGHT); Update runs VH01A02, VHSCX / VHSCY, VHXCONB, VHTS1A9 */
export function SplitConsistPage() {
  const app = useApp();
  const blank = Object.fromEntries(Object.keys(SPLIT_FIELDS).map(k => [k, ""]));
  const [v, setV] = useState<Record<string, string>>(blank);
  const [cars, setCars] = useState<string[]>(TEN);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const body = () => ({ ...Object.fromEntries(SPLIT_INPUTS.map(k => [k, (v[k] ?? "").trim()])), atCar: at });
  const list = async () => {
    setBusy(true);
    const r = await ask(app, "split/list", body());
    setBusy(false);
    if (!r) return;
    setV(x => ({ ...x, dash: r.fields.dash ?? "", time: r.fields.time ?? "" }));
    setCars(column(r, "left")); setAt(0);
  };
  const update = async () => {
    setBusy(true);
    const r = await ask(app, "split", body());
    setBusy(false);
    if (r && r.cars.length === 0 && !r.fields.consist) { setV(blank); setCars(TEN); setAt(0); }
  };
  const fieldOf = Object.fromEntries(Object.entries(SPLIT_FIELDS).map(([k, w]) => [w, k]));
  const left = at ? cars.map((c, i) => i < at - 1 ? c : "") : cars;
  const right = at ? cars.slice(at - 1, at - 1 + 8) : [];
  const widgets: Record<string, BoundWidget> = {
    ...Object.fromEntries(Object.entries(SPLIT_FIELDS).map(([k, w]) => [w, { value: v[k] ?? "" }])),
    ...Object.fromEntries(LEFT.map((w, i) => [w, { value: left[i] ?? "" }])),
    ...Object.fromEntries(RIGHT.map((w, i) => [w, { value: right[i] ?? "" }])),
    // the split criteria open once the consist is listed (the captured layout has them off); Update once a split car is chosen
    ...Object.fromEntries(["txtLeftCon", "txtRightCon", "txtSplitTime", "txtSplitLocation"].map(w => [w, { value: v[fieldOf[w]] ?? "", enabled: cars.some(Boolean) }])),
    pbtUpdate: { enabled: at > 0 },
  };
  return (
    <BoundScreen code="VHSC01I" widgets={widgets} busy={busy}
      onChange={(w, val) => { const k = fieldOf[w]; if (k && SPLIT_INPUTS.includes(k)) setV(x => ({ ...x, [k]: String(val).toUpperCase() })); }}
      onCommit={w => { if (w === "txtConNo" && v.consist.trim()) void list(); }}
      onPress={w => {
        const m = /^pbtSplitButton(\d)$/.exec(w);
        if (m) {
          if (!cars.some(Boolean)) return app.toast("List the consist first.", "err");
          if (!v.leftConsist.trim() || !v.rightConsist.trim()) return app.toast("Enter the left and right consist numbers first.", "err");
          return setAt(Number(m[1]));
        }
        if (w === "pbtUpdate") return void update();
        if (w === "pbtClear") { setV(blank); setCars(TEN); setAt(0); return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/* ---- VHTS01I: train swap --------------------------------------------------------------------------------------------- */
const SWAP_COLS = ["CON-FROM", "CON-TO", ...nums("CAR-NO")];

/** VHTS01I: Swap Consists adds the from / to pair to the swap list (VHTS01IS-ADD: VHXCONA/B, VHTS2A1..3, VHTS1A9); Update swaps
 * them (VH01A02, VHTSX). Each call sends every pair added so far, as the old window kept its list. */
export function TrainSwapPage() {
  const app = useApp();
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [pairs, setPairs] = useState<[string, string][]>([]);
  const [swaps, setSwaps] = useState<Record<string, string>[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async (p: [string, string][], update: boolean) => {
    setBusy(true);
    const r = await ask(app, "swap", { pairs: p, update });
    setBusy(false);
    return r;
  };
  const add = async () => {
    const p: [string, string][] = [...pairs, [from.trim(), to.trim()]];
    const r = await run(p, false);
    if (!r) return;
    setSwaps(r.swaps);
    if (r.swaps.length > pairs.length) { setPairs(p); setFrom(""); setTo(""); }      // the pair made it onto the list
  };
  const update = async () => {
    const r = await run(pairs, true);
    if (r) { setPairs([]); setSwaps(r.swaps); }
  };
  const widgets: Record<string, BoundWidget> = {
    txtFrom: { value: from }, txtTo: { value: to },
    Container_Details1: { rows: swaps.map(s => SWAP_COLS.map(c => s[c] ?? "")), selected: [0] },
    pbtSwap: { enabled: !busy },      // captured off; the old window had no rule disabling it
    pbtUpdate: { enabled: pairs.length > 0 },
  };
  return (
    <BoundScreen code="VHTS01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "txtFrom") setFrom(String(v)); if (w === "txtTo") setTo(String(v)); }}
      onPress={w => {
        if (w === "pbtSwap") return void add();
        if (w === "pbtUpdate") return void update();
        if (w === "pbtClear") { setFrom(""); setTo(""); setPairs([]); setSwaps([]); return; }
        if (w === "pbtReturn") return app.back();
      }} />
  );
}

/* ---- VHCY01I: change a car's location ---------------------------------------------------------------------------------- */

/** VHCY01I: the car losing focus finds where it is (VHCY01IS-GET-CAR); New Location opens when it may move; Update moves it
 * (VHCY01IS-SW-UPDATE: VHCY1A2, VHCY1A3) */
export function CarLocationPage() {
  const app = useApp();
  const [car, setCar] = useState(""), [loc, setLoc] = useState("");
  const [found, setFound] = useState<CarLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const look = async () => {
    setBusy(true);
    try { const r = await carLocation(car.trim()); setFound(r); if (r.message) app.toast(r.message, r.movable ? undefined : "err"); }
    catch (e) { setFound(null); app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const move = async () => {
    setBusy(true);
    try { const r = await moveCar(car.trim(), loc.trim()); report(app, r); if (r.moved) { setFound(null); setCar(""); setLoc(""); } }
    catch (e) { app.toast(text(e), "err"); }
    finally { setBusy(false); }
  };
  const movable = !!found?.movable;
  const widgets: Record<string, BoundWidget> = {
    CarText: { value: car }, CurLoc: { value: found?.currentLocation ?? "" }, TrackNo: { value: found?.track ?? "" }, PositionNo: { value: found?.position ?? "" },
    NewLoc: { value: loc, enabled: movable }, Update_btn: { enabled: movable && !!loc.trim() },
  };
  return (
    <BoundScreen code="VHCY01I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "CarText") { setCar(String(v).toUpperCase()); setFound(null); } if (w === "NewLoc") setLoc(String(v).toUpperCase()); }}
      onCommit={w => { if (w === "CarText" && car.trim()) void look(); }}
      onPress={w => {
        if (w === "Update_btn") return void move();
        if (w === "Clear_btn") { setCar(""); setLoc(""); setFound(null); return; }
        if (w === "Return_btn") return app.back();
      }} />
  );
}
