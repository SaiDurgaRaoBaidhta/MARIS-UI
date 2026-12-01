/* Small helpers the module's pages share: the old pass values a window was opened with, messages, drop-down entries. */
import { useApp } from "@/shared/lib/app-state";
import { errText as text } from "@/shared/lib/errors";
import { scalarText as str } from "@/shared/lib/values";
import { at, pick } from "@/shared/lib/lists";

type App = ReturnType<typeof useApp>;

/** the shared helpers, under the names this module's pages import */
export { text, str, at, pick };

/**
 * the old pass values a window was opened with: the page's params (app.open(..., params)) and the query of its key
 * (egl:VHYT08I?yrdTrkgYrd=..&yrdSubLoc=.., as the yard maps open the windows)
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
