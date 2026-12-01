/* The map card's header and bar, as the reference map view draws them (.mv-hd, .mv-bar): the map's icon, name, screen code
 * and mode; ReFresh / Pseudo Status Train / Print up front (ReFresh first and blue), every other button of the old map and
 * its links in the Actions menu; full screen and Return at the right; under it the legend, 3D / 2D and Fit / 100%.
 * The look is the reference CSS (styles/reference-states.css). */
import { useEffect, useRef, useState } from "react";
import type { MapButton } from "./actions/actions";
import type { Drawing } from "./drawing";

const I = {
  dots: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  shop: '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
  yard: '<path d="M3 7h18M3 12h18M3 17h18"/><path d="M6 5v14M12 5v14M18 5v14" opacity=".45"/>',
  fsIn: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  fsOut: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
};
const Svg = ({ d, size = 15, w = 2.2, className }: { d: string; size?: number; w?: number; className?: string }) =>
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
const MV_COL: Record<string, string> = { cy: "#3552c8", dy: "#e2401d", ry: "#c4916a", hy: "#2f9a3a", go: "#2b5c9e", pm: "#c0602a", us: "#2f3cc0", ng: "#d92d20" };
const iconOf = (t: string) => /refresh/i.test(t) ? I.refresh : /print/i.test(t) ? I.print : "";
/** the caption the reference shows: the old map screen's own ("ReFresh"), Pseudo Status Train in full */
const shown = (t: string) => /pseudo stat/i.test(t) ? "Pseudo Status Train" : /^refresh( map)?$/i.test(t.trim()) ? "ReFresh" : t;

export function MapHeader({ drawing, shop, update, buttons, exit, links, onLink, full, onFull, is3d, onMode, can3d, size, onSize }: {
  drawing: Drawing; shop: boolean; update: boolean; buttons: MapButton[]; exit?: MapButton; links: string[]; onLink: (i: number) => void;
  full: boolean; onFull: () => void; is3d: boolean; onMode: (three: boolean) => void; can3d: boolean; size: "fit" | "1"; onSize: (s: "fit" | "1") => void;
}) {
  const [menu, setMenu] = useState(false);
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => { if (!more.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", down); return () => document.removeEventListener("mousedown", down);
  }, [menu]);
  const name = drawing.title.replace(/\s*[-(]*\s*(inquiry|update)\)?\s*$/i, "").trim();
  // up front: ReFresh, Pseudo Status Train, Print (yard maps in that order); Dublin and Pittsburg show every button
  const all = /dublin|pittsburg/i.test(name);
  const rank = (t: string) => /refresh/i.test(t) ? 0 : /pseudo stat/i.test(t) ? 1 : /print/i.test(t) ? 2 : 3;
  const front = buttons.map((b, i) => ({ b, i })).filter(({ b }) => all || /refresh|pseudo stat|print/i.test(b.label))
    .sort((a, c) => shop ? a.i - c.i : rank(a.b.label) - rank(c.b.label) || a.i - c.i).map(x => x.b);
  // 3D / 2D: in 2D in the bar, in 3D (the bar is hidden) among the tools at the right, where the reference moves it
  const modeToggle = (
    <div className="mv-zoom mv-mode" role="group" aria-label="Map view" hidden={!can3d}>
      <button type="button" aria-pressed={is3d} title="3D view (V)" onClick={() => onMode(true)}>3D</button>
      <button type="button" aria-pressed={!is3d} title="2D view, the classic flat map (V)" onClick={() => onMode(false)}>2D</button>
    </div>);
  return (
      <header className="mv-hd">
        <span className="mv-ic"><Svg d={shop ? I.shop : I.yard} size={20} w={2} /></span>
        <div className="mv-ttl"><b>{name}{drawing.code && <> <span className="mv-code">{drawing.code}</span></>}</b><small>{update ? "Update" : "Inquiry"}</small></div>
        <div className="mv-acts">
          {front.map(b => (
            <button key={b.id} type="button" className={`mv-b${/refresh/i.test(b.label) ? " pri" : ""}`} title={shown(b.label)} disabled={b.disabled} onClick={() => b.run()}>
              {iconOf(b.label) && <Svg d={iconOf(b.label)} />}{shown(b.label)}
            </button>))}
        </div>
        <div className="mv-bar">
          {drawing.legend.length > 0 && (
            <div className="mv-leg"><span>{(drawing.legendHead || "Legend").replace(/:$/, "")}</span>
              {drawing.legend.map(([t, st]) => {   // [name, "--c:#3552c8"] (or a colour class: cy, dy …)
                const c = /--c:\s*([^;]+)/.exec(st)?.[1] || MV_COL[st] || "#8592a6";
                return <span key={t} className="mv-chip" style={{ "--c": c } as React.CSSProperties}><i />{t}</span>; })}
            </div>)}
          {!is3d && modeToggle}
          <div className="mv-zoom mv-size" role="group" aria-label="Map size">
            <button type="button" aria-pressed={size === "fit"} title="Fit the whole map on the screen" onClick={() => onSize("fit")}>Fit</button>
            <button type="button" aria-pressed={size === "1"} title="Full size – scroll inside the map" onClick={() => onSize("1")}>100%</button>
          </div>
        </div>
        <div className="mv-tools">
          {is3d && modeToggle}
          {(buttons.length > 0 || links.length > 0) && (
            <div className="mv-more" ref={more}>
              <button type="button" className="mv-b mv-more-b" aria-haspopup="menu" aria-expanded={menu} title="Map actions" onClick={() => setMenu(m => !m)}>
                <Svg d={I.dots} w={2} /><span>Actions</span><Svg d={I.chev} size={13} className="mv-chev" />
              </button>
              <div className="mv-pop" role="menu" hidden={!menu}>
                {buttons.map(b => (
                  <button key={b.id} type="button" role="menuitem" disabled={b.disabled} onClick={() => { setMenu(false); b.run(); }}>
                    {iconOf(b.label) ? <Svg d={iconOf(b.label)} /> : <i />}{/^refresh( map)?$/i.test(b.label.trim()) ? "ReFresh" : b.label}
                  </button>))}
                {links.map((l, i) => <button key={"l" + i} type="button" role="menuitem" onClick={() => { setMenu(false); onLink(i); }}><i />{l}</button>)}
              </div>
            </div>)}
          <button type="button" className="mv-b mv-ico" title={full ? "Exit full screen (F or Esc)" : "Full screen (F)"} aria-label={full ? "Exit full screen" : "Full screen"} onClick={onFull}>
            <Svg d={I.fsIn} size={16} w={2} className="fs-in" /><Svg d={I.fsOut} size={16} w={2} className="fs-out" />
          </button>
          {exit && <button type="button" className="mv-b mv-exit" title="Return" onClick={() => exit.run()}><Svg d={I.back} />Return</button>}
        </div>
      </header>
  );
}
