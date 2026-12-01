/* A MARIS screen running live: the middleware's screen engine runs the old screen's own logic and calls the MARIS
 * backend; this page draws the screen's layout with the widget state it gets back and sends what the user does. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/shared/lib/app-state";
import { fillTokens } from "@/shared/lib/tokens";
import { PageHead } from "@/shared/ui/PageHead";
import { fetchScreen } from "./api";
import { answerDialog, openLive, sendEvent, type Change, type LiveState } from "./live";
import { KNOWN, layoutKey } from "./registry";
import { ScreenFrame } from "./ScreenFrame";
import { ScreenRenderer, initialValues, type FieldValues } from "./ScreenRenderer";
import { splitTitle } from "./ScreenPage";
import type { ScreenDef } from "./types";

const layoutFor = (screen: string) => {
  const key = Object.keys(KNOWN).find(k => k.toUpperCase() === ("EGL:" + screen).toUpperCase()) || "egl:" + screen;
  return layoutKey(key);
};

export function LiveScreenPage({ screen, label }: { screen: string; label: string }) {
  const app = useApp();
  const [live, setLive] = useState<LiveState | null>(null);
  const [def, setDef] = useState<ScreenDef | null>(null);
  const [defFor, setDefFor] = useState("");
  const [values, setValues] = useState<FieldValues>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [zooms, setZooms] = useState<Record<string, number>>({});   // the zoom is per window, as in the reference: a child window does not change the one under it
  const sent = useRef<FieldValues>({});
  const queue = useRef(Promise.resolve());

  const top = live?.windows.at(-1);
  const userZoom = (top && zooms[top.id]) || 1;
  const setUserZoom = (z: number) => { if (top) setZooms(m => ({ ...m, [top.id]: z })); };

  // open the screen (fresh, like opening it from the old menu)
  useEffect(() => {
    let current = true;                               // a later open (or leaving the page) supersedes this one
    setLive(null); setDef(null); setErr(""); setValues({}); setZooms({}); sent.current = {};
    setBusy(true);
    queue.current = queue.current.then(() => openLive(screen)
      .then(r => { if (current) setLive(r); })
      .catch(e => { if (current) setErr(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (current) setBusy(false); }));
    return () => { current = false; };
  }, [screen]);

  // the layout of the window on top
  useEffect(() => {
    if (!top || defFor === top.screen) return;
    setValues({}); sent.current = {};
    fetchScreen(layoutFor(top.screen)).then(d => { setDef(d); setDefFor(top.screen); })
      .catch(() => setErr(`${top.screen}: no layout for this screen in the UI.`));
  }, [top, defFor]);

  // the screen closed itself (Return / Exit in the old logic): back to where the user came from
  useEffect(() => {
    if (live && !live.windows.length && !live.dialog) app.back();
  }, [live, app]);

  const user = app.session?.user || "";
  const fill = useMemo(() => (v: string) => fillTokens(v, user), [user]);
  const fields = useMemo(() => def ? initialValues(def, fill) : {}, [def, fill]);

  /* field edits the engine has not seen yet, as the widgets would commit them */
  const pending = (): Change[] => {
    const out: Change[] = [];
    for (const [id, v] of Object.entries(values)) {
      const f = fields[id];
      if (!f?.name || sent.current[id] === v) continue;
      out.push({ widget: f.name, attr: typeof v === "boolean" ? "selection" : "object", value: v });
    }
    return out;
  };

  /* one request at a time, in order, like the old single-threaded UI */
  const run = (f: () => Promise<LiveState>) => {
    queue.current = queue.current.then(async () => {
      setBusy(true);
      try {
        const r = await f();
        setLive(r);
        const w = r.windows.at(-1);
        if (w && top && w.id !== top.id) { setValues({}); sent.current = {}; }
        else sent.current = { ...sent.current, ...values };
      } catch (e) {
        app.toast(e instanceof Error ? e.message : String(e), "err");
      } finally {
        setBusy(false);
      }
    });
  };
  const act = (widget?: string, event?: string, value?: unknown) => {
    if (!top) return;
    const ch = pending();
    if (!widget && !ch.length) return;
    run(() => sendEvent(top.id, ch, widget, event, value));
  };

  if (err) return <><PageHead title={label} /><p className="wv-note" role="alert">{err}</p></>;
  if (!live || !def || !top) return <><PageHead title={label} />{busy && <p className="wv-note" role="status">Opening the screen in MARIS…</p>}</>;

  const [code, name] = splitTitle(top.title || def.title);
  const calls = live.calls || [];
  const debug = (() => { try { return localStorage.getItem("maris.debug") === "1"; } catch { return false; } })();

  return (
    <>
      <PageHead title={name || label} code={code || top.screen} ver={def.ver.trim()} zoom={{ value: userZoom, set: setUserZoom }} />
      {live.windows.length > 1 && (
        <nav aria-label="Open windows" className="mx-2 mb-2 flex flex-wrap items-center gap-1 text-[13px] text-slate-500">
          {live.windows.map((w, i) => <span key={w.id} className={i === live.windows.length - 1 ? "font-semibold text-navy dark:text-ink-dark" : ""}>{i > 0 && " › "}{w.screen}</span>)}
          <button type="button" className="ml-auto h-8 rounded-lg border border-slate-300 px-3 font-semibold dark:border-line-dark" onClick={() => act("@window", "close")}>Close window</button>
        </nav>)}
      <ScreenFrame def={def} userZoom={userZoom} live={top.screen}
        overlay={busy && <div className="wv-busy" role="status" aria-live="polite"><span>Waiting for MARIS…</span></div>}>
        <ScreenRenderer def={def} fill={fill} values={values} setValue={(id, v) => setValues(s => ({ ...s, [id]: v }))}
          onPress={n => n && act(n, "clicked")} selected={{}} onSelectRow={() => {}}
          live={top.widgets} onSelect={(w, i) => act(w, "select", i)} onCommit={() => act()} />
      </ScreenFrame>
      {debug && calls.length > 0 && (
        <p className="mx-2 mb-4 text-[12px] text-slate-500" aria-label="MARIS backend calls">
          MARIS calls: {calls.map((c, i) => <span key={i} className={c.errorCode !== "00000000" ? "text-red-600" : ""}>{i > 0 && ", "}{c.program}{c.ms !== undefined ? ` (${c.ms} ms)` : ""}{c.errorCode !== "00000000" ? ` – ${c.errorCode}` : ""}</span>)}
        </p>)}
      {live.dialog && (
        <div className="ask-veil">
          <div className="ask-box" role="alertdialog" aria-modal="true" aria-labelledby="live-dlg-t">
            <div className="ask-t" id="live-dlg-t">{live.dialog.title || "Information Message"}</div>
            <div className="ask-m">{live.dialog.message}</div>
            <div className="ask-b">
              {live.dialog.buttons.map((b, i) => (
                <button key={b} className="btn" autoFocus={i === 0} onClick={() => run(() => answerDialog(live.dialog!.id, b))}>{b}</button>))}
            </div>
          </div>
        </div>)}
    </>
  );
}
