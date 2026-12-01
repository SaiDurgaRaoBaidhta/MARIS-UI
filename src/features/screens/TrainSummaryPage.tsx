/* Train Summary (web:train): the old backend's consistQuery.jsp page. It opens EMPTY ("No Consist data!" / "end of listing...");
 * only a consist range typed into from / to and Find lists the matching consists. The page keeps its captured card layout and
 * its result table (public/screens/web_train.json); this only decides which of the captured consists to show. */
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/shared/lib/app-state";
import { fillTokens } from "@/shared/lib/tokens";
import { splitTitle } from "@/shared/lib/titles";
import { PageHead } from "@/shared/ui/PageHead";
import { fetchScreen } from "./api";
import { ScreenFrame } from "./ScreenFrame";
import { ScreenRenderer, initialValues, type FieldValues } from "./ScreenRenderer";
import type { ScreenDef, SElement, SNode } from "./types";

const el = (n: SNode | undefined) => n as SElement;
const text = (n: SNode): string => typeof n === "string" ? n : (n.k || []).map(text).join("");
/** the number in front of the dash of a consist ("101-2" -> 101), as the reference reads it */
const consistNo = (group: SElement[]) => parseInt(/Consist:\s*(\d+)/.exec(text(group[0]))?.[1] ?? "", 10);

/** the captured table's rows come in fours: the consist's header row, then its cars, yards and statuses */
function groupsOf(table: SElement): SElement[][] {
  const rows = (table.k || []).flatMap(b => el(b).k || []).map(el), out: SElement[][] = [];
  for (const r of rows) { if (r.c === "ch") out.push([r]); else out[out.length - 1]?.push(r); }
  return out;
}
const setValue = (n: SElement, value: string): SElement => n.t === "input" ? { ...n, a: { ...n.a, value } } : { ...n, k: (n.k || []).map(k => typeof k === "string" ? k : setValue(k, value)) };

/** What Find asks for. The reference reads each box as a number and fills an empty one with its own default (from 100, to 999);
 *  this page opens empty like the old backend, so both boxes empty finds nothing. Not a number (or only spaces): nothing. */
export function consistRange(from: string, to: string): { from: string; to: string } | null {
  const a = from.trim(), b = to.trim();
  if (!a && !b) return null;
  const A = a || "100", B = b || "999";
  return Number.isFinite(Number(A)) && Number.isFinite(Number(B)) ? { from: A, to: B } : null;
}
const message = (t: string): SElement => ({ t: "div", c: "wp-note", k: [t] });

export function TrainSummaryPage({ label }: { label: string }) {
  const app = useApp();
  const [captured, setCaptured] = useState<ScreenDef | null>(null);
  const [err, setErr] = useState("");
  const [values, setValues] = useState<FieldValues>({});
  const [found, setFound] = useState<{ from: string; to: string } | null>(null);
  const [userZoom, setUserZoom] = useState(1);        // the − 100 % + beside the title; a page opened again starts at 100 %, as the reference's window does
  useEffect(() => {
    fetchScreen("web:train").then(setCaptured).catch(() => setErr("Train Summary could not be loaded."));
  }, []);

  const user = app.session?.user || "";
  const fill = useMemo(() => (v: string) => fillTokens(v, user), [user]);
  const def = useMemo<ScreenDef | null>(() => {
    if (!captured) return null;
    const body = captured.body || [], page = el(body[0]), kids = (page.k || []).map(el);
    const head = setValue(kids.find(k => k.c === "wp-head")!, "");        // the two boxes open empty
    const table = kids.find(k => k.c === "wp-train")!, note = kids.find(k => k.c === "wp-note")!;
    const from = found?.from ? Number(found.from) : NaN, to = found?.to ? Number(found.to) : NaN;
    const hits = found ? groupsOf(table).filter(g => consistNo(g) >= from && consistNo(g) <= to) : [];   // an empty / unmatched range finds none
    const rest: SElement[] = hits.length ? [
      { ...note, s: { ...note.s, overflowWrap: "anywhere" }, k: [{ t: "b", k: ["Search results for Consist: from ", { t: "i", k: [found!.from] }, " to ", { t: "i", k: [found!.to] }] }] },
      { ...table, k: [{ t: "tbody", k: hits.flatMap((g, i) => g.map((r, j) => j ? r : { ...r, k: [{ t: "td", k: [String(i + 1)] }, ...(r.k || []).slice(1)] })) }] },
    ] : [message("No Consist data!"), message("end of listing...")];
    return { ...captured, body: [{ ...page, k: [head, ...rest] }, ...body.slice(1)] };
  }, [captured, found]);

  const ids = useMemo(() => def ? Object.keys(initialValues(def)) : [], [def]);
  if (err) return <><PageHead title={label} /><p className="wv-note" role="alert">{err}</p></>;
  if (!def) return <><PageHead title={label} /><div id="wv-view" /></>;
  const [code, name] = splitTitle(def.title);
  const [fromId, toId] = ids;
  const onPress = (_name: string | undefined, caption: string) => {
    if (!/^find$/i.test(caption)) return;
    const r = consistRange(String(values[fromId] ?? ""), String(values[toId] ?? ""));
    setFound(r ?? { from: "", to: "" });                                          // nothing to look for: the empty page
    if (r) setValues(s => ({ ...s, [fromId]: r.from, [toId]: r.to }));            // an empty box shows the default it was read as (the reference re-draws the page with it)
  };
  return (
    <>
      <PageHead title={name || label} code={code} ver={def.ver.trim()} zoom={{ value: userZoom, set: setUserZoom }} />
      <ScreenFrame def={def} userZoom={userZoom}>
        <ScreenRenderer def={def} fill={fill} values={values} setValue={(id, v) => setValues(s => ({ ...s, [id]: v }))} onPress={onPress}
          selected={{}} onSelectRow={() => {}} />
      </ScreenFrame>
    </>
  );
}
