/* menus are part of the UI (captured from the reference), not of the back end */
import menus from "./menus.json";
import type { MenuData } from "./types";
import { passedDownOff, type PassDown } from "./mainMenu";

export const MENUS = menus as MenuData;

/** a function of a menu that is greyed out for this user (and so not shown).
 *  First what the old main menu MRS00I passed down to the menu it opens (DIS-/EN-CI, -PM, -CY from AFCX6A, see
 *  mainMenu.ts): where it decided, that decides. Otherwise the Vehicle Trouble Desk menu's own greying, as the reference
 *  (its VTD menu screenshot) shows it, which models VH001I's own access (VH01A02), not the main menu: nothing for an
 *  administrator; otherwise Vehicle Desk Work Sheet, the two Change Incident functions (but not for TRBLDESK, whose MARIS
 *  menu shows both) and, for TRBLDESK, Vehicle Maintenance */
export function menuItemOff(section: string, label: string, session: { role: string; user: string } | null, to?: string, passDown?: PassDown): boolean {
  const passed = to ? passedDownOff(to, label, passDown) : undefined;
  if (passed !== undefined) return passed;
  if (!session || session.role === "ADMIN" || !/trouble desk/i.test(section)) return false;
  const off = [...(session.user === "TRBLDESK" ? [] : ["Change Incident - Service", "Change Incident - Never Go"]), "Vehicle Desk Work Sheet",
    ...(session.user === "TRBLDESK" ? ["Vehicle Maintenance"] : [])];
  return off.includes(label.trim());
}

/** the roles whose yard and shop maps open for update (the reference's SESSION.update: towers, shop supervisors, administrators);
 *  the trouble desk and transportation get the inquiry maps. Not a main-menu (MRS00I) rule: it models the Update / Inquiry
 *  choice of the yard maps, which the old main menu did not make. No session (signed off) is not a role: nothing is held back. */
export function canUpdateYards(session: { role: string } | null): boolean {
  return !session || ["TOWER", "SHOP", "ADMIN"].includes(session.role);
}

/** the windows a yard menu hands its yard to (VHYTM3IW-SAVE / PASSVALUE.YRD-TRKG-YRD): the reports window, pseudo status train, shop activity, yard detail */
const TAKES_YARD = /^egl:(VHYT27I|VHYT09I|VHYT31I|VHYT02I)(\?|$)/i;
export function passYard(key: string, yard: string | null): string {
  if (!yard || !TAKES_YARD.test(key) || /[?&]yrdTrkgYrd=/.test(key)) return key;
  return key + (key.includes("?") ? "&" : "?") + "yrdTrkgYrd=" + encodeURIComponent(yard);
}
