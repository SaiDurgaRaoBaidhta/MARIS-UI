import { useEffect, useState } from "react";
import { LoginPage } from "@/features/auth/LoginPage";
import { MENUS } from "@/features/menu/api";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { YardMapPage } from "@/features/yard-maps/YardMapPage";
import { resolve, Router } from "./router";
import { Footer } from "./shell/Footer";
import { Header } from "./shell/Header";
import { Sidebar } from "./shell/Sidebar";

const narrow = () => matchMedia("(max-width: 900px)").matches;

/* The signed-on page, laid out as the reference: top bar (.taskbar), the page (#desk: heading and the page or screen),
 * side bar (#wv-side) and the line at the bottom (.mm-foot). Its look is the reference CSS; the body classes say its state:
 * wv-mini (side bar collapsed to icons; it starts so after sign on), wv-drawer (small screens: the side bar is open as a
 * drawer), data-page (home / menu / screen). */
function Workspace() {
  const app = useApp();
  const [mini, setMini] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const page = resolve(app.stack[app.stack.length - 1]);
  const kind = page.kind === "home" ? "home" : page.kind === "menu" ? "menu" : "screen";
  // dev / tools build only: lets tools open any page (screen sweep in tools/check-screens.mjs)
  useEffect(() => { if (import.meta.env.DEV || import.meta.env.VITE_TOOLS === "1") (window as unknown as { __maris: unknown }).__maris = { go: app.go }; }, [app.go]);
  useEffect(() => {
    const B = document.body;
    B.classList.remove("wv-out"); B.classList.toggle("wv-mini", mini && !drawer); B.classList.toggle("wv-drawer", drawer); B.dataset.page = kind;
    try { localStorage.setItem("maris.nav", mini ? "mini" : "full"); } catch { /* storage unavailable */ }
  }, [mini, drawer, kind]);
  useEffect(() => () => { document.body.classList.remove("wv-mini", "wv-drawer"); }, []);
  useEffect(() => {
    // the side bar open: a click anywhere outside it (page, top bar, footer) folds it away again
    const down = (e: MouseEvent) => { if (narrow() || mini) return; const t = e.target as Element;
      if (t.closest?.("#wv-side, .gs-pop, .ask-veil, .wv-nav, .tb-ham")) return; setMini(true); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    let was = narrow();
    const resize = () => { const n = narrow(); if (n === was) return; was = n; setDrawer(false); if (!n) setMini(true); };
    document.addEventListener("mousedown", down, true); document.addEventListener("keydown", key); window.addEventListener("resize", resize);
    return () => { document.removeEventListener("mousedown", down, true); document.removeEventListener("keydown", key); window.removeEventListener("resize", resize); };
  }, [mini]);
  // picking a page on a small screen closes the drawer
  useEffect(() => { setDrawer(false); }, [app.stack]);
  const map = page.kind === "map" ? page : null;
  return (
    <>
      <Header onNav={() => { setDrawer(false); setMini(m => !m); }} onDrawer={() => setDrawer(d => !d)} drawer={drawer} />
      <div id="desk"><Router /></div>
      <Sidebar menus={MENUS} onCollapse={() => setMini(m => !m)} />
      <div className="wv-scrim" onClick={() => setDrawer(false)} />
      <Footer />
      {map && <YardMapPage map={{ yard: map.yard, shop: map.shop, mode: map.mode }} navWidth={76} />}
    </>
  );
}

function Root() {
  const app = useApp();
  useEffect(() => { if (!app.session) { document.body.classList.add("wv-out"); document.body.classList.remove("wv-mini"); } }, [app.session]);
  return app.session ? <Workspace /> : <LoginPage />;
}

export default function App() {
  return <AppProvider><Root /></AppProvider>;
}
