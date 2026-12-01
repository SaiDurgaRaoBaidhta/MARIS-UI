/* Consist tracking (VHST05I/02I/04I, VHST01I/03I), consist log (VHCL01I/02I) and daily status (VHDVS1I..4I), drawn as the old screens. */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { CSRF, off, press, PRINTERS } from "./testkit";

const T = "/api/v1/vehicle-queries/consist-tracking";
const car = (n: string, extra = {}) => ({ car: n, leftMark: "<", rightMark: "", homeYard: "CY", status: "GO", alert: false, usable: false, warning: false, ...extra });
const train = (con: string) => ({ consist: con, origin: "Concord", dateInService: "2026-11-17", timeInService: "05:00", mark: "", orderLocation: "A10", orientation: "N", warning: false,
  cars: [car("1101", { alert: true }), car("1102")] });

describe("Consist tracking (old VHST05I / VHST02I / VHST04I / VHST01I / VHST03I)", () => {
  it("Summary List opens VHST02I four consists a page, cars with their marks and colours", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${T}/options`]: () => ({ body: { reports: ["Summary List", "Car Details"], printers: PRINTERS } }),
      [`GET ${T}/status-trains`]: () => ({ body: { from: "001", to: "999", trains: ["201", "202", "203", "204", "205"].map(train) } }) });
    renderScreen("VHST05I"); await onScreen("VHST05I");
    await userEvent.type(field("txtFromdate"), "001");
    await press("pbtDisplay");
    await onScreen("VHST02I");
    expect(Object.fromEntries(mw.calls(`${T}/status-trains`)[0].query)).toEqual({ from: "001", to: "" });
    expect(field("Text3")).toHaveValue("201");
    expect(field("Text33")).toHaveValue("204");
    expect(field("Text7")).toHaveValue("<1101");
    expect(field("Text7").style.color).not.toBe("");
    expect(field("Text17")).toHaveValue("CY");
    expect(field("Text28")).toHaveValue("2");
    expect(off("Push_Button2")).toBe(true);
    await press("Push_Button4");
    expect(field("Text3")).toHaveValue("205");
    expect(field("Text31")).toHaveValue("");
  });

  it("Car Details opens VHST04I with PM, wash and clean per car", async () => {
    fakeMiddleware({ ...CSRF, [`GET ${T}/options`]: () => ({ body: { reports: ["Summary List", "Car Details"], printers: PRINTERS } }),
      [`GET ${T}/car-details`]: () => ({ body: { from: "001", to: "999", trains: [{ consist: "201", origin: "Concord", dateInService: "11-17-2026", timeInService: "05:00",
        cars: [{ car: "1101", homeYard: "CY", pm: "00120", washDays: 3, clean: "**" }] }] } }) });
    renderScreen("VHST05I"); await onScreen("VHST05I");
    await userEvent.click(screen.getAllByRole("radio")[1]);
    await press("pbtDisplay");
    await onScreen("VHST04I");
    expect(field("Text7")).toHaveValue("1101");
    expect(field("Text711")).toHaveValue("00120");
    expect(field("Text1711")).toHaveValue("3");
    expect(field("Text172")).toHaveValue("**");
  });

  it("the symptom criteria (VHST01I) open VHST03I; Print (VHST011) needs a printer", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${T}/options`]: () => ({ body: { reports: [], printers: PRINTERS } }),
      [`GET ${T}/symptoms`]: () => ({ body: { consist: "201", symptom: "B12", dateFrom: "", dateTo: "", trains: [{ consist: "201", origin: "Concord", dateInService: "11-17-2026",
        timeInService: "05:00", mark: "", cars: [{ car: "1101", leftMark: "", rightMark: ">", software: true, symptomCount: 2, homeYard: "CY", alert: false, usable: true }] }] } }),
      [`POST ${T}/symptoms/print`]: () => ({ body: { message: "OK" } }) });
    renderScreen("VHST01I"); await onScreen("VHST01I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.type(field("Text2"), "B12");
    expect(off("pbtHardcopy")).toBe(true);
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls(`${T}/symptoms/print`)[0]?.body).toEqual({ consist: "201", symptom: "B12", printer: "DUBLNHP1" }));
    await press("pbtDisplay");
    await onScreen("VHST03I");
    expect(field("GRCar1")).toHaveValue("$1101>");
    expect(field("HY1")).toHaveValue("2");
    expect(field("HomeYard1")).toHaveValue("CY");
  });
});

