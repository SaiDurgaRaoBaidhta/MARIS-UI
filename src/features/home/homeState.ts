/* What the Home page is showing (filter chip, picked yard, filter text, sort, page of the cars table). Kept while the user
 * moves around the application, as the reference keeps it; the global search sets it to show one car. */
import { useSyncExternalStore } from "react";

export type SortKey = "id" | "sev" | "code" | "track" | "home";
export interface HomeView { f: string; yard: string | null; q: string; sort: SortKey; dir: 1 | -1; picked: boolean; page: number }

let state: HomeView = { f: "all", yard: null, q: "", sort: "sev", dir: 1, picked: false, page: 1 };
const subs = new Set<() => void>();

export function setHome(p: Partial<HomeView>) {
  // a new filter starts again on page 1
  const page = p.page ?? (("f" in p || "yard" in p || "q" in p || "sort" in p) ? 1 : state.page);
  state = { ...state, ...p, page };
  subs.forEach(f => f());
}

export function useHome(): HomeView {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state);
}
