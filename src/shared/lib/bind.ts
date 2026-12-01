import type { BoundWidget } from "@/features/screens/BoundScreen";

/** a form bound to an old screen's widgets: widget name -> form key, each turned into its widget by `widget`
 *  e.g. bindFields(F, k => ({ value: str(form[k]) })) */
export const bindFields = <K,>(map: Record<string, K>, widget: (key: K) => BoundWidget): Record<string, BoundWidget> =>
  Object.fromEntries(Object.entries(map).map(([w, k]) => [w, widget(k)]));
