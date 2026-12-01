/* Home: the fleet overview, drawn as the reference draws it (#wv-view: greeting, five KPI cards, the Yards and shops column
 * and the All cars table). The cars come from MARIS (GET /api/v1/fleet, program VHSW01A). MARIS sends no track capacity,
 * so where the reference shows track space used the page shows tracks in use and the busiest yard instead. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fetchFleet } from "@/features/yard-tracking/api";
import type { Car, Fleet, Yard } from "@/features/yard-tracking/types";
import { useApp } from "@/shared/lib/app-state";
import { Icon } from "@/shared/ui/Icon";
import { PageHead } from "@/shared/ui/PageHead";
import { setHome, useHome, type SortKey } from "./homeState";

/* status groups: colour and severity order */
const GRP = { go: ["GO", "#8cc4a5"], hi: ["GO & high PM", "#e8c48c"], usable: ["Usable", "#9fb8e3"], nogo: ["NO GO / holds", "#e4a3a3"] } as const;
type G = keyof typeof GRP;
const SEV: Record<G, number> = { nogo: 0, hi: 1, usable: 2, go: 3 };
const grpOf = (c: Car): G => c.stat === "GO" ? "go" : c.stat === "USABLE" ? "usable" : /^(HIGH|HPM)$/.test(c.stat) ? "hi" : "nogo";
const carId = (c: Car) => String(c.car).replace(/[^0-9A-Z]/gi, "");
type Row = { c: Car; id: string; code: string; track: string; g: G };
type YardStat = { code: string; y: Yard; cnt: Record<G, number>; cars: number; slots: number; occ: number; tracks: number };
const SEGS = ["#2f6fd6", "#5cb2ef", "#1e3a6e", "#6f8fe0", "#8ec4ef", "#2b3f66", "#9fb2d8", "#3f7ae0"];
const KEY: Record<SortKey, (r: Row) => string> = { id: r => r.id, sev: r => SEV[r.g] + r.c.stat, code: r => r.code, track: r => String(r.track), home: r => r.c.home || "" };
const PER = 25;

function summarize(F: Fleet) {
  const yards: YardStat[] = [], all: Record<G, number> = { go: 0, hi: 0, usable: 0, nogo: 0 }, cars: Row[] = []; let slots = 0, tracks = 0;
  F.mapYards.forEach(code => {
    const cnt: Record<G, number> = { go: 0, hi: 0, usable: 0, nogo: 0 }; let n = 0, sl = 0, used = 0;
    (F.fleet[code] || []).forEach(t => { if (t.cars.some(Boolean)) used++; t.cars.forEach(c => { sl++; if (!c) return; n++; const g = grpOf(c); cnt[g]++; all[g]++; cars.push({ c, id: carId(c), code, track: t.id, g }); }); });
    slots += sl; tracks += used;
    yards.push({ code, y: F.yards[code] || { code, name: code, city: code, pseudo: code }, cnt, cars: n, slots: sl, occ: sl ? Math.round(100 * n / sl) : 0, tracks: used });
  });
  return { yards, all, cars, slots, tracks, total: cars.length };
}

