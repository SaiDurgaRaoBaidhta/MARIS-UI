/* Vehicle status (VHSV01I/02I), vehicle history (VHSV04I/05I) and the car inquiry (VHSV07I/06I), drawn as the old screens. */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { CSRF, off, press, PRINTERS } from "./testkit";

const OPTIONS = { reports: ["Open/Repaired Incidents", "Open/Deferred Incidents"], deferredItems: ["A", "B", "C", "ALL"], fromDate: "2026-09-18", toDate: "2026-11-17", printers: PRINTERS };
const CAR = { car: "1101", status: "NO GO", location: "CY01", homeYard: "CY", ato: "Y", mtbi: 7, warranty: "N", currentPm: "P1", nextPm: "P2", hoursFromLastPm: 40,
  timesWashed: 3, washOverdueDays: 2, camera: "C", cumulativeHours: 999, lastWash: "11-01-2026", softwareMarked: true };
const INC = (no: string) => ({ incident: no, date: "2026-10-02", time: "10:15", symptom: "B12", location: "CY01", direction: "N", status: "OPN", hours: 5, deferredPriority: "A",
  consist: "201", dash: 1, dateInServiceRev: "2026-10-02", dateInService: "10-02-2026", timeInService: "10:00", pmTeam: "T" });
const V = "/api/v1/vehicle-queries";

describe("Vehicle status (old VHSV01I / VHSV02I)", () => {
  it("opens with VHSV011's dates; Deferred Items only for Open/Deferred; Display opens the report, Prv / Nxt step through the incidents", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${V}/vehicle-status/options`]: () => ({ body: OPTIONS }),
      [`GET ${V}/vehicle-status`]: () => ({ body: { title: "VHSV02 - Vehicle Status", car: CAR, incidents: [INC("29990010"), INC("29990011")] } }),
      [`GET ${V}/vehicle-status/incidents/29990010/narrative`]: () => ({ body: ["DOOR"] }),
      [`GET ${V}/vehicle-status/incidents/29990011/narrative`]: () => ({ body: ["BRAKE"] }),
      [`GET ${V}/vehicle-status/consist`]: () => ({ body: { consist: "201-1", cars: ["1101", "1102"] } }) });
    renderScreen("VHSV01I"); await onScreen("VHSV01I");
    await waitFor(() => expect(field("txtFromdate")).toHaveValue("09-18-2026"));
    expect(field<HTMLSelectElement>("cmbDefitems")).toBeDisabled();
    await userEvent.click(screen.getAllByRole("radio")[1]);
    expect(field<HTMLSelectElement>("cmbDefitems")).not.toBeDisabled();
    await userEvent.selectOptions(field<HTMLSelectElement>("cmbDefitems"), "4");
    await userEvent.type(field("txtCarno"), "1101");
    await press("pbtDisplay");
    await onScreen("VHSV02I");
    expect(Object.fromEntries(mw.calls(`${V}/vehicle-status`)[0].query)).toMatchObject({ report: "2", car: "1101", fromDate: "2026-09-18", toDate: "2026-11-17", deferredItems: "ALL" });
    expect(rowsOf("cntIncdreprdet")[0]?.[1]).toBe("10-02-2026");
    expect(field("txtCarNo")).toHaveValue("$1101");
    await waitFor(() => expect(rowsOf("cntIncdNarr")[0]?.[0]).toBe("DOOR"));
    expect(rowsOf("cntIncdreprdet")).toHaveLength(2);
    expect(off("pbtPrv")).toBe(true);
    await press("pbtNxt");
    await waitFor(() => expect(rowsOf("cntIncdNarr")[0]?.[0]).toBe("BRAKE"));
    expect(off("pbtUpdate3")).toBe(true);
    await press("pbtReturn");
    await onScreen("VHSV01I");
    expect(field("txtCarno")).toHaveValue("1101");                                     // the criteria kept while the report was open
    await press("pbtReturn");
  });

  it("Print (VHSV012) needs a printer", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${V}/vehicle-status/options`]: () => ({ body: OPTIONS }), [`POST ${V}/vehicle-status/print`]: () => ({ body: { message: "OK" } }) });
    renderScreen("VHSV01I"); await onScreen("VHSV01I");
    expect(off("pbtHardcopy")).toBe(true);
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls(`${V}/vehicle-status/print`)[0]?.body).toMatchObject({ report: 1, printer: "DUBLNHP1", fromDate: "2026-09-18" }));
  });
});

