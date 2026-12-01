import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { AppProvider } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { IncidentNarrativePage } from "./VehicleMaintPages";

const VM = "/api/v1/vehicle-maintenance";
const OPTIONS = { printers: [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }], carTypes: ["--", "ALL", "A1"], homeYards: ["--", "ALL", "CY"], eventTypes: ["-- Select --", "MOD", "BAT"] };
const routes = (extra = {}) => fakeMiddleware({ [`GET ${VM}/reports/options`]: () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...extra });

describe("Incident narrative display (old VHNAR02I), drawn as the old screen", () => {
  it("lists the narrative lines of the incident it was opened for (VHNARX)", async () => {
    const mw = fakeMiddleware({ [`GET ${VM}/incidents/29990010/narrative`]: () => ({ body: { incident: "29990010", lines: ["DOOR STUCK", "FIXED"] } }) });
    render(<AppProvider><div data-page="VHNAR02I"><IncidentNarrativePage incdNo="29990010" /></div></AppProvider>);
    await onScreen("VHNAR02I");
    await waitFor(() => expect(rowsOf("cntIncdNarr")).toEqual([["DOOR STUCK"], ["FIXED"]]));
    expect(field("txtIncdNo")).toHaveValue("29990010");
    expect(mw.calls(`${VM}/incidents/29990010/narrative`)).toHaveLength(1);
  });
});

describe("Vehicle event report printer selection (old VHVM12I), drawn as the old screen", () => {
  it("Hard Copy needs a printer and submits the report (VHVM12A) with yyyy-MM-dd dates", async () => {
    const mw = routes({ [`POST ${VM}/reports/events/print`]: () => ({ body: { message: "The Reporty You Requested Has Been Submitted" } }) });
    renderScreen("VHVM12I"); await onScreen("VHVM12I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.[0]).toBe("DUBLIN TMZ"));
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.clear(field("Text1")); await userEvent.type(field("Text1"), "11-01-2026");
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText("The Reporty You Requested Has Been Submitted")).toBeInTheDocument();
    expect(mw.calls(`${VM}/reports/events/print`)[0].body).toMatchObject({ printer: "DUBLNHP1", dateFrom: "2026-11-01" });
  });
});

describe("Add Mods batch parameters (old VHVM13i), drawn as the old screen", () => {
  it("submits the MOD report parameters (VHVM13A) for the chosen printer", async () => {
    const mw = routes({ [`POST ${VM}/reports/car-events/print`]: () => ({ body: { message: "The Report You Requested Has Been Submitted" } }) });
    renderScreen("VHVM13I"); await onScreen("VHVM13I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.[0]).toBe("DUBLIN TMZ"));
    expect(field<HTMLSelectElement>("Drop-down_List2").selectedOptions[0].textContent).toBe("MOD");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "A1");
    await userEvent.type(field("Text7"), "m123");
    await userEvent.type(field("Text1"), "NEW DOORS");
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    await userEvent.click(button("Submit"));
    expect(await screen.findByText("The Report You Requested Has Been Submitted")).toBeInTheDocument();
    expect(mw.calls(`${VM}/reports/car-events/print`)[0].body).toMatchObject({ carType: "A1", eventType: "MOD", eventStatus: "OPEN", trackingRefNo: "M123",
      comments: "NEW DOORS", printer: "DUBLNHP1" });
  });

  it("are the pages of the old screens", () => {
    for (const code of ["VHNAR01I", "VHNAR02I", "VHVM02I", "VHVM03I", "VHVM06I", "VHVM08I", "VHVM10I", "VHVM11I", "VHVM12I", "VHVM13I", "VHVM19I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
