/* Edge cases of the Vehicle Yard Tracking menus' Reports / Pseudo Trains / System Wide Map wiring: what the Report Menu (VHYTM3I)
 * hands on, the same page for two yards in a row, the stale "back from the printer" memory, the path's names, Update or Inquiry by
 * role, and a screen key whose layout does not exist. */
import { useEffect, useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Router, resolve } from "@/app/router";
import { passYard } from "@/features/menu/api";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { button, field } from "@/test/screens";

let appRef: ReturnType<typeof useApp>;
function Probe() {
  const app = useApp(); appRef = app;
  const p = app.stack[app.stack.length - 1];
  const front = p.kind === "screen" ? p.key : p.kind === "map" ? `map:${p.yard}:${p.shop ? "shop" : "yard"}:${p.mode ?? "inquiry"}` : p.kind;
  return <><output aria-label="front">{front}</output><output aria-label="crumb">{app.titleOf(p) ?? ""}</output></>;
}
function Shell({ start }: { start: string }) {
  const app = useApp();
  const [ready, setReady] = useState(false);
  useEffect(() => { app.go({ kind: "screen", key: start, label: "Menu" }); setReady(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return <>{ready && <Router />}<Probe /></>;
}
const front = () => screen.getByLabelText("front");
const me = (role: string) => ({ "GET /api/v1/auth/me": () => ({ body: { user: "U", role, name: "U", roles: [role] } }) });
const card = async (yard: string) => (await screen.findByRole("heading", { level: 3, name: yard }, { timeout: 5000 })).closest("section") as HTMLElement;
const open = (start: string, routes: Parameters<typeof fakeMiddleware>[0] = {}) => {
  fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...routes });
  render(<AppProvider><Shell start={start} /></AppProvider>);
};
beforeAll(() => { vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });

describe("passYard: what the Report Menu hands on", () => {
  it("adds the yard to the windows that take it, for every yard code, and leaves the others and keys that already carry one alone", () => {
    for (const y of ["HY", "DY", "SVB", "RY", "CY", "SW", "DPX", "PBX", "MBX"]) {
      expect(passYard("egl:VHYT09I", y)).toBe(`egl:VHYT09I?yrdTrkgYrd=${y}`);
      expect(passYard("egl:VHYT27I?whichReport=SHOPSTAT", y)).toBe(`egl:VHYT27I?whichReport=SHOPSTAT&yrdTrkgYrd=${y}`);
    }
    expect(passYard("egl:VHYT31I", "CY")).toBe("egl:VHYT31I?yrdTrkgYrd=CY");
    expect(passYard("egl:VHYT02I", "CY")).toBe("egl:VHYT02I?yrdTrkgYrd=CY");
    expect(passYard("egl:VHSV07I", "CY")).toBe("egl:VHSV07I");                        // the old menu hands this one no yard
    expect(passYard("egl:VHYT09I", null)).toBe("egl:VHYT09I");                        // opened without a yard (side bar, search)
    expect(passYard("egl:VHYT09I?yrdTrkgYrd=HY", "CY")).toBe("egl:VHYT09I?yrdTrkgYrd=HY");
  });
});

describe("Yard Tracking Report Menu (VHYTM3I): each button's own hand-over", () => {
  it("opened for a yard, its report buttons name the report (WHICH-REPORT) and pass the yard, as VHYTM3IS-* did", async () => {
    open("egl:VHYTM3I?yrdTrkgYrd=DPX");
    const go = async (name: string, key: string) => {
      await userEvent.click(within(await card("Functions")).getByRole("button", { name }));
      expect(front()).toHaveTextContent(key);
      appRef.back();
      await waitFor(() => expect(front()).toHaveTextContent("egl:VHYTM3I?yrdTrkgYrd=DPX"));
    };
    await go("Shop Status Report", "egl:VHYT27I?whichReport=SHOPSTAT&yrdTrkgYrd=DPX");
    await go("04:00 Car Availability", "egl:VHYT27I?whichReport=0400-RPT&yrdTrkgYrd=DPX");
    await go("04:00 Fleet Availability", "egl:VHYT27I?whichReport=04XX-RPT&yrdTrkgYrd=DPX");
    await go("Car Location History", "egl:VHYT27I?whichReport=CAR-HIST&yrdTrkgYrd=DPX");
    await go("Reason Out-of Service Summary / Detail", "egl:VHYT27I?whichReport=OOSSUM&yrdTrkgYrd=DPX");
    await go("Yard Tracking Vehicle Status History", "egl:VHYT27I?whichReport=YARDHIST&yrdTrkgYrd=DPX");
    await go("Yard Location Status", "egl:VHYT27I?whichReport=YARD-LOC&yrdTrkgYrd=DPX");
    await go("Pseudo Status Train", "egl:VHYT09I?yrdTrkgYrd=DPX");
    await go("Shop Activity Report", "egl:VHYT31I?yrdTrkgYrd=DPX");
    await go("Yard Vehicle Detail Status", "egl:VHYT02I?yrdTrkgYrd=DPX");
  });

  it("opened with no yard (side bar, search), nothing is invented: Pseudo Status Train opens bare", async () => {
    open("egl:VHYTM3I");
    await userEvent.click(within(await card("Functions")).getByRole("button", { name: "Pseudo Status Train" }));
    expect(front()).toHaveTextContent(/^egl:VHYT09I$/);
  });
});

describe("the same page for two yards in a row", () => {
  const pseudo = {
    "GET /api/v1/yard-tracking/pseudo-trains/options": (r: { query: URLSearchParams }) => ({ body: { yards: ["CY", "DY", "ALL"], yard: r.query.get("yard") ?? "CY", message: "Please select the Yard you want to display.", pageSize: 4 } }),
    "GET /api/v1/yard-tracking/pseudo-trains": (r: { query: URLSearchParams }) => ({ body: { yard: r.query.get("yard"), consists: [{ consist: r.query.get("yard") === "CY" ? "111" : "222", track: "T-1", yard: r.query.get("yard"), dateLastUpdated: "2026-11-10", timeLastUpdated: "10.00.00", cars: [{ position: 1, car: "1001", homeYard: "CY", colour: "BLACK" }] }], message: `${r.query.get("yard")}  Yard is selected.`, printable: true } }),
    "GET /api/v1/yard-tracking/pseudo-trains/printers": () => ({ body: [{ description: "P1", vtam: "PRT1" }] }),
  };

  it("Pseudo Trains for Concord, Back, then for Daly City: the second page lists Daly City, not Concord's data", async () => {
    open("yardmenu", pseudo);
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(field("Text3")).toHaveValue("111"));
    appRef.back();
    await userEvent.click(within(await card("Daly City Yard")).getByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(field("Text3")).toHaveValue("222"));
    expect(field("Text1")).toHaveValue("DY  Yard is selected.");
  });

  it("a Print that was never returned from leaves no memory: the next page for another yard starts fresh, not on the printed list", async () => {
    open("yardmenu", pseudo);
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(field("Text3")).toHaveValue("111"));
    await userEvent.click(button("Print"));                                            // opens VHYT01I over the list
    await waitFor(() => expect(front()).toHaveTextContent("egl:VHYT01I"));
    appRef.go({ kind: "home" });                                                       // leaves without returning to the list
    appRef.go({ kind: "screen", key: "yardmenu", label: "Menu" });
    await userEvent.click(within(await card("Daly City Yard")).getByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(field("Text3")).toHaveValue("222"));
    expect(field("Text1")).toHaveValue("DY  Yard is selected.");
  });
});

