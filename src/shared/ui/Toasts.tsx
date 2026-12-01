import { useEffect, useState } from "react";

export type Toast = { id: number; msg: string; kind?: "info" | "ok" | "err" };

/** blue (info), green (ok) or orange (warn): from the wording when the caller does not say, as the reference does */
const look = (t: Toast) => t.kind === "err" ? "warn" : t.kind === "ok" ? "ok" : t.kind === "info" ? "info"
  : /invalid|error|not |cannot|can't|failed|must|select |enter |no .* found/i.test(t.msg) ? "warn"
  : /^(done|record|saved|deleted|refreshed|added|updated|created)\b/i.test(t.msg) ? "ok" : "info";

/** the message card of the reference (.toast): one at a time, the newest; it goes after a few seconds or with its × */
export function Toasts({ toasts }: { toasts: Toast[] }) {
  const t = toasts[toasts.length - 1];
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!t) return;
    setShown(null);
    const a = requestAnimationFrame(() => setShown(t.id));
    const h = setTimeout(() => setShown(s => s === t.id ? null : s), Math.min(8000, 3500 + t.msg.length * 25));
    return () => { cancelAnimationFrame(a); clearTimeout(h); };
  }, [t]);
  if (!t) return null;
  return (
    <div className={`toast t-${look(t)}${shown === t.id ? " show" : ""}`} role="status" aria-live="polite">
      <span className="t-ic" /><span className="t-tx">{t.msg}</span>
      <button type="button" className="t-x" aria-label="Close" onClick={() => setShown(null)}>&times;</button>
    </div>
  );
}
