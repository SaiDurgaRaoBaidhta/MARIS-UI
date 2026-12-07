/* The MARIS main menu (old MRS00I) for the signed-on group, as the middleware decides it with the old window's own rules
 * (GET /api/v1/auth/main-menu: program AFCX6A, MRS00IS-CHK_ACCESS, MRS00IS-MAIN_GUI). It says which applications the
 * group may open: the side bar, the global search and the menu pages show only those. Hidden and disabled main-menu
 * buttons, and the ones that open nothing in MARIS's web build (AFC Entry, AFC Mgmt, ...), are not shown (BART). */
import { useEffect, useSyncExternalStore } from "react";
import { get } from "@/shared/api/client";
import type { MenuData, Section } from "./types";

export interface MainMenuButton { id: string; label: string; opens: string | null; state: "ENABLED" | "DISABLED" | "HIDDEN"; usable: boolean }
/** a menu or window the group's menu type opened at sign-on; button/label: the main-menu button it clicked (a yard menu type has none) */
export interface MainMenuStart { screen: string; button: string | null; label: string | null }
/** what the old main menu passed down to the menus it opens: DISABLED, ENABLED, or nothing (left to the menu) */
export interface PassDown { changeIncident?: "DISABLED" | "ENABLED" | null; pmSchedule?: "DISABLED" | "ENABLED" | null; changeYard?: "DISABLED" | "ENABLED" | null }
export interface MainMenu {
  group: string; menuType: string; menuEnabled: boolean; buttons: MainMenuButton[]; start: MainMenuStart[]; passDown: PassDown;
  message?: string | null; messageCode?: string | null; messageInserts?: string[];
}

export function fetchMainMenu(): Promise<MainMenu> {
  return get<MainMenu>("/auth/main-menu");
}

/* one main menu per sign-on, shared by every component that asks */
type State = { key: string; menu: MainMenu | null; error: string | null };
let state: State = { key: "", menu: null, error: null };
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach(f => f()); };

/** forget the main menu (tests; a new sign-on loads it again by itself) */
export function resetMainMenu() { set({ key: "", menu: null, error: null }); }

/** the signed-on group's main menu: null while it loads, or when there is no session or it could not be read */
export function useMainMenu(session: { user: string; signedAt?: string | null } | null): { menu: MainMenu | null; error: string | null } {
  const key = session ? `${session.user}@${session.signedAt ?? ""}` : "";
  const s = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
  useEffect(() => {
    if (!key) { if (state.key) set({ key: "", menu: null, error: null }); return; }
    if (state.key === key) return;
    set({ key, menu: null, error: null });
    fetchMainMenu()
      .then(m => { if (state.key === key) set({ key, menu: m, error: null }); })
      .catch(e => { if (state.key === key) set({ key, menu: null, error: e instanceof Error ? e.message : String(e) }); });
  }, [key]);
  return s.key === key ? { menu: s.menu, error: s.error } : { menu: null, error: null };
}

/** the applications (main-menu button captions) the group can open: usable buttons, and what its menu type opened */
export function allowedApplications(menu: MainMenu | null): string[] {
  if (!menu) return [];
  const out = menu.buttons.filter(b => b.usable).map(b => b.label);
  for (const s of menu.start) if (s.label && !out.includes(s.label)) out.push(s.label);
  return out;
}

/** the side bar's applications: the menus' sections the main menu allows, then windows a yard menu type opens without a button */
export function allowedSections(menus: MenuData, menu: MainMenu | null): Section[] {
  const allowed = allowedApplications(menu);
  const out = menus.sections.filter(s => allowed.includes(s.cap) && (s.kind === "menu" || s.kind === "screen"));
  for (const st of menu?.start ?? []) {
    if (st.button) continue;
    out.push({ cap: st.screen, to: st.screen, kind: "screen", title: st.screen, groups: [], key: `egl:${st.screen}` });
  }
  return out;
}

/** the menu functions the old main menu disabled in the menu it opens (DIS-CI, DIS-PM, DIS-CY), by the menu's screen code */
const PASSED: Record<string, Record<keyof PassDown, string[]>> = {
  // VH001I: DISABLE-CI greys Push_Button8 / 22 / 12 (Change Incident - Service, Change Incident - Never Go, Vehicle Maintenance)
  VH001I: { changeIncident: ["Change Incident - Service", "Change Incident - Never Go", "Vehicle Maintenance"], pmSchedule: [], changeYard: [] },
  // VHMVSI: pbtChangeIncident and Push_Button2, pbtPmSchedule, pbtChangeYard
  VHMVSI: { changeIncident: ["Change Incident - Service", "Change Incident Never Go"], pmSchedule: ["PM Scheduling"], changeYard: ["Change Yard"] },
};

/** true / false when the main menu decided this function of the menu `to` (DISABLED / ENABLED); undefined when it did not */
export function passedDownOff(to: string, label: string, passDown: PassDown | undefined): boolean | undefined {
  const m = PASSED[(to || "").toUpperCase()];
  if (!m || !passDown) return undefined;
  for (const k of Object.keys(m) as (keyof PassDown)[]) {
    const v = passDown[k];
    if (v && m[k].includes(label.trim())) return v === "DISABLED";
  }
  return undefined;
}
