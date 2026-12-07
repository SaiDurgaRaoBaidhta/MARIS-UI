/* Draws one MARIS screen from its captured layout (see types/maris.ts ScreenDef).
 * Every field is a controlled React input keyed by its EGL field name (data-w), so the middleware can fill and read
 * screens by the same names the EGL programs use. Push buttons do what the EGL wiring says (open / close / call programs). */
import { createElement, useMemo, type CSSProperties, type ReactNode } from "react";
import type { SElement, SNode, ScreenDef } from "./types";
import { cssColor, type LiveWidget } from "./widgets";
import { boxWidth, fluidTable } from "./tableFit";

/* The captured elements keep the reference's own class names (k-grp, k-lbl, k-inp, k-btn, k-tbl …): the reference CSS
 * (styles/reference.css) draws them, inside the same .win / .canvas wrapper the reference has (see ScreenFrame). */
const TAGS = new Set(["div", "span", "label", "u", "b", "small", "i", "s", "mark", "ol", "ul", "li", "fieldset", "legend", "p", "h1", "h2", "h3", "h4", "em", "strong", "pre", "code", "caption",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col", "section", "header", "footer", "nav"]);
const caption = (n: SNode): string => typeof n === "string" ? n : (n.k || []).map(caption).join("");
const styleOf = (n: SElement): CSSProperties => {
  const s: CSSProperties = {};
  for (const [k, v] of Object.entries(n.s || {})) (s as Record<string, string>)[k] = v;
  if (n.h) s.display = "none";
  return s;
};

export type FieldValues = Record<string, string | boolean>;

export interface RendererProps {
  def: ScreenDef;
  fill: (v: string) => string;          // capture-time tokens ({{user}}, {{date}} …) -> session / clock
  values: FieldValues;
  setValue: (id: string, v: string | boolean) => void;
  /** a push button / square / hot spot / link was pressed */
  onPress: (name: string | undefined, caption: string) => void;
  selected: Record<string, number>;
  onSelectRow: (table: string, row: number) => void;
  /** rows the middleware returned, by list box name (data-w of the table's container); they replace the captured rows */
  rows?: Record<string, string[][]>;
  /** live screens: every widget's state from the middleware's screen engine, by EGL name */
  live?: Record<string, LiveWidget>;
  /** live screens: the user picked a row / list entry / radio option (1-based; 0 = none) */
  onSelect?: (widget: string, index: number) => void;
  /** live screens: a text field lost focus (its edit is committed, like the old widget's onChange) */
  onCommit?: (id: string) => void;
}

/* colours the old screens use for the normal look (grey read-only boxes, black text) are left to the theme */
const PLAIN = new Set(["grey75", "#bfbfbf", "white", "#ffffff", "black", "#000000", "default", "grey", "lightgrey"]);
function liveStyle(lw: LiveWidget | undefined, style: CSSProperties): CSSProperties {
  if (!lw) return style;
  const s = { ...style };
  // hidden by the running screen / the page: it keeps its place, so the screen's layout (and its centring) does not move
  if (lw.visible === false) { s.visibility = "hidden"; (s as Record<string, string>)["--live-hidden"] = "1"; }
  else if (s.display === "none") delete s.display;     // captured hidden; the running screen shows it
  const fg = lw.fg || lw.color;
  if (fg && !PLAIN.has(fg.toLowerCase())) s.color = cssColor(fg);
  if (lw.bg && !PLAIN.has(lw.bg.toLowerCase())) s.background = cssColor(lw.bg);
  return s;
}
const textOnly = (n: SElement) => (n.k || []).every(k => typeof k === "string" || (k.t === "span" && (k.k || []).every(x => typeof x === "string")));

/* a captured table with the middleware's rows in place of its (empty) captured rows: heading rows stay, every data row
 * takes the cell styles of the first captured row, and short results are padded to the captured height */
const isHead = (tr: SNode) => typeof tr !== "string" && (tr.k || []).some(c => typeof c !== "string" && c.t === "th");
function withRows(table: SElement, data: string[][]): SElement {
  return { ...table, k: (table.k || []).map(sec => {
    if (typeof sec === "string" || (sec.t !== "tbody" && sec.t !== "thead")) return sec;
    const trs = sec.k || [];
    const tpl = trs.find(tr => typeof tr !== "string" && !isHead(tr)) as SElement | undefined;
    if (!tpl) return sec;                                         // a heading section
    const cells = (tpl.k || []).filter((c): c is SElement => typeof c !== "string");
    const row = (v: string[]): SElement => ({ t: "tr", k: cells.map((c, i) => ({ t: "td", s: c.s, c: c.c, a: c.a?.colspan ? { colspan: c.a.colspan } : undefined, k: v[i] ? [v[i]] : [] })) });
    const pad = Math.max(0, trs.filter(tr => !isHead(tr)).length - data.length);
    return { ...sec, k: [...trs.filter(isHead), ...data.map(row), ...Array.from({ length: pad }, () => row([]))] };
  }) };
}

/** id of a field: its EGL name when it has one, otherwise its place in the layout */
export const fieldId = (n: SElement, path: string) => String(n.a?.["data-w"] ?? path);

export function ScreenRenderer(p: RendererProps) {
  const C = (n: SElement) => n.c || undefined;
  const body = useMemo(() => p.def.body || [], [p.def]);
  const render = (n: SNode, path: string, group = "", opt = 0, box?: number): ReactNode => {
    if (typeof n === "string") return p.fill(n);
    const a = n.a || {};
    const lw = p.live && a["data-w"] ? p.live[String(a["data-w"])] : undefined;
    let cls = n.c || "";
    // a button / square turned off fades (egl-off); a field turned off looks like a read-only box (its "ro" look), as the reference
    if (lw && lw.enabled === false && !/\begl-off\b/.test(cls) && !/^(input|textarea|select)$/.test(n.t)) cls += " egl-off";
    if (lw && lw.enabled !== false) cls = cls.replace(/\begl-off\b/, "egl-hot");
    if (cls !== (n.c || "")) n = { ...n, c: cls };
    const style = liveStyle(lw, styleOf(n));
    const id = fieldId(n, path);
    const boxW = /\bk-tbl\b/.test(cls) ? boxWidth(style) : box;   // a table's box: the table inside follows it (tableFit.ts)
    const kids = () => (n.k || []).map((k, i) => render(k, `${path}.${i}`, a["data-w"] ? String(a["data-w"]) : group, a["data-opt"] ? Number(a["data-opt"]) : a["data-w"] ? i + 1 : opt, boxW));
    const gl = p.live && group ? p.live[group] : undefined;

    if (n.html) return <span key={path} className={cls || undefined} style={style} dangerouslySetInnerHTML={{ __html: n.html }} />;
    switch (p.def.flow && n.t === "table" ? "flow-table" : n.t) {
      case "input": {
        const type = String(a.type || "text");
        if (type === "radio" && gl && p.onSelect) {   // live: the set's selection is the engine's
          return <input key={path} type="radio" name={"radio:" + group} className={C(n)} style={style} checked={(gl.selected || [])[0] === opt}
            disabled={gl.enabled === false} aria-label={String(a.title || group || "option")} onChange={() => p.onSelect!(group, opt)} />;
        }
        if (type === "radio") {         // one choice per set: the set's value is the chosen option's path
          const g = "radio:" + (group || path), cur = p.values[g];
          return <input key={path} type="radio" name={g} className={C(n)} style={style} checked={cur === undefined ? !!a.checked : cur === path} disabled={!!a.disabled}
            aria-label={String(a.title || group || "option")} onChange={() => p.setValue(g, path)} />;
        }
        if (type === "checkbox") {
          // a check box inside a named toggle (div[data-w=Toggle_Button1] > input): the toggle's EGL name is the widget
          const name = a["data-w"] ? id : group || id, w = a["data-w"] ? lw : (p.live && group ? p.live[group] : undefined);
          const v = p.values[name] ?? w?.checked ?? !!a.checked;
          const off = w?.enabled === false || (!!a.disabled && w?.enabled !== true);
          return <input key={path} type="checkbox" className={C(n)} style={style} checked={!!v} disabled={off}
            aria-label={String(a.title || name || "check")} onChange={e => p.setValue(name, e.target.checked)} />;
        }
        const ro = (!!a.readonly && lw?.enabled !== true) || lw?.enabled === false;
        return <input key={path} type="text" name={String(a["data-w"] || "")} data-w={a["data-w"] as string | undefined} className={[ro ? cls : cls.replace(/\bro\b/, ""), ro && !/\bro\b/.test(cls) ? "ro" : ""].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || undefined} style={style}
          value={String(p.values[id] ?? (lw?.value !== undefined ? p.fill(lw.value) : p.live ? "" : p.fill(String(a.value ?? ""))))} readOnly={ro} tabIndex={ro ? -1 : undefined}
          maxLength={a.maxlength ? Number(a.maxlength) : undefined} autoComplete="off" spellCheck={false} autoFocus={lw?.focus}
          aria-label={String(a.title || a["data-w"] || "field")} onChange={e => p.setValue(id, e.target.value)}
          onBlur={() => p.onCommit?.(id)} />;
      }
      case "textarea": {
        const ro = (!!a.readonly && lw?.enabled !== true) || lw?.enabled === false;
        return <textarea key={path} name={String(a["data-w"] || "")} data-w={a["data-w"] as string | undefined} className={[ro ? cls : cls.replace(/\bro\b/, ""), ro && !/\bro\b/.test(cls) ? "ro" : ""].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || undefined} style={style}
          value={String(p.values[id] ?? (lw?.value !== undefined ? p.fill(lw.value) : p.live ? "" : p.fill(String(a.value ?? ""))))} readOnly={ro} maxLength={a.maxlength ? Number(a.maxlength) : undefined}
          aria-label={String(a["data-w"] || "text")} onChange={e => p.setValue(id, e.target.value)} onBlur={() => p.onCommit?.(id)} />;
      }
      case "select":
        if (lw && p.onSelect && lw.items) {   // the list's items come from the engine / the page (else the captured ones)
          const sel = (lw.selected || [])[0] || 0;
          // nothing chosen yet: the captured first entry stands in the closed box. When the page's own list holds that same entry (ALL, or a yard code),
          // the stand-in would read as a second copy of it, and as chosen: it is left blank, as the old screens' empty first row is
          const ph = String((n.o || [])[0]?.[1] || ""), listed = ph.trim() !== "" && lw.items.some(t => t.trim().toUpperCase() === ph.trim().toUpperCase());
          return <select key={path} name={String(a["data-w"] || "")} data-w={a["data-w"] as string | undefined} className={cls || undefined} style={style} disabled={lw.enabled === false}
            value={String(sel)} aria-label={String(a["data-w"] || "list")} onChange={e => p.onSelect!(String(a["data-w"]), Number(e.target.value))}>
            {sel === 0 && <option value="0">{listed ? "" : ph}</option>}
            {(lw.items || []).map((t, i) => <option key={i} value={i + 1}>{t}</option>)}
          </select>;
        }
        return <select key={path} name={String(a["data-w"] || "")} data-w={a["data-w"] as string | undefined} className={cls || undefined} style={style} disabled={lw ? lw.enabled === false : !!a.disabled}
          value={String(p.values[id] ?? lw?.value ?? a.value ?? "")} aria-label={String(a["data-w"] || "list")} onChange={e => p.setValue(id, e.target.value)}>
          {(n.o || []).map(([v, t], i) => <option key={i} value={v}>{t}</option>)}
        </select>;
      case "button":
        return <button key={path} type="button" data-w={a["data-w"] as string | undefined} className={cls || undefined} style={style} disabled={lw ? lw.enabled === false : !!a.disabled} title={a.title ? String(a.title) : undefined}
          onClick={() => p.onPress(a["data-w"] as string | undefined, caption(n).trim() || String(a.title || ""))}>{kids()}</button>;
      case "table": {
        const tableId = path;
        const data = gl?.rows ?? (group ? p.rows?.[group] : undefined);
        const tbl = data ? withRows(n, data) : n;
        // live: the selected row is the engine's; rows are counted after the heading rows
        let heads = 0;
        for (const sec of tbl.k || []) if (typeof sec !== "string" && sec.t === "tbody") { heads = (sec.k || []).filter(isHead).length; break; }
        const liveSel = gl && p.onSelect ? ((gl.selected || [])[0] || 0) > 0 ? (gl.selected || [])[0] - 1 + heads : -1 : -1;   // nothing picked (0): no row, not the heading row
        return (
          <table key={path} className={cls || undefined} style={fluidTable(style, box)}>
            {(tbl.k || []).map((sec, si) => {
              if (typeof sec === "string") return null;
              if (sec.t === "colgroup") return <colgroup key={si}>{(sec.k || []).map((c, ci) => typeof c === "string" ? null : <col key={ci} className={c.c} style={styleOf(c)} />)}</colgroup>;
              const Sec = sec.t === "thead" ? "thead" : "tbody";
              return <Sec key={si}>{(sec.k || []).map((tr, ri) => {
                if (typeof tr === "string") return null;
                const sel = Sec === "tbody" && (liveSel >= 0 || (gl && p.onSelect) ? ri === liveSel : p.selected[tableId] === ri);
                const dataRow = gl && p.onSelect && Sec === "tbody" && ri >= heads && ri - heads < (data?.length ?? 0);
                const trc = [(tr.c || "").replace(/\bsel\b/, ""), sel ? "sel" : ""].join(" ").trim();
                return <tr key={ri} className={trc || undefined} style={styleOf(tr)}
                  onClick={Sec === "tbody" ? () => (gl && p.onSelect ? dataRow && p.onSelect(group, ri - heads + 1) : p.onSelectRow(tableId, ri)) : undefined}>
                  {(tr.k || []).map((c, ci) => {
                    if (typeof c === "string") return null;
                    const C = c.t === "th" ? "th" : "td";
                    return <C key={ci} colSpan={c.a?.colspan ? Number(c.a.colspan) : undefined} rowSpan={c.a?.rowspan ? Number(c.a.rowspan) : undefined} style={styleOf(c)}
                      className={c.c || undefined} title={c.a?.title ? String(c.a.title) : undefined}>
                      {(c.k || []).map((k, ki) => render(k, `${path}.${si}.${ri}.${ci}.${ki}`))}
                    </C>;
                  })}
                </tr>;
              })}</Sec>;
            })}
          </table>);
      }
      case "a":
        return <a key={path} className={cls || undefined} href={a.href ? String(a.href) : undefined} style={style} onClick={() => p.onPress(a["data-w"] as string | undefined, caption(n).trim())}>{kids()}</a>;
      case "img":
        return <img key={path} src="/bart-logo.png" alt="BART" className={cls || undefined} style={style} />;
      case "br": return <br key={path} />;
      case "label": case "u": case "b": case "small": case "i": case "s": case "mark": case "ol": case "li": case "span": case "fieldset": case "legend":
      default: {
        const pressable = /\b(sq3d|hs|egl-hot|k-btn|btn|mi|ms)\b/.test(cls) && n.t !== "span";
        const off = pressable && /\b(egl-off|dis)\b/.test(cls);
        const clickable = pressable && !off;
        const tag = TAGS.has(n.t) ? n.t : "div";
        // live: a label's or button's text is the widget's value
        const children = lw?.value !== undefined && textOnly(n) && !/\b(k-tbl|tbl|k-grp|group)\b/.test(cls)
          ? (n.k || []).some(k => typeof k !== "string") ? [<span key="v">{lw.value}</span>] : [lw.value] : kids();
        return createElement(tag, {
          key: path, className: C(n), style, "data-w": a["data-w"] as string | undefined,
          title: a.title ? String(a.title) : undefined,
          // a cell of a web page's table (def.flow tables come through here) keeps the columns it spans
          ...(n.t === "td" || n.t === "th" ? { colSpan: a.colspan ? Number(a.colspan) : undefined, rowSpan: a.rowspan ? Number(a.rowspan) : undefined } : {}),
          ...(off ? { role: "button", "aria-disabled": true } : {}),
          ...(clickable ? { role: "button", tabIndex: 0, onClick: () => p.onPress(a["data-w"] as string | undefined, String(a.title || caption(n)).trim()),
            onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") p.onPress(a["data-w"] as string | undefined, String(a.title || caption(n)).trim()); } } : {}),
        }, ...children);
      }
    }
  };
  return <>{body.map((n, i) => render(n, String(i)))}</>;
}

/** every field of a screen with its starting value (for Clear and for the action request) */
export function initialValues(def: ScreenDef, fill: (v: string) => string = v => v): Record<string, { name: string; value: string | boolean; ro: boolean }> {
  const out: Record<string, { name: string; value: string | boolean; ro: boolean }> = {};
  const walk = (n: SNode, path: string) => {
    if (typeof n === "string") return;
    if (n.t === "input" || n.t === "textarea" || n.t === "select") {
      const a = n.a || {}, cb = a.type === "checkbox" || a.type === "radio";
      out[fieldId(n, path)] = { name: String(a["data-w"] || ""), value: cb ? !!a.checked : fill(String(a.value ?? "")), ro: !!a.readonly };
    }
    if (n.t === "table") return;     // table cells hold no fields
    (n.k || []).forEach((k, i) => walk(k, `${path}.${i}`));
  };
  (def.body || []).forEach((n, i) => walk(n, String(i)));
  return out;
}
