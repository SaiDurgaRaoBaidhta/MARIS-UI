import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const INCIDENT = { revenueDate: "2026-11-10", incident: "29990010", car: "4377", status: "OPN", symptom: "", time: "07:15", speed: "", direction: "", location: "", consist: "197-03", narrative: "BRAKES" };
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }), "GET /api/v1/incident-events/revenue-date": () => ({ body: { revenueDate: "2026-11-12" } }),
  "GET /api/v1/incident-events/printers": () => ({ body: [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }] }) };

describe("Revenue incident log (old VHIE01I) and its printer selection (VHIE02I), drawn as the old screens", () => {
  it("starts on MARIS's revenue date and lists the incidents in the old table", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/incident-events/incidents": () => ({ body: { from: "2026-11-01", to: "2026-11-12", count: 1, incidents: [INCIDENT], message: null } }) });
    renderScreen("VHIE01I"); await onScreen("VHIE01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.clear(field("Text1")); await userEvent.type(field("Text1"), "11-01-2026");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]?.[1]).toBe("29990010"));
    expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0][9]).toBe("197-03");
    expect(Object.fromEntries(mw.calls("/api/v1/incident-events/incidents")[0].query)).toEqual({ from: "2026-11-01", to: "2026-11-12" });
  });

  it("shows a refused list's old message", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/incident-events/incidents": () => ({ status: 400, body: { detail: "Future TO Date is Not Allowed" } }) });
    renderScreen("VHIE01I"); await onScreen("VHIE01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.click(button("List"));
    expect(await screen.findByText("Future TO Date is Not Allowed")).toBeInTheDocument();
  });

  it("Print opens the printer selection; Hard Copy needs a printer and prints the log", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/incident-events/incidents/print": () => ({ body: { message: "Your job is submitted" } }) });
    renderScreen("VHIE01I"); await onScreen("VHIE01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.click(button("Print"));
    await onScreen("VHIE02I");
    expect(field("Text1")).toHaveValue("11-12-2026");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.[0]).toBe("DUBLIN TMZ"));
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    await userEvent.click(button("Hard Copy"));
    await waitFor(() => expect(mw.calls("/api/v1/incident-events/incidents/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/incident-events/incidents/print")[0].body).toEqual({ from: "2026-11-12", to: "2026-11-12", printer: "DUBLNHP1" });
    expect(await screen.findByText("Your job is submitted")).toBeInTheDocument();
  });
});

describe("Train or car look-up (old VHIE06I)", () => {
  it("Find Train finds the car's train and at once its cars", async () => {
    fakeMiddleware({ "GET /api/v1/incident-events/cars/123/consist": () => ({ body: { car: "0123", consist: "532-01", con: "532", message: null } }),
      "GET /api/v1/incident-events/consists/532-01/cars": () => ({ body: { consist: "532-01", cars: [" 3198}", "{4074"], message: null } }) });
    renderScreen("VHIE06I"); await onScreen("VHIE06I");
    await userEvent.type(field("Text1"), "123");
    await userEvent.click(button("Find Train"));
    await waitFor(() => expect(field("Text2")).toHaveValue("532-01"));
    await waitFor(() => expect(field("Text15")).toHaveValue("{4074"));
    expect(field("Text7")).toHaveValue("532-01");
  });

  it("shows the old message when nothing is found", async () => {
    fakeMiddleware({ "GET /api/v1/incident-events/cars/9999/consist": () => ({ body: { car: "9999", consist: "", con: "", message: "No Consit Found For That Car Number" } }) });
    renderScreen("VHIE06I"); await onScreen("VHIE06I");
    await userEvent.type(field("Text1"), "9999");
    await userEvent.click(button("Find Train"));
    await waitFor(() => expect(field("Text3")).toHaveValue("No Consit Found For That Car Number"));
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHIE01I", "VHIE02I", "VHIE03I", "VHIE04I", "VHIE06I", "VHIE07I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
