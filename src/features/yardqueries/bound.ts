/* Small helpers the module's pages share: the old pass values a window was opened with, messages, drop-down entries, dates. */
import { useEffect, useState } from "react";
import { fetchScreen } from "@/features/screens/api";
import type { SNode } from "@/features/screens/types";
import { useApp } from "@/shared/lib/app-state";

type App = ReturnType<typeof useApp>;

export const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const str = (v: unknown) => (v == null || typeof v === "object" ? "" : String(v));
/** a drop-down's entry (1-based) for a value; 0 = none */
export const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
export const pick = (items: string[], i: number) => (i > 0 ? (items[i - 1] ?? "").trim() : "");

const p2 = (n: number) => String(n).padStart(2, "0");
/** today as the old screens' VGVar.currentFormattedGregorianDate / currentFormattedTime */
export const today = () => { const d = new Date(); return `${p2(d.getMonth() + 1)}/${p2(d.getDate())}/${d.getFullYear()}`; };
export const now = () => { const d = new Date(); return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
/** yyyy-MM-dd -> MM-DD-YYYY (the old date fields); anything else as it is */
export const mdy = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(5, 7)}-${iso.slice(8)}-${iso.slice(0, 4)}` : iso);
/** MM-DD-YYYY (or MM/DD/YYYY) -> yyyy-MM-dd; anything else as it is */
export const iso = (d: string) => (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(d) ? `${d.slice(6)}-${d.slice(0, 2)}-${d.slice(3, 5)}` : d);

/**
 * the old pass values a window was opened with: the page's params (app.open(..., params)) and the query of its key
 * (egl:VHYT27I?whichReport=..&yrdTrkgYrd=.., as the maps open the windows)
 */
export function useLink(): Record<string, string> {
  const { stack } = useApp();
  const top = stack[stack.length - 1];
  const out: Record<string, string> = {};
  if (top?.kind !== "screen") return out;
  const key = top.key;
  if (key.includes("?")) new URLSearchParams(key.slice(key.indexOf("?") + 1)).forEach((v, k) => { out[k] = v; });
  for (const [k, v] of Object.entries(top.params ?? {})) if (v != null && typeof v !== "object") out[k] = String(v);
  return out;
}

/** opens an old window over the page, with the old pass values (in its key, as the maps do, and as params) */
export function openWindow(app: App, code: string, label: string, params: Record<string, string | number | boolean | undefined> = {}) {
  const p = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));
  const q = new URLSearchParams(p).toString();
  app.open({ kind: "screen", key: `egl:${code}${q ? "?" + q : ""}`, label, params: p });
}

/**
 * The renderer reports a check box inside a named Toggle_Button by its place in the layout (its path), not by the toggle's
 * EGL name. This reads the layout once and answers path -> EGL name for every check box, so a page can know which toggle
 * was ticked.
 */
export function useCheckNames(code: string): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    fetchScreen("egl:" + code).then(def => {
      const out: Record<string, string> = {};
      const walk = (n: SNode, path: string, owner: string) => {
        if (typeof n === "string") return;
        const w = n.a?.["data-w"] ? String(n.a["data-w"]) : owner;
        if (n.t === "input" && n.a?.type === "checkbox" && w) out[n.a?.["data-w"] ? String(n.a["data-w"]) : path] = w;
        (n.k || []).forEach((k, i) => walk(k, `${path}.${i}`, w));
      };
      (def.body || []).forEach((n, i) => walk(n, String(i), ""));
      if (live) setNames(out);
    }).catch(() => { /* no layout: no names */ });
    return () => { live = false; };
  }, [code]);
  return names;
}
