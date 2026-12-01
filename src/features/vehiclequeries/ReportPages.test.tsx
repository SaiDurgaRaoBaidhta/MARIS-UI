/* Car status history (VHCSH1I/2I), home yard fleet (VHHF01I/02I), car hours (VHCHR1I), fleet report (VHFR01I), repeater
 * cars (VHRC01I/02I): drawn as the old screens, with the old screens' calls. */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { CSRF, off, press, PRINTERS } from "./testkit";

const base = { "GET /api/v1/vehicle-queries/printers": () => ({ body: PRINTERS }), ...CSRF };

describe("Car status history (old VHCSH1I / VHCSH2I)", () => {
  const change = { location: "CY01", date: "2026-10-02", time: "10:15:00", hours: 1234, minutes: 45, statusNew: "NO GO", statusPrevious: "GO", incident: "29990010",
    symptom: "B12", action: "STATUS CHANGED", dvsImpact: "Y", lastUpdateDate: "10-02-2026", lastUpdateTime: "10:15:00", lastUpdateTerminal: "T1",
    maintUpdateDate: "", maintUpdateTime: "", maintUpdateTerminal: "", function: "VHYT01" };
  it("List shows the car's changes (VHCSH1A); Print opens the printer window that submits VHCSH2A", async () => {
    const mw = fakeMiddleware({ ...base,
      "GET /api/v1/vehicle-queries/car-status-history": () => ({ body: { car: "1101", homeYard: "CY", fromDate: "2000-01-14", toDate: "2026-10-31", changes: [change], footer: null, message: null } }),
      "POST /api/v1/vehicle-queries/car-status-history/print": () => ({ body: { message: "SUBMITTED" } }) });
    renderScreen("VHCSH1I"); await onScreen("VHCSH1I");
    await userEvent.type(field("txtCarNo"), "1101");
    await userEvent.type(field("txtToDate"), "10-31-2026");
    await press("pbtList");
    await waitFor(() => expect(rowsOf("cntCarStatDetails")[0]?.[5]).toBe("NO GO"));
    expect(Object.fromEntries(mw.calls("/api/v1/vehicle-queries/car-status-history")[0].query)).toEqual({ car: "1101", from: "", to: "2026-10-31" });
    expect(rowsOf("cntCarStatDetails")[0]?.[1]).toBe("10-02-2026");
    expect(field("txtFromDate")).toHaveValue("01-14-2000");
    expect(field("txtHomeYrd")).toHaveValue("CY");
    await press("pbtPrint");
    await onScreen("VHCSH2I");
    expect(off("pbtHardcopy")).toBe(true);
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-queries/car-status-history/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/vehicle-queries/car-status-history/print")[0].body).toEqual({ car: "1101", fromDate: "2000-01-14", toDate: "2026-10-31", printer: "DUBLNHP1" });
    await press("pbtMainmenu");
    await onScreen("VHCSH1I");
    expect(field("txtCarNo")).toHaveValue("1101");
  });
});

describe("Home yard fleet (old VHHF01I / VHHF02I)", () => {
  const cells = (n: number) => ({ byType: [n, 0, 0, 0, 0, 0, 0, 0], total: n });
  it("fills the summary by home yard (VHHF01A) and Print opens VHHF02I (VHHF02A)", async () => {
    const mw = fakeMiddleware({ ...base,
      "GET /api/v1/vehicle-queries/home-yard-fleet": () => ({ body: { yards: ["CY", "HY"], types: ["A", "B", "C", "D", "E", "L", "M", "K"], headings: [], message: null,
        rows: [{ row: 1, name: "Cars Assigned", yards: { CY: cells(7), HY: cells(3) } }] } }),
      "POST /api/v1/vehicle-queries/home-yard-fleet/print": () => ({ body: { message: "OK" } }) });
    renderScreen("VHHF01I"); await onScreen("VHHF01I");
    await waitFor(() => expect(rowsOf("cntCarsSummary")[0]?.[0]).toBe("Cars Assigned"));
    expect(rowsOf("cntCarsSummary")[0].slice(1, 10)).toEqual(["7", "0", "0", "0", "0", "0", "0", "0", "7"]);
    expect(rowsOf("cntCarsSummary")[0][10]).toBe("3");
    await press("Push_Button1");
    await onScreen("VHHF02I");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-queries/home-yard-fleet/print")[0]?.body).toEqual({ printer: "DUBLNHP1" }));
  });
});

describe("Car hours (old VHCHR1I)", () => {
  it("List shows the actual dates and hours (VHCHR1A); Hard Copy (VHCHR01) needs a printer", async () => {
    const mw = fakeMiddleware({ ...base,
      "GET /api/v1/vehicle-queries/car-hours": () => ({ body: { car: "1101", fromDate: "2026-10-01", toDate: "2026-10-31", actualFrom: "2026-10-01", actualTo: "2026-10-30", hours: 120, minutes: 5 } }),
      "POST /api/v1/vehicle-queries/car-hours/print": () => ({ body: { message: "OK" } }) });
    renderScreen("VHCHR1I"); await onScreen("VHCHR1I");
    await userEvent.type(field("txtCarno"), "1101");
    await userEvent.type(field("txtFromdate"), "10-01-2026");
    await press("pbtDisplay");
    await waitFor(() => expect(field("txtHours")).toHaveValue("120"));
    expect(field("txtMin")).toHaveValue("05");
    expect(field("txtTodate1")).toHaveValue("10-30-2026");
    expect(field("txtTodate")).toHaveValue("10-31-2026");
    expect(Object.fromEntries(mw.calls("/api/v1/vehicle-queries/car-hours")[0].query)).toEqual({ car: "1101", from: "2026-10-01", to: "" });
    expect(off("pbtHardcopy")).toBe(true);
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-queries/car-hours/print")[0]?.body).toEqual({ car: "1101", fromDate: "2026-10-01", toDate: "2026-10-31", printer: "DUBLNHP1" }));
  });
});

