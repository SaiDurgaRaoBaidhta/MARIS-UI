/* The search box in the top bar (the reference's global search): cars, yards & shops, tracks, menu functions and screens in
 * one list under the box. Arrow keys move, Enter opens, Escape closes, "/" anywhere puts the cursor in the box. */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { setHome } from "@/features/home/homeState";
import { MENUS, canUpdateYards, menuItemOff } from "@/features/menu/api";
import { allowedApplications, useMainMenu } from "@/features/menu/mainMenu";
import { KNOWN } from "@/features/screens/registry";
import { splitTitle } from "@/features/screens/ScreenPage";
import { fetchFleet } from "@/features/yard-tracking/api";
import type { Fleet } from "@/features/yard-tracking/types";
import { useApp } from "@/shared/lib/app-state";
import { Icon } from "@/shared/ui/Icon";
import { QUICK } from "./quick";

type Hit = { g: string; t: string; d: string; k?: string; go: () => void };
const ORDER = ["Cars", "Yards & shops", "Tracks", "Functions", "Screens"];
const carId = (c: string) => String(c).replace(/[^0-9A-Z]/gi, "");

export function GlobalSearch() {
  const app = useApp();
  const mainMenu = useMainMenu(app.session).menu;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const [F, setF] = useState<Fleet | null>(null);
  const box = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null);
  useEffect(() => { fetchFleet().then(setF).catch(() => { /* no fleet: search the rest */ }); }, []);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement?.tagName || "")) { e.preventDefault(); inp.current?.focus(); } };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, []);

  const index = useMemo<Hit[]>(() => {
    const out: Hit[] = [], seen = new Set<string>();
    const map = (code: string, shop: boolean) => () => app.go({ kind: "map", yard: code, shop, label: `${F?.yards[code]?.name || code} ${shop ? "Shop Map" : "Map"}` });
    if (F) {
      for (const code of F.mapYards) for (const t of F.fleet[code] || []) for (const c of t.cars) if (c)
        out.push({ g: "Cars", t: carId(c.car), d: `${c.stat || ""} · ${code} ${t.id}`, go: () => { setHome({ f: "all", yard: null, q: carId(c.car) }); app.go({ kind: "home" }); } });
      for (const code of F.mapYards) { const y = F.yards[code]; const n = (F.fleet[code] || []).reduce((s, t) => s + t.cars.filter(Boolean).length, 0);
        out.push({ g: "Yards & shops", t: y?.name || code, d: `${code} · ${n} cars`, k: code, go: map(code, false) }); }
      for (const code of F.mapYards) { const y = F.yards[code]; if (y?.shop) out.push({ g: "Yards & shops", t: (y.name || code).replace(/ Yard$/, "") + " Shop", d: `${code} · shop map`, k: code, go: map(code, true) }); }
      for (const code of F.mapYards) for (const t of F.fleet[code] || []) out.push({ g: "Tracks", t: t.id, d: `${code} · ${t.cars.filter(Boolean).length} cars`, go: map(code, false) });
    }
    const allowed = allowedApplications(mainMenu);     // the old main menu's (MRS00I) applications for this group
    for (const s of MENUS.sections) { if (!allowed.includes(s.cap)) continue;
      for (const g of s.groups || []) for (const it of g.list) { if (it.dis || !it.key || seen.has(it.label) || menuItemOff(s.cap, it.label, app.session, s.to, mainMenu?.passDown)) continue; seen.add(it.label);
        const key = it.key; out.push({ g: "Functions", t: it.label, d: s.cap, go: () => { app.go({ kind: "menu", section: s.cap }); app.open({ kind: "screen", key, label: it.label }); } }); } }
    for (const x of QUICK) if (!seen.has(x.label)) { seen.add(x.label); out.push({ g: "Functions", t: x.label, d: "Quick access", go: () => app.go(x.page) }); }
    // the System Wide Map (VHYT99I) is a rebuilt page the screen index does not list: found by name and code like the other screens
    out.push({ g: "Screens", t: `System Wide Map (${canUpdateYards(app.session) ? "Update" : "Inquiry"})`, d: "VHYT99I", k: "VHYT99I", go: () => app.go({ kind: "screen", key: "egl:VHYT99I", label: "System Wide Map" }) });
    for (const [key, info] of Object.entries(KNOWN)) { if (!key.startsWith("egl:") || info.missing) continue;
      const code = key.slice(4); const name = splitTitle(info.title)[1] || info.title;
      out.push({ g: "Screens", t: name, d: code, k: code, go: () => app.go({ kind: "screen", key, label: name }) }); }
    return out;
  }, [F, app, mainMenu]);

  const items = useMemo(() => {
    const t = q.trim().toLowerCase(); if (!t) return [];
    const words = t.split(/\s+/);
    const score = (it: Hit) => { const hay = `${it.t} ${it.d} ${it.k || ""}`.toLowerCase(); if (!words.every(w => hay.includes(w))) return -1;
      const x = it.t.toLowerCase(); return x === t ? 3 : x.startsWith(t) ? 2 : 1; };
    const hits = index.map(it => [it, score(it)] as const).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    return ORDER.flatMap(g => hits.filter(x => x[0].g === g).slice(0, 6).map(x => x[0]));
  }, [q, index]);

  const pick = (i: number) => { const it = items[i]; if (!it) return; setOpen(false); setQ(""); inp.current?.blur(); it.go(); };
  let gPrev = "";
  return (
    <div className="sd-search tb-search" ref={box}>
      <Icon name="search" size={15} />
      <input ref={inp} type="search" placeholder="Search cars, yards, tracks, functions…" aria-label="Search everything" autoComplete="off" value={q}
        onChange={e => { setQ(e.target.value); setSel(0); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === "ArrowDown") { e.preventDefault(); if (items.length) setSel(s => (s + 1) % items.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); if (items.length) setSel(s => (s - 1 + items.length) % items.length); }
          else if (e.key === "Enter") { e.preventDefault(); pick(sel); }
          else if (e.key === "Escape") { setOpen(false); inp.current?.blur(); }
        }} />
      <div className="gs-pop" hidden={!open || !q.trim()} role="listbox">
        {items.length ? items.map((it, i) => {
          const head = it.g !== gPrev ? <div className="gs-g">{it.g}</div> : null; gPrev = it.g;
          return <Fragment key={i}>{head}
            <button type="button" className={`gs-it${i === sel ? " on" : ""}`} role="option" aria-selected={i === sel} onMouseDown={e => { e.preventDefault(); pick(i); }}><b>{it.t}</b><small>{it.d}</small></button></Fragment>;
        }) : <div className="gs-none">Nothing found for “{q.trim()}”</div>}
      </div>
    </div>
  );
}