describe("the path (breadcrumb) names", () => {
  it("shows the opened page's own title, as the reference's path does, not the menu entry's caption", async () => {
    open("yardmenu", {
      "GET /api/v1/yard-tracking/pseudo-trains/options": () => ({ body: { yards: ["CY", "ALL"], yard: "CY", message: "m", pageSize: 4 } }),
      "GET /api/v1/yard-tracking/pseudo-trains": () => ({ body: { yard: "CY", consists: [], message: "CY  Yard has no consist", printable: false } }) });
    const c = await card("Concord Yard");
    await userEvent.click(within(c).getByRole("button", { name: "Reports" }));
    await waitFor(() => expect(screen.getByLabelText("crumb")).toHaveTextContent("Vehicle Yard Tracking Report Menu"));
    appRef.back();
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(screen.getByLabelText("crumb")).toHaveTextContent("PSEUDO STATUS TRAIN"));
  });
});

describe("Update or Inquiry by role (the reference's SESSION.update)", () => {
  it("a trouble desk user gets the Inquiry menu title and inquiry maps; a tower user the Update title and update maps", async () => {
    open("yardmenu", me("VTD"));
    expect(await screen.findByRole("heading", { level: 1, name: "Vehicle Yard Tracking Inquiry Menu" }, { timeout: 5000 })).toBeInTheDocument();
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Yard Map" }));
    await waitFor(() => expect(front()).toHaveTextContent("map:CY:yard:inquiry"));
  }, 15000);
  it("tower: Update title, Yard Map and Shop Map open the update maps", async () => {
    open("yardmenu", me("TOWER"));
    expect(await screen.findByRole("heading", { level: 1, name: "Vehicle Yard Tracking Update Menu" }, { timeout: 5000 })).toBeInTheDocument();
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Yard Map" }));
    await waitFor(() => expect(front()).toHaveTextContent("map:CY:yard:update"));
    appRef.back();
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Shop Map" }));
    await waitFor(() => expect(front()).toHaveTextContent("map:CY:shop:update"));
  }, 15000);
  it("the explicit Inquiry menu (VHYTM1I) always opens inquiry maps, whoever asks", async () => {
    open("egl:VHYTM1I", me("ADMIN"));
    await userEvent.click(within(await card("Concord Yard")).getByRole("button", { name: "Yard Map" }));
    await waitFor(() => expect(front()).toHaveTextContent("map:CY:yard:inquiry"));
  }, 15000);
});

