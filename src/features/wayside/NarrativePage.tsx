/* WS13I – Add Narrative, drawn as the old screen (BoundScreen) with its widgets bound by their EGL names
 * (tools/egl-connections.mjs WS13I). The opening screen promotes the incident / repair document / PM (WS13IW-PASSVALUE); the
 * window then shows the latest narrative (WS13IS-GET-NARR: WS13A06 / WS13A02 / WS13A01 -> /wayside/narratives/latest), Prv / Nxt
 * step through them (FUNCTION UPNARR / DOWNNARR -> /wayside/narratives/step, enabled as MARIS says), Add Narrative adds the text
 * typed (WS13IS-ADDNARR: WS13A07 / WS13A04 / WS13A05 -> POST /wayside/narratives) and Return closes the window. */
import { useEffect, useMemo, useState } from "react";
import { BoundScreen, type BoundWidget } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { addNarrative, latestNarrative, stepNarrative, type Narrative, type NarrativeContext } from "./api";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const EMPTY: NarrativeContext = { incident: "", repairDoc: "", pmDept: "", pmEquipment: "", pmLocation: "", pmCycle: "", pmScheduled: "" };
const str = (v: unknown) => v == null ? "" : String(v);

export function NarrativePage({ context }: { context?: Partial<NarrativeContext> }) {
  const app = useApp();
  const params = usePageParams<Partial<NarrativeContext>>();
  const c = useMemo<NarrativeContext>(() => {
    const p = { ...params, ...context } as Record<string, unknown>;
    return Object.fromEntries(Object.keys(EMPTY).map(k => [k, str(p[k])])) as unknown as NarrativeContext;
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const [n, setN] = useState<Narrative | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (f: () => Promise<Narrative>) => {
    setBusy(true);
    try { setN(await f()); return true; } catch (e) { app.toast(text(e), "err"); return false; } finally { setBusy(false); }
  };
  // opening: the latest narrative of what the opening screen promoted (WS13IS-GET-NARR)
  useEffect(() => { if (Object.values(c).some(Boolean)) void run(() => latestNarrative(c)); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const widgets = useMemo<Record<string, BoundWidget>>(() => ({
    mleCurrentNarrative: { value: n?.text ?? "" },
    lblusergroup: { value: n?.userGroup ?? "" }, lbldatenarrative: { value: n?.date ?? "" }, lbltimenarrative: { value: n?.time ?? "" },
    lblnarrno: { value: n ? String(n.row) : "" },
    mleNewNarrative: { value: draft },
    pbtupnarr: { enabled: !!n?.hasPrev }, pbtdownnarr: { enabled: !!n?.hasNext },
  }), [n, draft]);
  return (
    <BoundScreen code="WS13I" widgets={widgets} busy={busy}
      onChange={(w, v) => { if (w === "mleNewNarrative") setDraft(String(v).slice(0, 1024)); }}
      onPress={w => {
        if (w === "pbtupnarr" && n) return void run(() => stepNarrative(c, "prev", n.row, n.maxRows));
        if (w === "pbtdownnarr" && n) return void run(() => stepNarrative(c, "next", n.row, n.maxRows));
        if (w === "pbtAddNarrative") {
          if (!draft.trim()) return;
          return void run(() => addNarrative(c, draft)).then(ok => { if (ok) setDraft(""); });
        }
        if (w === "pbtCancel") return app.back();
      }} />
  );
}
