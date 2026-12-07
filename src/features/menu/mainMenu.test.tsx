import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Sidebar } from "@/app/shell/Sidebar";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { MENUS, menuItemOff } from "./api";
import { allowedApplications, allowedSections, passedDownOff, resetMainMenu, type MainMenu, type MainMenuButton } from "./mainMenu";

const btn = (id: string, label: string, opens: string | null, state: MainMenuButton["state"], usable: boolean): MainMenuButton => ({ id, label, opens, state, usable });
/* a trouble-desk group: its menu type opened the Trouble Desk menu; Towers is usable, Vehicle Shops is disabled, DB Maint. hidden */
const MM: MainMenu = {
  group: "TRBLDESK", menuType: "MRS01I", menuEnabled: false,
  buttons: [
    btn("Hot_Spot1", "Vehicle Trouble Desk", "VH001I", "ENABLED", true),
    btn("Hot_Spot4", "Towers", "VHMTOI", "ENABLED", true),
    btn("Hot_Spot5", "Vehicle Shops", "VHMVSI", "DISABLED", false),
    btn("Hot_Spot13", "DB Maint.", "VHMMMI", "HIDDEN", false),
    btn("Hot_Spot9", "AFC Entry", null, "ENABLED", false),
  ],
  start: [{ screen: "VH001I", button: "Hot_Spot1", label: "Vehicle Trouble Desk" }],
  passDown: { changeIncident: "ENABLED", pmSchedule: null, changeYard: null },
};

afterEach(() => resetMainMenu());
/* the side bar is drawn once the session is restored, as the app shell does */
function Side() { const app = useApp(); return app.session ? <Sidebar menus={MENUS} onCollapse={() => {}} /> : null; }

describe("the main menu (MRS00I) decides the applications", () => {
  it("only usable buttons and the menu type's start become applications; disabled, hidden and open-nothing buttons do not", () => {
    expect(allowedApplications(MM)).toEqual(["Vehicle Trouble Desk", "Towers"]);
    expect(allowedSections(MENUS, MM).map(s => s.cap)).toEqual(["Vehicle Trouble Desk", "Towers"]);
    expect(allowedApplications(null)).toEqual([]);
  });

  it("a yard menu type's window, opened without a button, is added as its own screen", () => {
    const yard: MainMenu = { ...MM, menuType: "YARDMENU", buttons: [], start: [{ screen: "VHYTM1I", button: null, label: null }] };
    expect(allowedSections(MENUS, yard)).toEqual([expect.objectContaining({ cap: "VHYTM1I", kind: "screen", key: "egl:VHYTM1I" })]);
  });

  it("what the main menu passed down (DIS-CI / EN-CI ...) wins over the menu's own rule; nothing passed leaves the menu's rule", () => {
    const session = { role: "TRBLDESK", user: "TRBLDESK" };
    // the menu's own rule (VH001I's VH01A02 access) would grey Vehicle Maintenance for TRBLDESK; EN-CI passed down enables it
    expect(menuItemOff("Vehicle Trouble Desk", "Vehicle Maintenance", session)).toBe(true);
    expect(menuItemOff("Vehicle Trouble Desk", "Vehicle Maintenance", session, "VH001I", MM.passDown)).toBe(false);
    expect(passedDownOff("VH001I", "Change Incident - Service", { changeIncident: "DISABLED" })).toBe(true);
    expect(passedDownOff("VHMVSI", "PM Scheduling", { pmSchedule: "DISABLED" })).toBe(true);
    expect(passedDownOff("VHMVSI", "PM Scheduling", { pmSchedule: null })).toBeUndefined();
    expect(menuItemOff("Vehicle Trouble Desk", "Vehicle Desk Work Sheet", session, "VH001I", MM.passDown)).toBe(true);
  });
});

describe("the side bar asks the middleware for the main menu", () => {
  it("shows only the applications GET /auth/main-menu allows, and the main menu's message", async () => {
    const mw = fakeMiddleware({
      "GET /api/v1/auth/me": () => ({ body: { user: "TRBLDESK", role: "TRBLDESK", group: "Trouble Desk", update: false, signedAt: "2026-12-02T08:00:00Z" } }),
      "GET /api/v1/auth/main-menu": () => ({ body: { ...MM, message: "User Group ~1 Not On File" } }),
    });
    const { container } = render(<AppProvider><Side /></AppProvider>);
    await waitFor(() => expect(container.querySelectorAll(".sd-sec")).toHaveLength(2));
    const caps = [...container.querySelectorAll(".sd-sec .tx")].map(e => e.textContent);
    expect(caps).toEqual(["Vehicle Trouble Desk", "Towers"]);
    expect(container).not.toHaveTextContent("Vehicle Shops");
    expect(container).not.toHaveTextContent("DB Maint.");
    expect(screen.getByRole("alert")).toHaveTextContent("User Group ~1 Not On File");
    expect(mw.calls("/api/v1/auth/main-menu")).toHaveLength(1);
  });

  it("shows no application when the main menu cannot be read", async () => {
    fakeMiddleware({
      "GET /api/v1/auth/me": () => ({ body: { user: "T", role: "ADMIN", group: "G", update: true, signedAt: "2026-12-02T09:00:00Z" } }),
      "GET /api/v1/auth/main-menu": () => ({ status: 502, body: { code: "BACKEND", detail: "AFCX6A failed" } }),
    });
    const { container } = render(<AppProvider><Side /></AppProvider>);
    await screen.findByText(/The main menu could not be read/);
    expect(container.querySelectorAll(".sd-sec")).toHaveLength(0);
  });
});
