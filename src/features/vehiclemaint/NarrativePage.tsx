/* VHNAR01I – Narrative Maintenance Screen, drawn as the old screen (BoundScreen) with its widgets bound by their EGL names
 * (tools/egl-connections.mjs VHNAR01I). The opening screen promotes VHNARIW-PASSVALUE (incident, repair document, the narrative it
 * shows: page params or the screen key's query, see narrativeApi.ts NARRATIVE_PARAMS); VHNARIS-GET-NARR (VHXNR1A / VHXNR5A) shows
 * one narrative, Prv / Nxt step (FUNCTION UPNARR / DOWNNARR), Add Narrative adds the new text (VHXNR2A / VHXNR3A), Update Narrative
 * rewrites the one shown (VHXNR7A / VHXNR8A) and Return closes the window. */
import { useEffect, useState } from "react";
import { BoundScreen } from "@/features/screens/BoundScreen";
import { useApp, usePageParams } from "@/shared/lib/app-state";
import { addNarrative, opening, step, updateNarrative, type Narrative } from "./narrativeApi";

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** the parent's VHNARIW-PASSVALUE: given, the page's params, or the query of the screen key ("egl:VHNAR01I?incdNo=…") */
function useParams(given?: URLSearchParams): URLSearchParams {
  const app = useApp();
  const page = usePageParams<Record<string, unknown>>();
  if (given) return given;
  const entries = Object.entries(page).filter(([, v]) => v != null && typeof v !== "object").map(([k, v]) => [k, String(v)]);
  if (entries.length) return new URLSearchParams(entries);
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  return new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : window.location.search.replace(/^\?/, ""));
}

export function NarrativePage({ params }: { params?: URLSearchParams }) {
  const app = useApp();
  const paramText = useParams(params).toString();
  const [n, setN] = useState<Narrative | null>(null);
  const [current, setCurrent] = useState("");
  const [fresh, setFresh] = useState("");
  const [busy, setBusy] = useState(false);

  const show = (x: Narrative) => { setN(x); setCurrent(x.narr); };
  // VHNARIS-INIT + VHNARIS-GET-NARR
  useEffect(() => { opening(new URLSearchParams(paramText)).then(show).catch(e => app.toast(text(e), "err")); }, [paramText]);   // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    try { await f(); } catch (e) { app.toast(text(e), "err"); } finally { setBusy(false); }
  };
  return (
    <BoundScreen code="VHNAR01I" busy={busy} widgets={{
      txtIncdNo: { value: n?.incdNo ?? "" }, txtReprDocNo: { value: n && n.reprDocNo ? String(n.reprDocNo) : "" },
      txtnarrno: { value: n ? String(n.currentRow) : "" }, txtusergroup: { value: n?.userGrp ?? "" }, txtdatenarrative: { value: n?.dateNarr ?? "" },
      txttimenarrative: { value: n?.timeNarr ?? "" }, mleCurrentNarrative: { value: current }, mleNewNarrative: { value: fresh },
      txtCIMsg: { value: n?.ciPart ?? "", visible: !!n?.ciPart },
      txtMsgArea: { visible: false },
      // DISABLE-UP / DISABLE-DOWN: MARIS says whether there is a narrative before / after the one shown
      pbtupnarr: { enabled: !!n?.canPrev }, pbtdownnarr: { enabled: !!n?.canNext },
      pbtUpdateNarrative: { enabled: !!n }, pbtAddNarrative: { enabled: !!n },
    }}
      onChange={(w, v) => { if (w === "mleCurrentNarrative") setCurrent(String(v)); if (w === "mleNewNarrative") setFresh(String(v)); }}
      onPress={w => {
        if (w === "pbtupnarr" && n) return void run(async () => show(await step(n, "prev")));
        if (w === "pbtdownnarr" && n) return void run(async () => show(await step(n, "next")));
        if (w === "pbtUpdateNarrative" && n) return void run(async () => app.toast((await updateNarrative(n, current)).message, "ok"));
        if (w === "pbtAddNarrative" && n) return void run(async () => { const a = await addNarrative(n, fresh); show(a.narrative); setFresh(""); app.toast(a.message, "ok"); });
        if (w === "pbtReturn") return app.back();
      }} />
  );
}
