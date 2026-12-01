/* A menu's functions as the reference draws them (#wv-view .sp-cols): one card per group of the old menu screen, each
 * function a row with its icon. Cards go into columns, tallest first, each into the shortest column, so the columns end
 * close together; the Vehicle Yard Tracking menus keep MARIS's order in a grid instead. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useElementWidth } from "@/shared/hooks/useElementWidth";
import { useApp } from "@/shared/lib/app-state";
import { Icon } from "@/shared/ui/Icon";
import { iconFor } from "@/shared/ui/icons";

export interface Tile { label: string; i: number; open?: () => void }
export interface TileGroup { name: string; list: Tile[] }

/* Vehicle Yard Tracking menus: yards in this order, then Shop Map, Yard Map, Reports, Pseudo Trains in each */
const YT_ORDER = ["hayward yard", "daly city yard", "berryessa station", "richmond yard", "concord yard", "system wide", "dublin/pleasanton", "pittsburg/baypoint", "milbrae storage"];
const itemRank = (t: string) => /^shop map/i.test(t) ? 0 : /map$/i.test(t) ? 1 : /^reports?$/i.test(t) ? 2 : /pseudo/i.test(t) ? 3 : 4;
const norm = (n: string) => n.replace(/\s+/g, " ").trim().toLowerCase();

function arrange(groups: TileGroup[]): { groups: TileGroup[]; fixed: boolean } {
  const fixed = groups.some(g => norm(g.name) === "hayward yard") && groups.some(g => norm(g.name) === "system wide");
  if (!fixed) return { groups, fixed };
  const rank = (g: TileGroup) => { const i = YT_ORDER.indexOf(norm(g.name)); return i < 0 ? 99 : i; };
  return { fixed, groups: [...groups].sort((a, b) => rank(a) - rank(b)).map(g => ({ ...g, list: [...g.list].sort((a, b) => itemRank(a.label) - itemRank(b.label)) })) };
}

export function MenuTiles({ groups: raw }: { groups: TileGroup[] }) {
  const app = useApp();
  const [ref, width] = useElementWidth();
  const { groups, fixed } = arrange(raw);
  const used = new Map<string, string>();
  const icons = new Map(groups.flatMap(g => g.list.map(it => [g.name + it.i, iconFor(it.label, used)] as const)));
  // the cards' drawn heights (measured after the first draw; until then an estimate)
  const [heights, setHeights] = useState<Record<string, number>>({});
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const h: Record<string, number> = {};
    box.current?.querySelectorAll<HTMLElement>(".sp-card").forEach(c => { h[c.dataset.g!] = c.offsetHeight; });
    if (groups.some(g => h[g.name] !== heights[g.name])) setHeights(h);
  });
  // a menu page (also one reached as a screen, e.g. a sub menu): the reference CSS draws #wv-view for data-page=menu
  useEffect(() => {
    const B = document.body, t = setTimeout(() => { B.dataset.page = "menu"; });
    return () => { clearTimeout(t); if (B.dataset.page === "menu") B.dataset.page = "screen"; };
  }, []);
  const n = groups.length === 1 ? 1 : Math.max(1, Math.min(groups.length, Math.floor(width / 330)));
  const hOf = (g: TileGroup) => heights[g.name] ?? 60 + g.list.length * 50;
  let cols: TileGroup[][] = [];
  if (!fixed) {
    const cs = Array.from({ length: n }, () => ({ h: 0, list: [] as TileGroup[] }));
    [...groups].sort((a, b) => hOf(b) - hOf(a)).forEach(g => { const c = cs.reduce((a, b) => b.h < a.h ? b : a); c.h += (c.list.length ? 18 : 0) + hOf(g); c.list.push(g); });
    cols = cs.map(c => c.list);
  }
  const card = (g: TileGroup) => (
    <section key={g.name} data-g={g.name} className={`sp-card${groups.length === 1 ? " solo" : ""}`}>
      <h3>{g.name}</h3>
      {g.list.map(it => (
        <button key={it.i} className="sp-it" onClick={() => it.open ? it.open() : app.info("Sorry, this function is still under development")}>
          <span className="ico"><Icon name={icons.get(g.name + it.i) || "file"} size={15} /></span><span className="tx">{it.label}</span><span className="go"><Icon name="chev" size={14} /></span>
        </button>))}
    </section>);
  return (
    <div id="wv-view" ref={ref}>
      <div ref={box} className={`sp-cols${fixed ? " r30-grid" : ""}`}>
        {fixed ? groups.map(card) : cols.map((c, i) => <div key={i} className="sp-col">{c.map(card)}</div>)}
      </div>
    </div>
  );
}
