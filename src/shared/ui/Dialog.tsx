import { useEffect, useRef } from "react";

/** the reference's message prompt (.ask-veil): an Information message with OK, or a question with Yes / No */
export function Dialog({ title, msg, ask, close }: { title: string; msg: string; ask: boolean; close: (ok: boolean) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="ask-veil" onKeyDown={e => { if (e.key === "Escape") close(false); else if (e.key === "Enter" && !ask) close(true); }}>
      <div className="ask-box" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" aria-describedby="ask-m">
        <div className="ask-t" id="ask-t">{title}</div>
        <div className="ask-m" id="ask-m">{msg}</div>
        <div className="ask-b">
          <button ref={ref} className="btn" onClick={() => close(true)}>{ask ? "Yes" : "OK"}</button>
          {ask && <button className="btn" onClick={() => close(false)}>No</button>}
        </div>
      </div>
    </div>
  );
}
