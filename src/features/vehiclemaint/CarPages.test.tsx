import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = {
  carTypes: ["", "B2", "C2"], addCarTypes: ["B2", "C2"], statuses: ["", "GO", "PM", "STOR"], previousStatuses: ["--", "GO", "PM"], homeYards: ["", "CY", "DY", "HY"],
  yesNo: ["", "Y", "N"], batteryLocations: ["CY", "DY", "HY", "RY"], lastPmLocations: ["", "CY"], whereIsCar: ["", "YRD"], locations: ["CY01", "HY02"],
  cameras: [{ code: "H", description: "HIGH DEF" }, { code: "L", description: "LOW DEF" }], orientations: { B2: ["A", "B"], C2: ["<", ">"] }, schedulePms: ["", "1", "2"],
  configStatuses: ["ACTIVE"], configTypes: ["CBTC"], addDefaults: { carType: "B2", vehStat: "GO", homeYrd: "RY", dateBatteryRepl: "2026-11-15", lastPmLoc: "CY" },
};
const base = { "GET /api/v1/vehicle-maintenance/cars/options": () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Add vehicle (old VHVM02I), drawn as the old screen", () => {
  it("opens with the old defaults and sends the bound fields; the car type's orientations fill Orient", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/vehicle-maintenance/cars": () => ({ body: { message: "The Vehicle Was Added" } }) });
    renderScreen("VHVM02I"); await onScreen("VHVM02I");
    await waitFor(() => expect(field("Text2")).toHaveValue("B2"));
    expect(field("Text3")).toHaveValue("GO");
    expect(field("Text23")).toHaveValue("11-15-2026");                   // the battery date as the old screen shows it
    await userEvent.type(field("Text1"), "1999");
    await userEvent.clear(field("Text2")); await userEvent.type(field("Text2"), "C2"); await userEvent.tab();
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").selectedOptions[0]?.textContent).toBe("<"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "2");    // LOW DEF
    await userEvent.click(button("Add"));
    expect(await screen.findByText("The Vehicle Was Added")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/cars")[0].body).toEqual({ carNo: "1999", carType: "C2", vehStat: "GO", homeYrd: "RY", dateBatteryRepl: "2026-11-15",
      vagenOrientation: "<", batteryReplLoc: "HY", cameraCd: "L" });
  });

  it("shows a refused add's old message", async () => {
    fakeMiddleware({ ...base, "POST /api/v1/vehicle-maintenance/cars": () => ({ status: 400, body: { detail: "You are missing values" } }) });
    renderScreen("VHVM02I"); await onScreen("VHVM02I");
    await waitFor(() => expect(field("Text2")).toHaveValue("B2"));
    await userEvent.click(button("Add"));
    expect(await screen.findByText("You are missing values")).toBeInTheDocument();
  });
});

describe("Update vehicle (old VHVM03I), drawn as the old screen", () => {
  it("Find Car fills the screen, locks what the group may not change, Update sends only the changes", async () => {
    const mw = fakeMiddleware({
      ...base,
      "GET /api/v1/vehicle-maintenance/cars/1101": () => ({ body: { fields: { carNo: "1101", vehStat: "GO", homeYrd: "CY", carType: "C2", cumHrs: 120, currLoc: "HY02", cameraCd: "H" },
        editable: ["homeYrd", "currLoc"] } }),
      "POST /api/v1/vehicle-maintenance/cars/1101/changes": () => ({ body: { message: "Your Car Has Been Updated" } }),
    });
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.click(button("Find Car"));
    await waitFor(() => expect(field("Text31")).toHaveValue("120"));
    expect(field<HTMLSelectElement>("Drop-down_List9")).toBeDisabled();
    expect(field<HTMLSelectElement>("Drop-down_List13").selectedOptions[0]?.textContent).toBe("HY02");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "DY");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Your Car Has Been Updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/cars/1101/changes")[0].body).toEqual({ homeYrd: "DY" });
    await waitFor(() => expect(field("Text1")).toHaveValue(""));      // the screen is cleared after the message
  });
});

describe("Incident status history (old VHVM06I), drawn as the old screen", () => {
  const entry = (timestamp: string, previousStatus: string, newStatus: string) => ({ incident: "29990010", timestamp, date: "2026-11-10", time: "10:15:00",
    previousStatus, newStatus, yard: "", subLocation: "", pseudoConsist: "", moveReason: "", homeYard: "CY", function: "VHVM06", action: "", userGroup: "BRIGHTCO",
    dateLastUpdated: "", terminalLastUpdated: "", timeLastUpdated: "" });
  const routes = {
    "GET /api/v1/auth/csrf": () => ({ status: 204 }),
    "GET /api/v1/vehicle-maintenance/status-history/options": () => ({ body: { yards: ["CY"], statuses: ["OPN", "WIP"], moveReasons: ["M1"] } }),
    "GET /api/v1/vehicle-maintenance/status-history/29990010": () => ({ body: [entry("TS1", "", "OPN"), entry("TS2", "OPN", "WIP")] }),
  };

  it("lists on leaving the incident number, changes a picked entry and deletes one", async () => {
    const mw = fakeMiddleware({ ...routes,
      "POST /api/v1/vehicle-maintenance/status-history/29990010/changes": () => ({ body: { message: "Updated", entries: [entry("TS1", "", "OPN")] } }),
      "POST /api/v1/vehicle-maintenance/status-history/29990010/delete": () => ({ body: { message: "DELETED", entries: [] } }) });
    renderScreen("VHVM06I"); await onScreen("VHVM06I");
    await userEvent.type(field("Text6"), "29990010"); await userEvent.tab();
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[1]?.[1]).toBe("TS2"));
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("TS2"));
    await waitFor(() => expect(field("Text8")).toHaveValue("TS2"));
    expect(field("Text9")).toHaveValue("11-10-2026");
    expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[1]?.[2]).toBe("11-10-2026");
    expect(button("Add")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "201");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/status-history/29990010/changes")[0].body).toMatchObject({ timestamp: "TS2", date: "2026-11-10", pseudoConsist: "201", newStatus: "WIP" });
    await userEvent.click(screen.getByText("TS1"));
    await userEvent.click(button("Delete"));
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-maintenance/status-history/29990010/delete")[0].body).toEqual({ timestamp: "TS1" }));
  });

  it("shows the old screen's checks", async () => {
    fakeMiddleware({ ...routes, "POST /api/v1/vehicle-maintenance/status-history/29990010": () => ({ status: 400, body: { detail: "You have entered an Invalid date" } }) });
    renderScreen("VHVM06I"); await onScreen("VHVM06I");
    await userEvent.type(field("Text6"), "29990010"); await userEvent.tab();
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")).toHaveLength(2));
    await userEvent.click(button("Add"));
    expect(await screen.findByText("You have entered an Invalid date")).toBeInTheDocument();
  });

  it("are the pages of the old screens", () => {
    for (const code of ["VHVM02I", "VHVM03I", "VHVM06I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
