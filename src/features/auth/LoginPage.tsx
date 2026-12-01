import { useEffect, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/shared/lib/app-state";
import { Icon } from "@/shared/ui/Icon";
import { signOn } from "./api";

/* the lit track: straight from the horizon to the bottom of the panel, sleepers running towards you */
const at = (d: number) => [720, 600 + 400 * d];
const edge = (d: number, k: number) => { const p = at(d), h = (4 + 150 * d) * k; return [p[0] + h, p[1]]; };
const rail = (k: number) => Array.from({ length: 81 }, (_, j) => { const q = edge(j / 80, k * .78); return (j ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("");
const N = 30;

function TrackScene() {
  const g = useRef<SVGGElement>(null);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let phase = 0, last = 0, raf = 0;
    const draw = (t: number) => {
      phase = reduce ? 0 : (phase + (last ? Math.min(50, t - last) : 0) / 1400) % 1; last = t;
      [...(g.current?.children || [])].forEach((r, i) => {
        const d = Math.pow((i + phase) / N, 2.6), a = edge(d, -1), b = edge(d, 1), th = .5 + 8 * d;
        r.setAttribute("points", [[a[0], a[1] - th], [b[0], b[1] - th], [b[0], b[1] + th], [a[0], a[1] + th]].map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" "));
        r.setAttribute("opacity", (.06 + .45 * d).toFixed(3));
      });
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <svg className="lg-scene" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="lgGlow" cx="72%" cy="60%" r="60%"><stop offset="0" stopColor="#0099d8" stopOpacity=".55" /><stop offset=".45" stopColor="#0b4f86" stopOpacity=".22" /><stop offset="1" stopColor="#061426" stopOpacity="0" /></radialGradient>
        <linearGradient id="lgRail" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#cfe3f5" stopOpacity=".9" /><stop offset="1" stopColor="#7fd3f3" stopOpacity=".05" /></linearGradient>
        <linearGradient id="lgFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#081b33" /><stop offset=".55" stopColor="#081b33" stopOpacity="0" /><stop offset=".9" stopColor="#081b33" stopOpacity="0" /><stop offset="1" stopColor="#081b33" stopOpacity=".85" /></linearGradient>
      </defs>
      <rect width="1000" height="1000" fill="url(#lgGlow)" />
      <g className="lg-sleepers" ref={g}>{Array.from({ length: N }, (_, i) => <polygon key={i} fill="#8fb4d8" />)}</g>
      <path className="lg-rail" d={rail(-1)} stroke="url(#lgRail)" strokeWidth="4" fill="none" />
      <path className="lg-rail" d={rail(1)} stroke="url(#lgRail)" strokeWidth="4" fill="none" />
      <circle className="lg-light" cx="720" cy="600" r="5" fill="#fff" />
      <rect width="1000" height="1000" fill="url(#lgFade)" />
      <path d="M470 1000 L700 600 M970 1000 L740 600" stroke="url(#lgRail)" strokeWidth="2" fill="none" opacity=".45" />
    </svg>
  );
}

export function LoginPage() {
  const app = useApp();
  // a real MARIS group ID and password, checked by the middleware (MRS02A)
  const [user, setUser] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const pwRef = useRef<HTMLInputElement>(null);
  const userRef = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!user.trim()) { setMsg("Enter your user ID."); userRef.current?.focus(); return; }
    if (!pw) { setMsg("Enter your password."); pwRef.current?.focus(); return; }
    setBusy(true); setMsg("");
    try { app.signOn(await signOn(user, pw)); }
    catch (err) { setMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  // the page as the reference draws it (#wv-login); its look is the reference CSS
  return (
    <div id="wv-login">
      <section className="lg-art">
        <TrackScene />
        <div className="lg-brand"><img src="/bart-logo.png" alt="BART" /><span className="lg-div" /><div><b>MARIS</b><small>Maintenance &amp; Reliability Information System</small></div></div>
        <div className="lg-hero">
          <div className="lg-eyebrow">Rolling stock &amp; shops · Fleet operations</div>
          <h1>Keeping every BART car<br /><span>ready for service.</span></h1>
          <p>One place for the fleet's incidents, repairs, consists, yard and shop maps, and maintenance reports.</p>
          <ul className="lg-points">
            <li><b>8</b><span>Yards &amp; shops<br />tracked</span></li>
            <li><b>19</b><span>Application areas<br />on one sign-on</span></li>
            <li><b>3D</b><span>Live yard and<br />shop maps</span></li>
          </ul>
        </div>
        <div className="lg-foot"><span><Icon name="lock" size={13} /> Authorized BART personnel only. Use of this system is monitored.</span><span>Server plmars01v · DB BRMRSP</span></div>
      </section>
      <section className="lg-side">
        <button type="button" className="lg-theme" aria-label="Switch between light and dark theme" title="Light / dark theme" onClick={app.toggleTheme}>
          <Icon name={app.theme === "dark" ? "sun" : "moon2"} size={17} />
        </button>
        <form className={`lg-card${busy ? " busy" : ""}`} autoComplete="off" onSubmit={submit}>
          <h2>Sign on</h2>
          <p className="lg-sub">Use your MARIS user ID and password.</p>
          <label htmlFor="lg-user">User ID</label>
          {/* a real MARIS group ID is typed (the reference's demo picks one from a list) */}
          <div className="lg-field"><Icon name="user" />
            <input id="lg-user" className="lg-user" ref={userRef} value={user} onChange={e => setUser(e.target.value.toUpperCase())} maxLength={8} autoFocus
              autoCapitalize="characters" spellCheck={false} /></div>
          <label htmlFor="lg-pw">Password</label>
          <div className="lg-field"><Icon name="lock" />
            <input id="lg-pw" className="lg-pw" ref={pwRef} type={show ? "text" : "password"} value={pw} maxLength={6} onChange={e => setPw(e.target.value)} autoComplete="current-password" />
            <button type="button" className="lg-eye" onClick={() => { setShow(!show); pwRef.current?.focus(); }}>{show ? "Hide" : "Show"}</button></div>
          <div className="lg-role" />
          <div className="lg-msg" role="alert">{msg}</div>
          <button type="submit" className="lg-go" disabled={busy}>{busy ? "Preparing your workspace…" : <>Sign On <Icon name="arrow" /></>}</button>
          <button type="button" className="lg-clear" onClick={() => { setUser(""); setPw(""); setMsg(""); userRef.current?.focus(); }}>Clear</button>
          <p className="lg-help">Need access or a password reset? Contact the MARIS administrator.</p>
        </form>
        <div className="lg-copy">MARIS · V.DEC.13.17 · Bay Area Rapid Transit</div>
      </section>
    </div>
  );
}
