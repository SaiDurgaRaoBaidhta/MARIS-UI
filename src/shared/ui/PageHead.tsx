import { useEffect, type ReactNode } from "react";
import { useApp } from "@/shared/lib/app-state";
import { Icon } from "./Icon";

/** The heading over a page, as the reference draws it (#wv-head): title, screen code, version, then Back and zoom.
 *  The path to the page is in the top bar; this tells it the page's title. */
export function PageHead({ code, ver, title, zoom, children }: { code?: string; ver?: string; title: string; zoom?: { value: number; set: (z: number) => void }; children?: ReactNode }) {
  const app = useApp();
  const page = app.stack[app.stack.length - 1];
  const { setTitle } = app;
  useEffect(() => { setTitle(page, title); }, [page, title, setTitle]);
  return (
    <div id="wv-head" className="no-print">
      <div className="wv-left"><div className="wv-title"><h1>{title}</h1><span className="wv-code">{code || ""}</span><span className="wv-ver">{ver || ""}</span></div></div>
      <div className="wv-actions">
        {children}
        <button className="wv-act wv-back" title="Back to the previous page" hidden={app.stack.length < 2} onClick={app.back}><Icon name="back" />Back</button>
        {zoom && (
          <div className="wv-zoom" title="Zoom (Ctrl + mouse wheel)">
            <button data-z="zo" title="Zoom out" onClick={() => zoom.set(Math.max(.5, Math.round((zoom.value - .1) * 10) / 10))}>&minus;</button>
            <b title="Normal size" onClick={() => zoom.set(1)}>{Math.round(zoom.value * 100)}%</b>
            <button data-z="zi" title="Zoom in" onClick={() => zoom.set(Math.min(3, Math.round((zoom.value + .1) * 10) / 10))}>+</button>
          </div>)}
      </div>
    </div>
  );
}
