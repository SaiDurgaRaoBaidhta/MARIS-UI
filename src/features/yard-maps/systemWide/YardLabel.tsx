/* The label box over a yard on the System Wide Map: its name, its cars and its NO GO count (the reference's .m3d-nlabel).
 * A click opens the yard's map. */
import type { CSSProperties } from "react";
import type { YardCount } from "./geography";

export const YARD_LABEL_STYLE = "absolute -translate-x-1/2 -translate-y-full cursor-pointer whitespace-nowrap rounded-[10px] border border-slate-300 bg-white/90 px-2.5 py-1.5 text-center text-slate-900 shadow-sm backdrop-blur hover:border-bart-600 dark:border-[#2c4a68] dark:bg-[#0f1e2e]/90 dark:text-[#e6edf5]";

export function YardLabel({ yard, onOpen, style, refEl }: { yard: YardCount; onOpen: (code: string) => void; style?: CSSProperties; refEl?: (e: HTMLButtonElement | null) => void }) {
  return (
    <button type="button" ref={refEl} data-yard={yard.code} className={YARD_LABEL_STYLE} style={style} title={`Open ${yard.name} map`} onClick={() => onOpen(yard.code)}>
      <b className="block text-[13px] font-bold leading-tight tracking-wide">{yard.name}</b>
      <small className="font-mono text-[11px] text-slate-600 dark:text-[#9fb2c6]">{yard.cars} cars · <span className="text-[#d92d20]">{yard.nogo} NO GO</span></small>
    </button>
  );
}
