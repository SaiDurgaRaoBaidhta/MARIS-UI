/* The side bar, as the reference draws it (#wv-side): BART logo, Home, every application with the functions on its menu,
 * quick access, the collapse arrow and the account card with Sign Off. Collapsed (body.wv-mini) it is a rail of icons. */
import { useMemo, useState } from "react";
import { menuItemOff } from "@/features/menu/api";
import { allowedSections, useMainMenu } from "@/features/menu/mainMenu";
import type { MenuData, Section } from "@/features/menu/types";
import { useApp, type Page } from "@/shared/lib/app-state";
import { Icon } from "@/shared/ui/Icon";
import { SECTION_ICON } from "@/shared/ui/icons";
import { QUICK } from "./quick";

const COLLAPSE = '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M15.5 3v18"/><path class="chv" d="m10.5 9-3 3 3 3"/>';

export function Sidebar({ menus, onCollapse }: { menus: MenuData; onCollapse: () => void }) {
  const app = useApp();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // the applications the old main menu (MRS00I) lets this group open, as the middleware decides it
  const { menu: mainMenu, error: menuError } = useMainMenu(app.session);
  const sections = useMemo(() => allowedSections(menus, mainMenu), [menus, mainMenu]);
  const top = app.stack[app.stack.length - 1];
  const cur = app.stack.find(p => p.kind === "menu") as Extract<Page, { kind: "menu" }> | undefined;
  const s = app.session!;
  const openItem = (sec: Section, label: string, key?: string) => {
    if (!key) return app.toast(`${label} – this screen is not in the migrated source code.`);
    app.go({ kind: "menu", section: sec.cap }); app.open({ kind: "screen", key, label });   // the router turns map keys into maps
  };
  const openSection = (sec: Section) => sec.kind === "screen" && sec.key ? app.go({ kind: "screen", key: sec.key, label: sec.cap }) : app.go({ kind: "menu", section: sec.cap });
  return (
    <aside id="wv-side" className="no-print">
      <button className="sd-logo" type="button" title="Home" onClick={() => app.go({ kind: "home" })}><img src="/bart-logo.png" alt="BART – Bay Area Rapid Transit" /></button>
      <div className="sd-toprow"><span className="sd-menu-lbl" onClick={onCollapse}>Menu</span></div>
      <div className="sd-scroll">
        <a className={`sd-home${top.kind === "home" ? " on" : ""}`} title="Home" onClick={() => app.go({ kind: "home" })}><i className="sd-hic"><Icon name="home" size={15} /></i><span>Home</span></a>
        <div className="sd-label">Applications</div>
        {menuError && <p className="sd-label" role="alert">The main menu could not be read from MARIS: {menuError}</p>}
        {mainMenu?.message && <p className="sd-label" role="alert">{mainMenu.message}</p>}
        <div className="sd-list">
          {sections.map(sec => {
            const isCur = cur?.section === sec.cap && top.kind !== "home";
            return (
              <div key={sec.cap} className={`sd-sec ${sec.kind}${open[sec.cap] ? " open" : ""}${isCur ? " cur" : ""}`} title={sec.cap}>
                <a className="sd-row" onClick={e => {
                  if (sec.kind === "menu" && (e.target as Element).closest(".chev")) { setOpen(o => ({ ...o, [sec.cap]: !o[sec.cap] })); return; }
                  openSection(sec);
                }}>
                  <span className="ic"><Icon name={SECTION_ICON[sec.cap] || "file"} size={15} /></span><span className="tx">{sec.cap}</span>
                  {sec.kind === "menu" && <span className="chev"><Icon name="chev" size={14} /></span>}
                </a>
                {sec.kind === "menu" && (
                  <div className="sd-kids">
                    {sec.groups.map(g => {
                      const list = g.list.filter(it => !it.dis && !menuItemOff(sec.cap, it.label, s, sec.to, mainMenu?.passDown));
                      if (!list.length) return null;
                      return [<div key={"g" + g.name} className="sd-gh">{g.name}</div>,
                        ...list.map(it => <a key={it.i} className={`sd-it${isCur && top.kind === "screen" && top.label === it.label ? " on" : ""}`} title={it.label} data-i={it.i}
                          onClick={() => openItem(sec, it.label, it.key)}>{it.label}</a>)];
                    })}
                  </div>)}
              </div>);
          })}
        </div>
        <div className="sd-label">Quick access</div>
        <div className="sd-quick">
          {QUICK.map(x => (
            <a key={x.label} className={`sd-q${top.kind === "screen" && app.stack.length === 2 && top.label === x.label ? " on" : ""}`} title={x.label} onClick={() => app.go(x.page)}>
              <Icon name={x.icon} size={15} /><span>{x.label}</span>
            </a>))}
        </div>
      </div>
      <button className="sd-collapse" type="button" title="Collapse / expand the side bar" aria-label="Collapse or expand the side bar" onClick={onCollapse}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: COLLAPSE }} />
      </button>
      <div className="sd-acct">
        <span className="tb-user" title="Account" onClick={() => { if (document.body.classList.contains("wv-mini")) onCollapse(); }}>
          <span className="wv-av">{s.user.slice(0, 2)}</span><span className="wv-uinfo"><b>{s.user}</b><small>{s.group}</small></span>
        </span>
        <button className="tb-off" title="Sign Off" aria-label="Sign Off" onClick={app.signOff}><Icon name="logout" size={16} /><span>Sign Off</span></button>
      </div>
    </aside>
  );
}