describe("Vehicle history (old VHSV04I / VHSV05I)", () => {
  it("Display opens the report with the incident's narrative (VHSV05F), its repairs (VHSV05C) and the repair's details (VHSV05D)", async () => {
    fakeMiddleware({ ...CSRF, [`GET ${V}/vehicle-status/options`]: () => ({ body: OPTIONS }),
      [`GET ${V}/vehicle-history`]: () => ({ body: { title: "VHSV05I - History", car: CAR, incidents: [INC("29990010")] } }),
      [`GET ${V}/vehicle-history/incidents/29990010/narrative`]: () => ({ body: ["DOOR"] }),
      [`GET ${V}/vehicle-history/incidents/29990010/repairs`]: () => ({ body: [{ document: 1, system: "DR", subSystem: "01", disposition: "R", serialOn: "S1", serialOff: "S0", partControl: "P" }] }),
      [`GET ${V}/vehicle-history/incidents/29990010/repairs/1`]: () => ({ body: { narrative: ["FIXED"], components: [{ document: 1, component: "C1", serialOff: "X", disposition: "R", fault: "F" }] } }) });
    renderScreen("VHSV04I"); await onScreen("VHSV04I");
    await waitFor(() => expect(field("txtFromdate")).toHaveValue("09-18-2026"));
    await press("pbtDisplay");
    await onScreen("VHSV05I");
    await waitFor(() => expect(rowsOf("cntReprNarr")[0]?.[0]).toBe("FIXED"));
    expect(rowsOf("cntIncdNarr")[0][0]).toBe("DOOR");
    expect(field("txtSystemsub")).toHaveValue("DR/01");
    expect(rowsOf("cntCmpntDetails")[0]).toEqual(["1", "C1", "X", "R", "F"]);
    expect(field("txtIncdNo")).toHaveValue("29990010");
  });
});

describe("Car inquiry (old VHSV07I / VHSV06I)", () => {
  it("Display opens VHSV06I with the car, the move reason, the incident with its consist and its repairs", async () => {
    const mw = fakeMiddleware({ ...CSRF,
      [`GET ${V}/car-inquiry/1101`]: () => ({ body: { title: "VHSV06I - Inquiry", incidents: [INC("29990010")], moveReason: { subLocation: "S1", code: "MR", description: "MOVED" },
        car: { car: "1101", carShown: "$1101", status: "GO", location: "CY01", homeYard: "CY", ato: "Y", mtbi: 7, warranty: "N", hoursFromLastPm: 4, cumulativeHours: 99 } } }),
      [`GET ${V}/car-inquiry/incidents/29990010`]: () => ({ body: { narrative: ["DOOR"], consist: "201-1", cars: ["1101", "1102"] } }),
      [`GET ${V}/car-inquiry/incidents/29990010/repairs`]: () => ({ body: [] }) });
    renderScreen("VHSV07I"); await onScreen("VHSV07I");
    await userEvent.type(field("Text1"), "1101");
    await press("Push_Button1");
    await onScreen("VHSV06I");
    expect(mw.calls(`${V}/car-inquiry/1101`)).toHaveLength(1);
    expect(field("txtCarno1")).toHaveValue("$1101");
    expect(field("txt_MoveReason_Des")).toHaveValue("MOVED");
    await waitFor(() => expect(field("txt_ConAndDash")).toHaveValue("201-1"));
    expect(field("txt_Car2")).toHaveValue("1102");
    expect(rowsOf("cntIncdNarr")[0][0]).toBe("DOOR");
    await press("btn_Return");
    await onScreen("VHSV07I");
    expect(field("Text1")).toHaveValue("");
  });
});