describe("the Main Line Techs menu's update maps", () => {
  it("yardmap:HY:u and shop:CY:u resolve to update maps; the plain keys stay inquiry maps", () => {
    expect(resolve({ kind: "screen", key: "yardmap:HY:u", label: "x" })).toMatchObject({ kind: "map", yard: "HY", shop: false, mode: "update" });
    expect(resolve({ kind: "screen", key: "shop:CY:u", label: "x" })).toMatchObject({ kind: "map", yard: "CY", shop: true, mode: "update" });
    expect(resolve({ kind: "screen", key: "yardmap:CY", label: "x" })).toEqual({ kind: "map", yard: "CY", shop: false, label: "x" });
  });
});

describe("a screen key with no layout", () => {
  it("says so instead of staying blank", async () => {
    open("egl:VHNOSUCHI");
    expect(await screen.findByRole("alert", {}, { timeout: 5000 })).toHaveTextContent(/not in the source/);
  });
});

describe("Trouble Desk menu: Reports (Vehicle Management Audit Reports, VHMARI)", () => {
  it("its two tick boxes open the report pages the old screen opens (VHPS01I, VHMC01I) and Return goes back", async () => {
    open("egl:VHMARI", me("VTD"));
    expect(await screen.findByRole("heading", { level: 1, name: "Vehicle Management Audit Reports" }, { timeout: 5000 })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(front()).toHaveTextContent("egl:VHPS01I"));
    appRef.back();
    await userEvent.click(await screen.findByRole("button", { name: "Make Train / Clear Train" }));
    await waitFor(() => expect(front()).toHaveTextContent("egl:VHMC01I"));
    appRef.back();
    await userEvent.click(await screen.findByRole("button", { name: "Return" }));
    await waitFor(() => expect(front()).toHaveTextContent("home"));
  }, 20000);
});

describe("Trouble Desk menu: Reports when the middleware's screen engine lists VHMARI as a live screen (P19, the real app)", () => {
  it("its tick boxes still open the report pages: a screen whose buttons only open other screens is not run on the engine (no 'not connected' error)", async () => {
    const mw = open("egl:VHMARI", { ...me("VTD"), "GET /api/v1/ui/screens": () => ({ body: ["VHMARI", "VHPS01I", "VHMC01I"] }) });
    void mw;
    expect(await screen.findByRole("heading", { level: 1, name: "Vehicle Management Audit Reports" }, { timeout: 5000 })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Pseudo Trains" }));
    await waitFor(() => expect(front()).toHaveTextContent("egl:VHPS01I"));
    expect(screen.queryByText(/not connected to the MARIS system/)).toBeNull();
  }, 20000);
});

describe("the menus' Reports entry (P19, the real click)", () => {
  it("opens the EGL page VHMARI, which carries the wiring to VHPS01I / VHMC01I, not the wiring-less captured 'audit' page whose clicks went to the backend (501 / 400)", async () => {
    const menus = (await import("./menus.json")).default as { sections: { list?: { label: string; key?: string }[]; sections?: unknown[] }[] };
    const text = JSON.stringify(menus);
    expect(text).not.toContain('"key":"audit"');
    const reports = [...text.matchAll(/\{"label":"Reports","i":\d+,"dis":false,"key":"([^"]+)"\}/g)].map(m => m[1]);
    expect(reports.length).toBeGreaterThan(0);
    reports.forEach(k => expect(k).toBe("egl:VHMARI"));
  });
});
