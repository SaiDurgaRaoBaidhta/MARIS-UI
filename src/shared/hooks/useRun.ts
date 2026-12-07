import { useState } from "react";
import { useApp } from "@/shared/lib/app-state";
import { errText } from "@/shared/lib/errors";

/** a page's busy flag and the way it runs a step: busy while it runs, an error shown as a toast, busy off again.
 *  Use: const { busy, run } = useRun(); ... run(() => list()) */
export function useRun() {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { app.toast(errText(e), "err"); } finally { setBusy(false); } };
  return { busy, run };
}