describe("Consist log (old VHCL01I / VHCL02I)", () => {
  it("opens with the revenue date; Display opens the list four consists a page", async () => {
    const C = "/api/v1/vehicle-queries/consist-log";
    const consist = (n: string) => ({ consist: n, origin: "CY", outOfServiceLocation: "DY", timeIn: "05:00", timeOut: "09:00", runTime: "4:00", swap: "", split: "",
      washed: "Y", carCount: 2, warning: false, cars: [{ car: "1101", shown: "1101", homeYard: "CY", warning: true }] });
    const mw = fakeMiddleware({ ...CSRF, [`GET ${C}/options`]: () => ({ body: { revenueDate: "2026-11-17", printers: [{ name: "DUBLIN TMZ", vtamName: "DUBLNHP1" }] } }),
      [`GET ${C}`]: () => ({ body: { criteria: { from: "001", to: "999", revenueDate: "11-17-2026", revenueDateDb2: "2026-11-17" }, consists: [consist("201"), consist("202")],
        consistCount: 2, carCount: 4, pages: 1, message: "" } }) });
    renderScreen("VHCL01I"); await onScreen("VHCL01I");
    await waitFor(() => expect(field("Text2")).toHaveValue("11-17-2026"));
    await press("pbtDisplay");
    await onScreen("VHCL02I");
    expect(Object.fromEntries(mw.calls(C)[0].query)).toEqual({ from: "", to: "", revenueDate: "2026-11-17" });
    expect(field("Consist1")).toHaveValue("201");
    expect(field("Consist2")).toHaveValue("202");
    expect(field("CarNo1_1")).toHaveValue("1101");
    expect(field("txt_countOfConsists")).toHaveValue("2");
  });
});

describe("Daily vehicle status (old VHDVS1I .. VHDVS4I)", () => {
  const table = (screen: string) => ({ screen, title: "", columns: [{ field: "label", heading: "" }, { field: "a", heading: "A" }], rows: [{ label: screen, a: 3 }] });
  it("loads the report (VHDVS01) and pages through VHDVS2I / VHDVS3I; Print opens VHDVS4I (VHDVS04)", async () => {
    const D = "/api/v1/vehicle-queries/daily-status";
    const mw = fakeMiddleware({ ...CSRF,
      [`GET ${D}`]: () => ({ body: { revenueDate: "11-17-2026", validAsOf: "05:00", gains: { concord: 1, dalyCity: 2, hayward: 3, richmond: 4, total: 10 },
        tables: [table("VHDVS1I"), table("VHDVS1I"), table("VHDVS2I"), table("VHDVS2I"), table("VHDVS3I")] } }),
      [`GET ${D}/printers`]: () => ({ body: [{ name: "DUBLIN TMZ", vtamName: "DUBLNHP1" }] }),
      [`POST ${D}/print`]: () => ({ body: { message: "OK" } }) });
    renderScreen("VHDVS1I"); await onScreen("VHDVS1I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.slice(0, 2)).toEqual(["VHDVS1I", "3"]));
    expect(field("Text2")).toHaveValue("11-17-2026");
    await press("Push_Button4");
    await onScreen("VHDVS2I");
    expect(field("Text3")).toHaveValue("10");
    await press("Push_Button4");
    await onScreen("VHDVS3I");
    expect(rowsOf("Container_Details1")[0].slice(0, 2)).toEqual(["VHDVS3I", "3"]);
    await press("Push_Button3");
    await onScreen("VHDVS2I");
    await press("Push_Button3");
    await onScreen("VHDVS1I");
    expect(mw.calls(D)).toHaveLength(1);                                  // back from the next pages: the report is kept
    await press("Push_Button1");
    await onScreen("VHDVS4I");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls(`${D}/print`)[0]?.body).toEqual({ revenueDate: "2026-11-17", printer: "DUBLNHP1" }));
  });
});
