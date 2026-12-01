import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = { revenueDate: "2026-11-12", fromDate: "2026-01-01",
  reports: ["HPR", "HPM", "PMR", "HPD", "HNP"], homeYards: ["ALL", "CY", "DY", "HY", "RY"], locations: ["ALL", "CY", "DY", "HY", "RY"], pmTypes: ["ALL", "1", "2", "A"],
  printers: [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }] };
const report = (extra: object) => ({ body: { report: "X", name: "X", revenueDate: "2026-11-12", fromDate: "2026-01-01", count: 1, cars: [], ...extra } });
const routes = (extra = {}) => fakeMiddleware({ "GET /api/v1/preventive-maintenance/options": () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...extra });
const radio = (set: string, i: number) => document.querySelectorAll<HTMLInputElement>(`.frame input[name="radio:${set}"]`)[i - 1];

describe("Preventive maintenance reports (old VHHPM1I and its five report windows), drawn as the old screens", () => {
  it("Display opens the chosen report's window (VHHPR1I) for the home yard and lists its cars in the old columns", async () => {
    const mw = routes({ "GET /api/v1/preventive-maintenance/reports/hours-by-yard": () => report({ cars: [{ car: "1101", status: "GO", location: "", homeYard: "CY",
      hoursSinceLastPm: 120, nextPm: "2", trainIncident: "TI" }] }) });
    renderScreen("VHHPM1I"); await onScreen("VHHPM1I");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "CY");
    await userEvent.click(button("Display"));
    await onScreen("VHHPR1I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]).toEqual(["1101", "GO", "TI", "", "120", "2", "CY"]));
    expect(field("Text1")).toHaveValue("Concord");
    expect(field("Text2")).toHaveValue("01-01-2026");
    expect(field("Text3")).toHaveValue("11-12-2026");
    expect(Object.fromEntries(mw.calls("/api/v1/preventive-maintenance/reports/hours-by-yard")[0].query)).toMatchObject({ homeYard: "CY" });
    await userEvent.click(button("Return"));
    await onScreen("VHHPM1I");
  });

  it("report 5 asks for a current location instead of a home yard (VHHPMIS-SELECT) and opens VHHPD2I", async () => {
    const mw = routes({ "GET /api/v1/preventive-maintenance/reports/hours-to-next": () => report({ cars: [{ car: "1101", status: "GO", location: "HY", homeYard: "CY",
      hoursToNextPm: 12, nextPm: "3", due: "ODue" }] }) });
    renderScreen("VHHPM1I"); await onScreen("VHHPM1I");
    await userEvent.click(radio("Radio_Button_Set1", 5));
    expect(field("Drop-down_List1")).not.toBeVisible();
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List11"), "HY");
    await userEvent.click(button("Display"));
    await onScreen("VHHPD2I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]).toEqual(["ODue", "1101", "GO", "HY", "12", "3", "CY"]));
    expect(field("Text11")).toHaveValue("Hayward");
    expect(Object.fromEntries(mw.calls("/api/v1/preventive-maintenance/reports/hours-to-next")[0].query)).toMatchObject({ location: "HY" });
  });

  it("report 2 (VHHPM2I) shows the MTBI totals per shop", async () => {
    routes({ "GET /api/v1/preventive-maintenance/reports/mtbi": () => report({ mtbi: [{ shop: "CY", hours: 1000, incidents: 4, cars: 2, average: 250 }] }) });
    renderScreen("VHHPM1I"); await onScreen("VHHPM1I");
    await userEvent.click(radio("Radio_Button_Set1", 2));
    await userEvent.click(button("Display"));
    await onScreen("VHHPM2I");
    await waitFor(() => expect(rowsOf("Container_Details2")[0]).toEqual(["CY", "1000", "4", "250", "2"]));
  });

  it("shows a refused report's message", async () => {
    routes({ "GET /api/v1/preventive-maintenance/reports/hours-by-yard": () => ({ status: 400, body: { detail: "You Must Enter a Home Yard or ALL" } }) });
    renderScreen("VHHPM1I"); await onScreen("VHHPM1I");
    await userEvent.click(radio("Radio_Button_Set1", 1));
    await userEvent.click(button("Display"));
    expect(await screen.findByText("You Must Enter a Home Yard or ALL")).toBeInTheDocument();
  });

  it("Hard Copy needs a printer (which turns Display off) and submits the report (VHHPM01)", async () => {
    const mw = routes({ "POST /api/v1/preventive-maintenance/reports/hours-descending/print": () => ({ body: { message: "The report is submited" } }) });
    renderScreen("VHHPM1I"); await onScreen("VHHPM1I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.[0]).toBe("DUBLIN TMZ"));
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(radio("Radio_Button_Set1", 4));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "ALL");
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    expect(button("Display")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText("The report is submited")).toBeInTheDocument();
    expect(mw.calls("/api/v1/preventive-maintenance/reports/hours-descending/print")[0].body).toMatchObject({ printer: "DUBLNHP1", homeYard: "ALL" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHHPM1I", "VHHPR1I", "VHHPM2I", "VHPMR1I", "VHHPD1I", "VHHPD2I", "VHPMS01I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

describe("PM scheduling (old VHPMS01I), drawn as the old screen", () => {
  const OPTS = { options: [{ option: 1, label: "Schedule PM", button: "Schedule" }, { option: 2, label: "ReSchedule PM", button: "Reschedule" }], pmTypes: ["1", "2", "A"] };
  it("schedules a PM: the option sets the button's caption, the PM type is described on leaving it", async () => {
    const mw = routes({ "GET /api/v1/preventive-maintenance/schedule/options": () => ({ body: OPTS }),
      "GET /api/v1/preventive-maintenance/schedule/description": () => ({ body: { pmType: "2", description: "PM 2" } }),
      "POST /api/v1/preventive-maintenance/schedule": () => ({ body: { message: "PM has been Rescheduled - Incident 123 updated", incident: "123" } }) });
    renderScreen("VHPMS01I"); await onScreen("VHPMS01I");
    await userEvent.click(radio("gpbPMOption", 2));
    expect(button("Reschedule")).toBeInTheDocument();
    await userEvent.type(field("txtCarNo"), "1101");
    await userEvent.type(field("txtPMType"), "2");
    await userEvent.tab();
    await waitFor(() => expect(mw.calls("/api/v1/preventive-maintenance/schedule/description")).toHaveLength(1));
    await userEvent.click(button("Reschedule"));
    expect(await screen.findByText("PM has been Rescheduled - Incident 123 updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/preventive-maintenance/schedule")[0].body).toEqual({ car: "1101", pmType: "2", option: 2 });
  });
});