describe("Fleet report (old VHFR01I)", () => {
  const cells = (n: number) => ({ byType: [n, 0, 0, 0, 0, 0, 0, 0, 0], total: n });
  it("fills both tables (VHFR01A) and prints (VHFR01C) on the chosen printer", async () => {
    const mw = fakeMiddleware({ ...base,
      "GET /api/v1/vehicle-queries/fleet-report": () => ({ body: { types: [], headings: [], rows: [{ row: 1, name: "Total Cars in Fleet", cells: cells(12) }],
        goCarsByYard: [{ yard: "CY", cells: cells(4) }] } }),
      "POST /api/v1/vehicle-queries/fleet-report/print": () => ({ body: { message: "OK" } }) });
    renderScreen("VHFR01I"); await onScreen("VHFR01I");
    await waitFor(() => expect(rowsOf("cntFleetSummary")[0]?.[1]).toBe("12"));
    expect(rowsOf("cntAvailGoCars")[0][0]).toBe("CY");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardCopy");
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-queries/fleet-report/print")[0]?.body).toEqual({ printer: "DUBLNHP1" }));
  });
  it("both tables line their numbers up the same way: headings and digits centred over each other, the first column left", async () => {
    fakeMiddleware({ ...base,
      "GET /api/v1/vehicle-queries/fleet-report": () => ({ body: { types: [], headings: [], rows: [{ row: 1, name: "Total Cars in Fleet", cells: cells(12) }], goCarsByYard: [{ yard: "CY", cells: cells(4) }] } }) });
    renderScreen("VHFR01I"); await onScreen("VHFR01I");
    await waitFor(() => expect(rowsOf("cntAvailGoCars")[0]?.[0]).toBe("CY"));
    const align = (name: string, sel: "th" | "td") => [...document.querySelectorAll<HTMLElement>(`.frame [data-w="${name}"] ${sel}`)]
      .filter(c => c.textContent?.trim()).map(c => c.style.textAlign || "left");
    for (const t of ["cntFleetSummary", "cntAvailGoCars"]) {
      const heads = align(t, "th"), cellsA = align(t, "td");
      expect(heads.length).toBe(11);
      expect(heads[0]).toBe("left");                               // Car Type / Yards
      expect(heads.slice(1).every(a => a === "center")).toBe(true);  // A .. Total
      expect(cellsA.every((a, i) => (i % 11 === 0 ? a === "left" : a === "center"))).toBe(true);
    }
  });

  it("the summary table follows its box, so there is no empty white beside the Total column (the captured table was frozen at 622px)", async () => {
    fakeMiddleware({ ...base,
      "GET /api/v1/vehicle-queries/fleet-report": () => ({ body: { types: [], headings: [], rows: [{ row: 1, name: "Total Cars in Fleet", cells: cells(12) }], goCarsByYard: [{ yard: "CY", cells: cells(4) }] } }) });
    renderScreen("VHFR01I"); await onScreen("VHFR01I");
    await waitFor(() => expect(rowsOf("cntFleetSummary")[0]?.[1]).toBe("12"));
    const table = (name: string) => document.querySelector<HTMLTableElement>(`.frame [data-w="${name}"] table`)!;
    expect(table("cntFleetSummary").style.width).toBe("");          // no frozen pixel width: the css's width:auto; min-width:100% fills the box
    expect(table("cntFleetSummary").style.minWidth).toBe("");
    expect(table("cntAvailGoCars").style.width).toBe("");           // the other table already followed its box
    expect(table("Container_Details12").style.width).not.toBe("622px");
  });
});

describe("Repeater cars (old VHRC01I / VHRC02I)", () => {
  it("Display opens the incident list for the home yard and car", async () => {
    const mw = fakeMiddleware({ ...CSRF,
      "GET /api/v1/vehicle-queries/repeater-cars/options": () => ({ body: { homeYards: ["ALL", "CY", "HY"], homeYard: "ALL", printers: PRINTERS } }),
      "GET /api/v1/vehicle-queries/repeater-cars": () => ({ body: { homeYard: "CY", car: "1101", total: 1, footer: null, incidents: [{ car: "1101", location: "CY01",
        status: "GO", vehicleStatus: "GO", incidentIndicator: "", incident: "29990010", date: "10-02-2026", time: "10:15", hoursBetween: 5, hoursFromLast: 7, symptom: "B12" }] } }) });
    renderScreen("VHRC01I"); await onScreen("VHRC01I");
    await waitFor(() => expect(field<HTMLSelectElement>("ddlHomeYard").value).toBe("1"));
    await userEvent.selectOptions(field<HTMLSelectElement>("ddlHomeYard"), "2");
    await userEvent.type(field("txtCarNo"), "1101");
    await press("pbtDisplay");
    await onScreen("VHRC02I");
    expect(Object.fromEntries(mw.calls("/api/v1/vehicle-queries/repeater-cars")[0].query)).toEqual({ homeYard: "CY", car: "1101" });
    await waitFor(() => expect(rowsOf("cntIncdreprdet")[0]?.[3]).toBe("29990010"));
    expect(field("txtTotalincd")).toHaveValue("1");
  });
});
