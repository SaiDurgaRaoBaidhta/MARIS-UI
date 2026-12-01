/* menus are part of the UI (captured from the reference), not of the back end */
import menus from "./menus.json";
import type { MenuData } from "./types";

export const MENUS = menus as MenuData;

/** a function of the Vehicle Trouble Desk menu that is greyed out for this user, as the reference (its VTD menu screenshot):
 *  nothing for an administrator; otherwise Vehicle Desk Work Sheet, the two Change Incident functions (but not for TRBLDESK,
 *  whose MARIS menu shows both) and, for TRBLDESK, Vehicle Maintenance */
export function menuItemOff(section: string, label: string, session: { role: string; user: string } | null): boolean {
  if (!session || session.role === "ADMIN" || !/trouble desk/i.test(section)) return false;
  const off = [...(session.user === "TRBLDESK" ? [] : ["Change Incident - Service", "Change Incident - Never Go"]), "Vehicle Desk Work Sheet",
    ...(session.user === "TRBLDESK" ? ["Vehicle Maintenance"] : [])];
  return off.includes(label.trim());
}

/** the roles whose yard and shop maps open for update (the reference's SESSION.update: towers, shop supervisors, administrators);
 *  the trouble desk and transportation get the inquiry maps. No session (signed off) is not a role: nothing is held back. */
export function canUpdateYards(session: { role: string } | null): boolean {
  return !session || ["TOWER", "SHOP", "ADMIN"].includes(session.role);
}

/** the windows a yard menu hands its yard to (VHYTM3IW-SAVE / PASSVALUE.YRD-TRKG-YRD): the reports window, pseudo status train, shop activity, yard detail */
const TAKES_YARD = /^egl:(VHYT27I|VHYT09I|VHYT31I|VHYT02I)(\?|$)/i;
export function passYard(key: string, yard: string | null): string {
  if (!yard || !TAKES_YARD.test(key) || /[?&]yrdTrkgYrd=/.test(key)) return key;
  return key + (key.includes("?") ? "&" : "?") + "yrdTrkgYrd=" + encodeURIComponent(yard);
}
