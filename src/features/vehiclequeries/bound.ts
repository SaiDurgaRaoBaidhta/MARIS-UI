/* Small helpers the module's BoundScreen pages share. */
import type { Printer } from "./api";
import { errText as text } from "@/shared/lib/errors";
import { scalarText as str } from "@/shared/lib/values";
import { at, pick } from "@/shared/lib/lists";

/** the shared helpers, under the names this module's pages import */
export { text, str, at, pick };
/** the old printer selection tables (WS70A01): description, VTAM address */
export const printerRows = (p: Printer[]) => p.map(x => [x.description, x.vtam]);
/** the old screens' Hard Copy message when the middleware gives none */
export const SUBMITTED = "Job is submitted, please go to your printer and pick up your report";

export { keeper } from "@/shared/hooks/keeper";
