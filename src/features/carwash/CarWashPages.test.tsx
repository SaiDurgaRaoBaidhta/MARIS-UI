import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const footer = () => document.querySelector<HTMLElement>('.frame [data-w="lblFooter"]');

describe("Cars Washed at Yard Report (old VHCWR1I), drawn as the old screen", () => {
  it("lists the washes for a yard and date range, two cars per row, with the old footer at the maximum", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/car-wash/washes": () => ({ body: { yard: "CY", from: "2026-11-01", to: "2026-11-12", count: 3,
      maxRowsReached: true, note: "(First 500 rows displayed)", message: null, washes: [{ car: "1101", date: "11-02-2026", time: "07:15" },
        { car: "1102", date: "11-03-2026", time: "08:15" }, { car: "1103", date: "11-04-2026", time: "09:15" }] } }) });
    renderScreen("VHCWR1I"); await onScreen("VHCWR1I");
    await userEvent.type(field("txtYard"), "cy");
    await userEvent.type(field("txtFromDate"), "11-01-2026");
    await userEvent.type(field("txtToDate"), "11/12/2026");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("cntIncdDetails")).toHaveLength(2));
    expect(rowsOf("cntIncdDetails")[0]).toEqual(["1101", "11-02-2026", "07:15", "1102", "11-03-2026", "08:15"]);
    expect(Object.fromEntries(mw.calls("/api/v1/car-wash/washes")[0].query)).toEqual({ yard: "CY", from: "2026-11-01", to: "2026-11-12" });
    expect(footer()).toBeVisible();
  });

  it("shows the old message for a bad input", async () => {
    fakeMiddleware({ "GET /api/v1/car-wash/washes": () => ({ status: 400, body: { detail: "Invalid Yard." } }) });
    renderScreen("VHCWR1I"); await onScreen("VHCWR1I");
    await userEvent.click(button("List"));
    expect(await screen.findByText("Invalid Yard.")).toBeInTheDocument();
  });
});

describe("Car Wash Overdue for Home Yard Report (old VHCWR2I), drawn as the old screen", () => {
  it("lists the cars over due for a home yard", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/car-wash/overdue": () => ({ body: { homeYard: "HY", count: 1, maxRowsReached: false, note: null, message: null,
      cars: [{ car: "1201", lastWashDate: "10-01-2026", lastWashTime: "06:00", location: "HY12", daysOverdue: 14, totalWashes: 22 }] } }) });
    renderScreen("VHCWR2I"); await onScreen("VHCWR2I");
    await userEvent.type(field("txtYard"), "hy");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("cntIncdDetails")[0]).toEqual(["1201", "10-01-2026", "06:00", "HY12", "14", "22"]));
    expect(mw.calls("/api/v1/car-wash/overdue")[0].query.get("homeYard")).toBe("HY");
  });

  it("shows the old message when no car is found", async () => {
    fakeMiddleware({ "GET /api/v1/car-wash/overdue": () => ({ body: { homeYard: "HY", count: 0, maxRowsReached: false, note: null, message: "No Cars Found.", cars: [] } }) });
    renderScreen("VHCWR2I"); await onScreen("VHCWR2I");
    await userEvent.type(field("txtYard"), "HY");
    await userEvent.click(button("List"));
    expect(await screen.findByText("No Cars Found.")).toBeInTheDocument();
  });

  it("are the pages of the old screens", () => { for (const c of ["VHCWR1I", "VHCWR2I"]) expect(CLEAN_PAGES[c]).toBeDefined(); });
});
