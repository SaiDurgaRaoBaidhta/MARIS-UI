import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = { printers: [{ description: "DUBLIN", vtam: "DUBLNHP1" }], yards: [{ code: "CY", description: "Concord Yard" }, { code: "HY", description: "Hayward Yard" }],
  from: "2026-11-01", to: "2026-11-12", warnings: [] };
const SHOP = { yard: "HY", shop: "HAYWARD SHOP", runTime: "10:15", totalCars: 2, grandTotal: 3, averageDays: 1, averageHours: 4,
  cars: [{ track: "SHOP", position: 1, car: "1101", leftEnd: "<", rightEnd: "", status: "BO", incident: true, dateIn: "2026-11-14", timeIn: "08:00", reason: "BRAKES",
    elapsedDays: 1, elapsedHours: 4 }],
  outOfYard: { cars: [{ origin: "YARD", track: "T-24", position: 2, car: "2001", leftEnd: "", rightEnd: ">", status: "GO", incident: false, dateIn: "2026-11-15",
    timeIn: "07:00", reason: "", elapsedDays: 0, elapsedHours: 3, elapsedMinutes: 5 }], totalCars: 1 } };
const routes = (extra = {}) => fakeMiddleware({ "GET /api/v1/yard-queries/report-options": () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...extra });
// a widget the page hides keeps its place (visibility: hidden), or the layout captured it hidden (display: none)
const visible = (name: string) => { const e = document.querySelector<HTMLElement>(`.frame [data-w="${name}"], .frame [name="${name}"]`);
  return !!e && e.style.display !== "none" && e.style.visibility !== "hidden"; };

describe("yard reports criteria (old VHYT27I) and the report windows it opens, drawn as the old screens", () => {
  it("lists the printers, proposes MARIS's dates and the passed yard; the report decides the groups and Display", async () => {
    routes();
    renderScreen("VHYT27I?whichReport=SHOPSTAT&yrdTrkgYrd=HY"); await onScreen("VHYT27I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]).toEqual(["DUBLIN", "DUBLNHP1"]));
    expect(field<HTMLSelectElement>("Drop-down_List1").selectedOptions[0].text).toBe("HY - Hayward Yard");
    expect(visible("Text1")).toBe(false);                                                // the shop status report has no dates
    expect(button("Display")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");                 // until a printer is picked
  });

  it("Hard Copy submits the report on the picked printer and tells the old message", async () => {
    const mw = routes({ "POST /api/v1/yard-queries/reports/print": () => ({ body: { message: "The Report You Requested Has Been Submitted" } }) });
    renderScreen("VHYT27I?whichReport=CAR-HIST&yrdTrkgYrd=CY"); await onScreen("VHYT27I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-01-2026"));
    expect(visible("Text11")).toBe(true);                                                 // the car range shows for car history
    await userEvent.type(field("Text11"), "1101");
    await userEvent.click(screen.getByText("DUBLIN"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText("The Report You Requested Has Been Submitted")).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-queries/reports/print")[0].body).toMatchObject({ report: "CAR-HIST", yard: "CY", printer: "DUBLNHP1", from: "2026-11-01",
      to: "2026-11-12", fromCar: "1101" });
  });

  it("Display opens the shop status window (VHYT25I) for the yard; Return goes back", async () => {
    const mw = routes({ "GET /api/v1/yard-queries/shop-status/HY": () => ({ body: SHOP }) });
    renderScreen("VHYT27I?whichReport=SHOPSTAT&yrdTrkgYrd=HY"); await onScreen("VHYT27I");
    await waitFor(() => expect(rowsOf("Container_Details1")).toHaveLength(1));
    await userEvent.click(button("Display"));
    await onScreen("VHYT25I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA")[0]).toEqual(["SHOP", "1", "<1101 ", "BO TI", "2026-11-14", "08:00", "1-Days 4-Hrs", "BRAKES"]));
    expect(field("Text1")).toHaveValue("HAYWARD SHOP");
    expect(field("Text4")).toHaveValue("2");
    expect(field("Text5")).toHaveValue("1-Days 4-Hrs");
    expect(field("Text7")).toHaveValue("3");
    expect(rowsOf("VAGen_Container_Details_DATA1")[0][7]).toBe("0-Day 3-Hrs 5-Min");
    expect(mw.calls("/api/v1/yard-queries/shop-status/HY")).toHaveLength(1);
    await userEvent.click(button("Return"));
    await onScreen("VHYT27I");
  });

  it("Display of car history opens VHYT29I with the dates and car range", async () => {
    const mw = routes({ "GET /api/v1/yard-queries/car-history": () => ({ body: { yard: "CY", from: "2026-11-01", to: "2026-11-12", maxRowsReached: true,
      rows: [{ car: "1101", track: "T-3", position: 2, status: "GO", orientation: "<", dateMoved: "2026-11-02", timeMoved: "09:00", previousTrack: "T-1",
        previousPosition: 1, reason: "", reasonCode: "" }] } }) });
    renderScreen("VHYT27I?whichReport=CAR-HIST&yrdTrkgYrd=CY"); await onScreen("VHYT27I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-01-2026"));
    await userEvent.type(field("Text11"), "1101");
    await userEvent.click(button("Display"));
    await onScreen("VHYT29I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]).toEqual(["1101", "2026-11-02", "09:00", "T-1", "1", "T-3", "2", "GO", "<", ""]));
    expect(Object.fromEntries(mw.calls("/api/v1/yard-queries/car-history")[0].query)).toMatchObject({ yard: "CY", from: "2026-11-01", to: "2026-11-12", fromCar: "1101" });
    expect(field("Text1")).toHaveValue("11-01-2026");
    expect(field("Text6")).toHaveValue("CAR RANGE: 1101 TO 1101");
    expect(visible("Label7")).toBe(true);                                                 // the 324-row limit was reached
  });

  it("Display of the out of service summary opens VHYT32I with the summary in place of the detail", async () => {
    const mw = routes({ "GET /api/v1/yard-queries/out-of-service": () => ({ body: { heading: "REASON OUT OF SERVICE - SUMMARY", shop: "CONCORD YARD", from: "11-01-2026",
      to: "11-12-2026", runTime: "", daysCaption: "", timeCaption: "", detailGroups: [], detail: { headings: [], rows: [] }, summaryNote: "Sorted",
      summary: { headings: ["Reason"], rows: [["BR", "BRAKES", "3", "12", "4"]] } } }) });
    renderScreen("VHYT27I?whichReport=OOSSUM&yrdTrkgYrd=CY"); await onScreen("VHYT27I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-01-2026"));
    await userEvent.click(button("Display"));
    await onScreen("VHYT32I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]).toEqual(["BR", "BRAKES", "3", "12", "4"]));
    expect(mw.calls("/api/v1/yard-queries/out-of-service")[0].query.get("summary")).toBe("true");
    expect(field("Text2")).toHaveValue("REASON OUT OF SERVICE - SUMMARY");
    expect(visible("VAGen_Container_Details_DATA")).toBe(false);
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHYT27I", "VHYT25I", "VHYT26I", "VHYT29I", "VHYT32I", "VHYT33I", "VHYT34I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
