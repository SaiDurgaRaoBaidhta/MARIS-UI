/* Test helpers for this module's BoundScreen pages (on top of @/test/screens). */
import userEvent from "@testing-library/user-event";

/** a widget of the screen in front by its EGL name (buttons, labels, tables) */
export function w(name: string): HTMLElement {
  const e = document.querySelector<HTMLElement>(`.frame [data-w="${name}"]`) ?? document.querySelector<HTMLElement>(`.frame [aria-label="${name}"]`);
  if (!e) throw new Error(`no widget ${name} on the screen`);
  return e;
}
/** presses a push button by its EGL name */
export const press = (name: string) => userEvent.click(w(name));
/** is the push button off (as the old screen had it) */
export const off = (name: string) => w(name).getAttribute("aria-disabled") === "true" || (w(name) as HTMLButtonElement).disabled === true;
export const PRINTERS = [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }];
export const CSRF = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };
