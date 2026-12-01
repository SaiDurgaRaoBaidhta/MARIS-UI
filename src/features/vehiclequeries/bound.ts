/* Small helpers the module's BoundScreen pages share. */
import type { Printer } from "./api";

export const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const str = (v: unknown) => v == null ? "" : typeof v === "object" ? "" : String(v);
/** a drop-down's entry (1-based) for a value; 0 = none */
export const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);
/** the value of a drop-down's entry (1-based) */
export const pick = (items: string[], i: number) => i > 0 ? (items[i - 1] ?? "").trim() : "";
/** the old printer selection tables (WS70A01): description, VTAM address */
export const printerRows = (p: Printer[]) => p.map(x => [x.description, x.vtam]);
/** the old screens' Hard Copy message when the middleware gives none */
export const SUBMITTED = "Job is submitted, please go to your printer and pick up your report";

/** what a screen keeps while a child window is open over it: the page takes it back only when it comes back from that
 * child (leave() before app.open), a fresh visit starts empty */
export function keeper<T>() {
  const k: { v: T | null; back: boolean } = { v: null, back: false };
  return {
    /** the kept value when coming back from a child, else null (call in a useState initializer) */
    take: (): T | null => k.back ? k.v : null,
    /** call once the page has mounted */
    settled: () => { k.back = false; },
    save: (v: T) => { k.v = v; },
    leave: () => { k.back = true; },
  };
}
