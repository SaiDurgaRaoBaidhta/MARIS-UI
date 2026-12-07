/* An old MARIS screen drawn exactly as the reference draws it (its captured layout, the reference CSS) with its data from a
 * page's own clean-API calls. The page keeps the state and says, by the EGL widget names the old screen uses (the layout's
 * data-w: Text1, Drop-down_List2, Container_Details1, Push_Button3 …), what each widget shows; the frame tells the page what
 * the user typed, picked and pressed by the same names.
 *
 *   <BoundScreen code="VHCCS04I" widgets={{ Text1: { value: date }, Container_Details1: { rows, selected: [row] },
 *     Push_Button2: { enabled: false } }} onChange={(w, v) => …} onSelect={(w, i) => …} onPress={w => …} />
 *
 * widgets[name]: value (text field / label / button caption, or the chosen value of a drop-down that keeps its captured
 * items), items + selected (a drop-down filled by the page; selected is 1-based), rows + selected (a table: one string per
 * column; selected 1-based, 0 = none), checked (check box), selected (radio set: 1-based option), enabled: false,
 * visible: false. A widget the page does not name keeps what the layout has. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useApp } from "@/shared/lib/app-state";
import { fillTokens } from "@/shared/lib/tokens";
import { plainTitle } from "@/shared/lib/titles";
import { PageHead } from "@/shared/ui/PageHead";
import { fetchScreen } from "./api";
import type { LiveWidget } from "./widgets";
import { KNOWN, layoutKey } from "./registry";
import { ScreenFrame } from "./ScreenFrame";
import { ScreenRenderer, type FieldValues } from "./ScreenRenderer";
import { eglCode, splitTitle } from "./ScreenPage";
import type { ScreenDef } from "./types";

/** enabled: false turns a widget off; enabled: true turns on a field the layout captured read-only (the old screen enabled it) */
export type BoundWidget = Partial<Omit<LiveWidget, "enabled" | "visible">> & { enabled?: boolean; visible?: boolean };

export interface BoundScreenProps {
  /** the old screen's code: its layout is egl:CODE */
  code: string;
  /** state by EGL widget name */
  widgets: Record<string, BoundWidget>;
  /** a text field / text area was edited, a check box ticked, or a drop-down with captured items changed (its value) */
  onChange?: (widget: string, value: string | boolean) => void;
  /** a row of a table, an entry of a page-filled drop-down or an option of a radio set was picked (1-based) */
  onSelect?: (widget: string, index: number) => void;
  /** a push button (or a clickable square / link) was pressed */
  onPress?: (widget: string, caption: string) => void;
  /** a text field lost focus */
  onCommit?: (widget: string) => void;
  /** a call is running: the screen shows "Waiting for MARIS…" */
  busy?: boolean;
  /** the heading's title when not the screen's own */
  title?: string;
  /** extra buttons beside Back in the heading */
  actions?: ReactNode;
  /** drawn under the screen (a second window of the same page, notes) */
  children?: ReactNode;
}

const layoutFor = (code: string) => {
  const key = Object.keys(KNOWN).find(k => k.toUpperCase() === ("EGL:" + code).toUpperCase()) || "egl:" + code;
  return layoutKey(key);
};

/** the widgets as the renderer's live state: names that do not say enabled / visible are left as the layout has them */
function asLive(widgets: Record<string, BoundWidget>): Record<string, LiveWidget> {
  const out: Record<string, LiveWidget> = {};
  for (const [k, w] of Object.entries(widgets)) {
    const { enabled, visible, ...rest } = w;
    out[k] = { type: "", ...rest, ...(enabled !== undefined ? { enabled } : {}), ...(visible === false ? { visible: false as const } : {}) };
  }
  return out;
}

export function BoundScreen({ code, widgets, onChange, onSelect, onPress, onCommit, busy, title, actions, children }: BoundScreenProps) {
  const app = useApp();
  const [def, setDef] = useState<ScreenDef | null>(null);
  const [err, setErr] = useState("");
  const [userZoom, setUserZoom] = useState(1);
  // reached through one of the reference's redesigned forms of this screen (statveh, repair, incd:shop …: a menu entry opens
  // them): that form is drawn, carrying this screen's EGL names (tools/name-redesigns.mjs); otherwise the old screen's layout
  const top = app.stack[app.stack.length - 1];
  const redesign = top.kind === "screen" && !/^egl:/i.test(top.key) && eglCode(top.key).toUpperCase() === code.toUpperCase() ? layoutKey(top.key) : "";
  useEffect(() => {
    setDef(null); setErr("");
    const own = () => fetchScreen(layoutFor(code)).then(setDef).catch(() => setErr(`${code}: this screen has no layout in the UI.`));
    if (redesign) fetchScreen(redesign).then(d => d.namedFrom ? setDef(d) : own()).catch(own); else void own();
  }, [code, redesign]);
  const user = app.session?.user || "";
  const fill = useMemo(() => (v: string) => fillTokens(v, user), [user]);
  const live = useMemo(() => asLive(widgets), [widgets]);
  // what the user typed into fields the page does not bind (their edits are still reported)
  const [values, setValues] = useState<FieldValues>({});
  useEffect(() => { setValues({}); }, [code]);

  // until the layout arrives the heading (and the path) says what the page was opened as, not the bare code, so the path does not change twice
  const wait = title || (top.kind === "screen" ? plainTitle(top.label) : "") || plainTitle(KNOWN[Object.keys(KNOWN).find(k => k.toUpperCase() === ("EGL:" + code).toUpperCase()) || ""]?.title || "") || code;
  if (err) return <><PageHead title={wait} code={code} /><p className="wv-note" role="alert">{err}</p></>;
  if (!def) return <><PageHead title={wait} code={code} /><div id="wv-view" /></>;
  const [c, name] = splitTitle(def.title);
  return (
    <>
      <PageHead title={title || name || code} code={c || code} ver={def.ver.trim()} zoom={{ value: userZoom, set: setUserZoom }}>{actions}</PageHead>
      <ScreenFrame def={def} userZoom={userZoom} overlay={busy && <div className="wv-busy" role="status" aria-live="polite"><span>Waiting for MARIS…</span></div>}>
        <ScreenRenderer def={def} fill={fill} values={values} live={live}
          setValue={(id, v) => { if (!(id in widgets)) setValues(x => ({ ...x, [id]: v })); onChange?.(id, v); }} onCommit={id => onCommit?.(id)}
          onSelect={(w, i) => onSelect?.(w, i)} selected={{}} onSelectRow={() => {}}
          onPress={(n, cap) => { if (n) onPress?.(n, cap); }} />
      </ScreenFrame>
      {children}
    </>
  );
}
