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
