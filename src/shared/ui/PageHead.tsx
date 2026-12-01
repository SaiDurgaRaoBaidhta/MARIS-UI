import { useEffect, type ReactNode } from "react";
import { useApp } from "@/shared/lib/app-state";
import { stepZoom, usePinchZoom } from "@/shared/lib/pinchZoom";
import { splitTitle } from "@/shared/lib/titles";
import { Icon } from "./Icon";

/** The heading over a page, as the reference draws it (#wv-head): title, screen code, version, then Back and zoom.
 *  The path to the page is in the top bar; this tells it the page's title. */
export function PageHead({ code, ver, title: rawTitle, zoom, children }: { code?: string; ver?: string; title: string; zoom?: { value: number; set: (z: number) => void }; children?: ReactNode }) {
  const app = useApp();
  // the code is the badge, never also text in the heading or the path, however the screen's own title spells it
  const [titleCode, title] = splitTitle(rawTitle);
  // the page's own code wins over one in its title; always in capitals; not twice when the heading is only the code (nothing else names the page)
  const badge = (code || titleCode).toUpperCase();
  const page = app.stack[app.stack.length - 1];
  const { setTitle } = app;
  usePinchZoom(zoom?.value ?? 1, zoom?.set ?? (() => {}), !!zoom);   // a pinch does what the − / + below do
  useEffect(() => { setTitle(page, title); }, [page, title, setTitle]);
  return (
    <div id="wv-head" className="no-print">
      <div className="wv-left"><div className="wv-title"><h1>{title}</h1><span className="wv-code">{badge === title.toUpperCase() ? "" : badge}</span><span className="wv-ver">{ver || ""}</span></div></div>
      <div className="wv-actions">
        {children}
        <button className="wv-act wv-back" title="Back to the previous page" hidden={app.stack.length < 2} onClick={app.back}><Icon name="back" />Back</button>
        {zoom && (
          <div className="wv-zoom" title="Zoom (pinch, or Ctrl + mouse wheel)">
            <button data-z="zo" title="Zoom out" onClick={() => zoom.set(stepZoom(zoom.value, -1))}>&minus;</button>
            <b title="Normal size" onClick={() => zoom.set(1)}>{Math.round(zoom.value * 100)}%</b>
            <button data-z="zi" title="Zoom in" onClick={() => zoom.set(stepZoom(zoom.value, 1))}>+</button>
          </div>)}
      </div>
    </div>
  );
}