function Ring({ p, c, tip, text }: { p: number; c: string; tip: string; text?: string }) {
  const r = 20, L = 2 * Math.PI * r;
  return (
    <span className="hm-ringw" data-tip={tip}>
      <svg className="hm-ring" viewBox="0 0 48 48" width="48" height="48" role="img" aria-label={tip}>
        <circle cx="24" cy="24" r={r} className="tr" /><circle cx="24" cy="24" r={r} stroke={c} strokeDasharray={`${(L * p / 100).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 24 24)" />
        <text x="24" y="28">{text ?? `${p}%`}</text>
      </svg>
    </span>);
}
function K2Ring({ p, c, label }: { p: number; c: string; label: string }) {
  const r = 26, L = 2 * Math.PI * r;
  return (
    <svg className="k2-ring" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} className="tr" /><circle cx="32" cy="32" r={r} stroke={c} strokeDasharray={`${(L * p / 100).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 32 32)" />
      <text x="32" y="36.5">{label}</text>
    </svg>);
}

export function HomePage() {
  const app = useApp();
  const s = app.session!;
  const HM = useHome();
  const [F, setF] = useState<Fleet | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { fetchFleet().then(setF).catch(e => setErr(e instanceof Error ? e.message : String(e))); }, []);
  const D = useMemo(() => F && summarize(F), [F]);
  const ycol = useRef<HTMLElement>(null), two = useRef<HTMLDivElement>(null);

  // the Yards and shops column is as tall as the window allows (down to the footer) and scrolls inside; the page itself does not scroll
  useLayoutEffect(() => {
    const fit = () => {
      const c = ycol.current; if (!c || !c.offsetParent) return;
      const f = document.querySelector(".mm-foot") as HTMLElement | null, bottom = f && f.offsetHeight ? f.getBoundingClientRect().top : window.innerHeight;
      const h = Math.max(280, Math.round(bottom - (c.getBoundingClientRect().top + window.scrollY) - 12)); c.style.height = h + "px";
      const wide = c.parentElement && getComputedStyle(c.parentElement).gridTemplateColumns.split(" ").length > 1;
      if (two.current) two.current.style.height = wide ? Math.max(h, 420) + "px" : "";
      if (!wide) { c.style.height = ""; return; }
      const se = document.scrollingElement!, over = se.scrollHeight - se.clientHeight;
      if (over > 0) { const h2 = Math.max(260, h - over); c.style.height = h2 + "px"; if (two.current) two.current.style.height = Math.max(h2, 260) + "px"; }
      se.scrollTop = 0;
    };
    fit(); let t = 0; const later = () => { clearTimeout(t); t = window.setTimeout(fit, 60); };
    window.addEventListener("resize", later); return () => { window.removeEventListener("resize", later); clearTimeout(t); };
  }, [D]);

  const h = new Date().getHours(), hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const openMap = (code: string, shop: boolean) => app.go({ kind: "map", yard: code, shop, label: `${F?.yards[code]?.name || code} ${shop ? "Shop Map" : "Map"}` });
  const openInv = (code: string) => app.go({ kind: "screen", key: "web:inv", label: "Yard Track Inventory", yard: code });
  const yName = (c: string) => F?.yards[c]?.name || c;
  const head = <PageHead title="Home" />;
  if (err) return <>{head}<div id="wv-view"><section className="db-hello"><div><h2>{hello}, {s.user}</h2></div></section><p className="hm-none" role="alert">The fleet could not be read from MARIS: {err}</p></div></>;
  if (!D) return <>{head}<div id="wv-view"><section className="db-hello"><div><h2>{hello}, {s.user}</h2></div></section><p className="hm-none" role="status">Loading the fleet…</p></div></>;

  const pct = (n: number) => D.total ? Math.round(100 * n / D.total) : 0;
  const att = D.all.nogo + D.all.hi, occ = D.slots ? Math.round(100 * D.total / D.slots) : 0;
  const capKnown = F?.capacityKnown !== false;
  const busy = [...D.yards].sort((a, b) => capKnown ? b.occ - a.occ : b.cars - a.cars)[0] || D.yards[0];
  // the needs-attention split: NO GO, PM due (high PM hours / PM), holds (everything else that is out)
  const attN = { nogo: 0, pm: 0, hold: 0 };
  D.cars.forEach(r => { if (r.g !== "nogo" && r.g !== "hi") return; const st = String(r.c.stat || ""); if (r.g === "hi" || /^(PM|HIGH|HPM)$/.test(st)) attN.pm++; else if (st === "NO GO") attN.nogo++; else attN.hold++; });

  const inYard = D.cars.filter(r => !HM.yard || r.code === HM.yard);
  const byF = (r: Row) => HM.f === "all" || (HM.f === "att" ? r.g === "nogo" || r.g === "hi" : HM.f.startsWith("s:") ? r.c.stat === HM.f.slice(2) : r.g === HM.f);
  const Q = HM.q.trim().toUpperCase(), key = KEY[HM.sort];
  const rows = inYard.filter(byF).filter(r => !Q || [r.id, r.c.stat, r.code, r.track, r.c.home, r.c.from].join(" ").toUpperCase().includes(Q))
    .sort((a, b) => HM.dir * (key(a).localeCompare(key(b), undefined, { numeric: true }) || a.code.localeCompare(b.code) || a.id.localeCompare(b.id, undefined, { numeric: true })));
  const n = (k: string) => inYard.filter(r => k === "all" || (k === "att" ? r.g === "nogo" || r.g === "hi" : r.g === k)).length;
  const chips = ([["all", "All"], ["att", "Needs attention"], ["go", "GO"], ["nogo", "NO GO / holds"], ["hi", "GO & high PM"], ["usable", "Usable"]] as [string, string][]).filter(([k]) => k === HM.f || n(k));
  if (HM.f.startsWith("s:")) chips.push([HM.f, HM.f.slice(2)]);
  const fName = HM.f === "all" ? "All cars" : HM.f === "att" ? "Cars needing attention" : HM.f.startsWith("s:") ? "Cars in status " + HM.f.slice(2) : GRP[HM.f as G][0] + " cars";
  const pages = Math.max(1, Math.ceil(rows.length / PER)), cur = Math.min(Math.max(1, HM.page), pages), from = (cur - 1) * PER;
  const nums: (number | "…")[] = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - cur) <= 1) nums.push(i); else if (nums[nums.length - 1] !== "…") nums.push("…");
  const th = (k: SortKey, t: string) => {
    const on = HM.picked && HM.sort === k;
    return <th data-s={k} className={`${on ? "on" : ""}${on && HM.dir < 0 ? " up" : ""}` || undefined} onClick={() => setHome(HM.sort === k && HM.picked ? { dir: (-HM.dir) as 1 | -1 } : { sort: k, dir: 1, picked: true })}>{t}</th>;
  };

  return (
    <>
      {head}
      <div id="wv-view">
        <section className="db-hello"><div><h2>{hello}, {s.user}</h2></div></section>
        <div className="hm-kpis hm-k2">
          <button type="button" className="hm-kpi k2" data-f="all" style={{ "--c": "#2f6fd6" } as React.CSSProperties} onClick={() => setHome({ f: "all", yard: null })}>
            <span className="k2-h"><em className="k2-ic"><Icon name="train" /></em>Cars tracked</span><b>{D.total.toLocaleString()}</b><small>across {D.yards.filter(y => y.cars).length} yards &amp; shops</small>
            <div className="k2-segs">{D.yards.filter(y => y.cars).map((y, i) => <i key={y.code} style={{ flex: y.cars, background: SEGS[i % 8] }} title={`${y.y.name}: ${y.cars} cars`} />)}</div>
          </button>
          <button type="button" className="hm-kpi k2" data-f="go" style={{ "--c": "#2e9a64" } as React.CSSProperties} onClick={() => setHome({ f: "go" })}>
            <span className="k2-h"><em className="k2-ic"><Icon name="check" /></em>Ready (GO)</span><b>{D.all.go.toLocaleString()}</b><small>{pct(D.all.go)}% of the fleet</small>
            <K2Ring p={pct(D.all.go)} c="#3a9a68" label={pct(D.all.go) + "%"} />
          </button>
          <button type="button" className="hm-kpi k2" data-f="att" style={{ "--c": "#d0453f" } as React.CSSProperties} onClick={() => setHome({ f: "att" })}>
            <span className="k2-h"><em className="k2-ic"><Icon name="alert" /></em>Needs attention</span><b>{att}<i>{D.total ? (100 * att / D.total).toFixed(1) : 0}% of fleet</i></b>
            <div className="k2-chips"><span className="r">{attN.nogo} NO GO</span><span className="o">{attN.pm} PM due</span><span className="p">{attN.hold} HOLD</span></div>
          </button>
          {capKnown
            ? <div className="hm-kpi k2 info" style={{ "--c": "#2f6fd6" } as React.CSSProperties}>
                <span className="k2-h"><em className="k2-ic"><Icon name="rails" /></em>Track space used</span><b>{occ}<i>%</i></b><small>{D.total.toLocaleString()} of {D.slots.toLocaleString()} · {(D.slots - D.total).toLocaleString()} free</small>
                <div className="k2-bar"><i style={{ width: occ + "%" }} /></div></div>
            : <div className="hm-kpi k2 info" style={{ "--c": "#2f6fd6" } as React.CSSProperties}>
                <span className="k2-h"><em className="k2-ic"><Icon name="rails" /></em>Tracks in use</span><b>{D.tracks}</b><small>MARIS sends no track capacity</small>
                <div className="k2-bar"><i style={{ width: "100%" }} /></div></div>}
          {busy && <button type="button" className="hm-kpi k2" data-y={busy.code} style={{ "--c": "#d98a2b" } as React.CSSProperties} onClick={() => setHome({ yard: HM.yard === busy.code ? null : busy.code })}>
            {capKnown
              ? <><span className="k2-h"><em className="k2-ic"><Icon name="home" /></em>Fullest yard</span><b>{busy.occ}<i>%</i></b>
                  <small title={`${busy.y.name} · ${Math.max(0, busy.slots - busy.cars)} free`}>{busy.y.name.replace(/ Yard$/, "")} · {Math.max(0, busy.slots - busy.cars)} free</small><K2Ring p={busy.occ} c="#d98a2b" label={busy.code} /></>
              : <><span className="k2-h"><em className="k2-ic"><Icon name="home" /></em>Busiest yard</span><b>{busy.cars}<i> cars</i></b>
                  <small title={busy.y.name}>{busy.y.name.replace(/ Yard$/, "")} · {pct(busy.cars)}% of the fleet</small><K2Ring p={pct(busy.cars)} c="#d98a2b" label={busy.code} /></>}
          </button>}
        </div>
        <div className="hm-main">
          <section className="hm-ycol" ref={ycol}>
            <h3 className="db-h">Yards and shops</h3>
            <div className={`hm-yards${HM.yard ? " picked" : ""}`}>
              {D.yards.map(Y => {
                const out = Y.cnt.nogo + Y.cnt.hi;
                const tip = capKnown ? `Track space used: ${Y.cars} cars on ${Y.slots} car spaces (${Y.occ}%)` : `${Y.cars} cars, ${pct(Y.cars)}% of the cars tracked`;
                return (
                  <div key={Y.code} className={`hm-yard${HM.yard === Y.code ? " on" : ""}`} data-y={Y.code} tabIndex={0}
                    onClick={e => { if (!(e.target as Element).closest("[data-a]")) setHome({ yard: HM.yard === Y.code ? null : Y.code }); }}
                    onKeyDown={e => { if (e.key === "Enter" && e.target === e.currentTarget) openMap(Y.code, false); }}>
                    <div className="hm-yh"><div className="hm-yt"><span className="hm-yc">{Y.code}</span><b>{Y.y.name}</b></div>
                      <Ring p={capKnown ? Y.occ : pct(Y.cars)} c={capKnown && Y.occ >= 60 ? "#e2bd8c" : "#8fc0dd"} tip={tip} /></div>
                    <div className="hm-yn"><span><b>{Y.cars}</b> cars</span><span className="ok">{Y.cnt.go} GO</span>{out > 0 && <span className="bad">{out} out</span>}</div>
                    <div className="hm-ya">
                      <button type="button" data-a="map" onClick={() => openMap(Y.code, false)}><Icon name="map" size={13} />Yard map</button>
                      {Y.y.shop && <button type="button" data-a="shop" onClick={() => openMap(Y.code, true)}><Icon name="wrench" size={13} />Shop map</button>}
                      <button type="button" data-a="inv" onClick={() => openInv(Y.code)}><Icon name="list" size={13} />Inventory</button>
                    </div>
                  </div>);
              })}
            </div>
          </section>
          <div className="hm-two" ref={two}>
            <section className="hm-panel hm-cars">
              <div className="hm-ph"><h3><span className="hm-tt">{fName + (HM.yard ? " – " + yName(HM.yard) : "")}</span> <small className="hm-n">{rows.length} {rows.length === 1 ? "car" : "cars"}</small></h3>
                <label className="hm-q"><Icon name="search" size={14} /><input type="text" placeholder="Filter by car, status, track…" spellCheck={false} value={HM.q} onChange={e => setHome({ q: e.target.value })} /></label></div>
              <div className="hm-chips">
                {chips.map(([k, t]) => <button key={k} type="button" data-f={k} className={k === HM.f ? "on" : ""} style={GRP[k as G] ? { "--c": GRP[k as G][1] } as React.CSSProperties : undefined}
                  onClick={() => setHome({ f: k })}>{t}<i>{k.startsWith("s:") ? inYard.filter(r => r.c.stat === k.slice(2)).length : n(k)}</i></button>)}
                {HM.yard && <button type="button" className="yd" data-x="1" onClick={() => setHome({ yard: null })}>{yName(HM.yard)}<i><Icon name="x" size={11} /></i></button>}
              </div>
              <div className="hm-scroll">
                <table className="hm-tbl">
                  <thead><tr>{th("id", "Car")}{th("sev", "Status")}{th("code", "Yard")}{th("track", "Track")}{th("home", "Home")}<th /></tr></thead>
                  <tbody>
                    {rows.slice(from, from + PER).map(r => (
                      <tr key={r.code + r.track + r.id} data-y={r.code} title={`Open the ${yName(r.code)} map`} onClick={() => openMap(r.code, false)}>
                        <td><b>{r.id}</b></td><td><span className="hm-st" style={{ "--c": GRP[r.g][1] } as React.CSSProperties}>{r.c.stat}</span></td>
                        <td>{r.code}</td><td>{r.track}</td><td>{r.c.home || ""}</td><td className="go"><Icon name="chev" size={13} /></td>
                      </tr>))}
                  </tbody>
                </table>
                <p className="hm-none" hidden={rows.length > 0}>No cars match.</p>
              </div>
              <div className="hm-pager">
                {rows.length > 0 && <>
                  <span className="hm-pinfo">Showing <b>{from + 1}–{Math.min(from + PER, rows.length)}</b> of <b>{rows.length}</b> cars</span>
                  <div className="hm-pbtns">
                    <button type="button" data-p={cur - 1} disabled={cur === 1} aria-label="Previous page" onClick={() => setHome({ page: cur - 1 })}><Icon name="chev" size={13} /></button>
                    {nums.map((x, i) => x === "…" ? <span key={"d" + i} className="hm-pdots">…</span>
                      : <button key={x} type="button" data-p={x} className={x === cur ? "on" : ""} onClick={() => setHome({ page: x })}>{x}</button>)}
                    <button type="button" data-p={cur + 1} disabled={cur === pages} aria-label="Next page" onClick={() => setHome({ page: cur + 1 })}><Icon name="chev" size={13} /></button>
                  </div></>}
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
