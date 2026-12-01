/* The top bar, as the reference draws it (.taskbar): menu buttons, the BART logo and MARIS letters, the path to the page in
 * front, then search, theme, the NOGO bell and the clock. Its look is the reference CSS (styles/reference.css). */
import { Fragment, useEffect, useState } from "react";
import { pageTitle, useApp } from "@/shared/lib/app-state";
import { Icon } from "@/shared/ui/Icon";
import { GlobalSearch } from "./GlobalSearch";
import { QUICK } from "./quick";

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}  ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export function Header({ onNav, onDrawer, drawer }: { onNav: () => void; onDrawer: () => void; drawer: boolean }) {
  const app = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const path = app.stack;
  return (
    <div className="taskbar no-print">
      <button className="tb-ham" type="button" title="Menu" aria-label="Open the menu" aria-expanded={drawer} onClick={onDrawer}><Icon name="menu" size={20} /></button>
      <button className="wv-nav" type="button" title="Collapse / expand the menu" aria-label="Collapse or expand the side menu" onClick={onNav}><Icon name="menu" size={18} /></button>
      <button className="tb-logo-sm" type="button" title="Home" onClick={() => app.go({ kind: "home" })}><img src="/bart-logo.png" alt="BART – Bay Area Rapid Transit" /></button>
      <span className="tb-maris" aria-label="MARIS" onClick={() => app.go({ kind: "home" })}>{"MARIS".split("").map((c, i) => <i key={i}>{c}</i>)}</span>
      <div className="wv-crumbs tb-crumbs" role="navigation" aria-label="Breadcrumb">
        {path.map((p, i) => {
          const label = <>{i === 0 && <Icon name="home" size={13} />}{app.titleOf(p) || pageTitle(p)}</>;
          return <Fragment key={i}>
            {i > 0 && <span className="sep">/</span>}
            {i === path.length - 1 ? <b>{label}</b> : <a data-i={i} onClick={() => app.backTo(i)}>{label}</a>}
          </Fragment>;
        })}
      </div>
      <div className="tb-right">
        <button className="wv-theme" type="button" aria-label="Switch between light and dark theme" title="Light / dark theme" onClick={app.toggleTheme}>
          <Icon name={app.theme === "dark" ? "sun" : "moon2"} size={17} />
        </button>
        <GlobalSearch />
        <span className="tb-bell" title="NOGO Cars Notification" role="button" tabIndex={0} onClick={() => app.go(QUICK[3].page)}
          onKeyDown={e => { if (e.key === "Enter") app.go(QUICK[3].page); }}><Icon name="bell" size={18} /><i>1</i></span>
        <span className="tb-clock">{stamp(now)}</span>
      </div>
    </div>
  );
}
