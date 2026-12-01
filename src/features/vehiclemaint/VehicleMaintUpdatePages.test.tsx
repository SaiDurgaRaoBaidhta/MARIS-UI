import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const VM = "/api/v1/vehicle-maintenance";
const CAR = { car: "1101", location: "HY01", cumulativeHours: 51234, hoursToNextPm: 40, hoursFromLastPm: 210, whereIsCar: "YRD" };
const COLUMNS = [{ heading: "Con No", field: "conNo" }, { heading: "Con Stat", field: "conStat" }, { heading: "Rev Date", field: "dateInsrvRev" }];
const ROWS = [
  { conNo: "201", conStat: "SRV", dashNo: 1, dateInsrv: "2026-11-10", timeInsrv: "05.00.00", dateInsrvRev: "2026-11-09", dateInsrvIcs: "", timeInsrvIcs: "", noCarsInd: "N", dateOutsrv: "" },
  { conNo: "202", conStat: "CON", dashNo: 2, dateInsrv: "2026-11-10", timeInsrv: "06.00.00", dateInsrvRev: "2026-11-10", dateInsrvIcs: "", timeInsrvIcs: "", noCarsInd: "", dateOutsrv: "" },
];
const STATUSES = ["CAR", "CON", "SRV", "SWP", "OUT"];
const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Test hours update (old VHVM08I), drawn as the old screen", () => {
  it("finds the car (VHVM1A5), shows the hours after the test and updates them (VHVM8A1)", async () => {
    const mw = fakeMiddleware({ ...csrf,
      [`GET ${VM}/car-hours/1101`]: () => ({ body: CAR }),
      [`POST ${VM}/car-hours/1101/test-hours`]: () => ({ body: { message: "The Vehicle Hours Have Been Updated", hours: CAR } }),
    });
    renderScreen("VHVM08I"); await onScreen("VHVM08I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.click(button("Search"));
    await waitFor(() => expect(field("Text4")).toHaveValue("51234"));
    expect(field("Text3")).toHaveValue("HY01");
    await userEvent.type(field("Text2"), "25");
    expect(field("Text8")).toHaveValue("15");
    expect(field("Text9")).toHaveValue("235");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("The Vehicle Hours Have Been Updated")).toBeInTheDocument();
    expect(mw.calls(`${VM}/car-hours/1101/test-hours`)[0].body).toEqual({ testHours: "25" });
  });

  it("says when the car is not found", async () => {
    fakeMiddleware({ [`GET ${VM}/car-hours/9999`]: () => ({ status: 400, body: { detail: "Car Number Not Found" } }) });
    renderScreen("VHVM08I"); await onScreen("VHVM08I");
    await userEvent.type(field("Text1"), "9999");
    await userEvent.click(button("Search"));
    expect(await screen.findByText("Car Number Not Found")).toBeInTheDocument();
  });
});

describe("Consist table maintenance (old VHVM10I), drawn as the old screen", () => {
  it("retrieves the consists (VHVM10A) and updates the selected one (VHVM10C); OUT takes the revenue date", async () => {
    const mw = fakeMiddleware({ ...csrf,
      [`GET ${VM}/consist-status/options`]: () => ({ body: { statuses: STATUSES, columns: COLUMNS } }),
      [`GET ${VM}/consist-status`]: () => ({ body: { rows: ROWS, message: "" } }),
      [`POST ${VM}/consist-status/update`]: () => ({ body: { message: "The data record has been successfully Updated" } }),
    });
    renderScreen("VHVM10I"); await onScreen("VHVM10I");
    await userEvent.type(field("Text5"), "201");
    await userEvent.type(field("Text6"), "202");
    await userEvent.click(button("Retrieve"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[0]?.slice(0, 3)).toEqual(["201", "SRV", "2026-11-09"]));
    expect(mw.calls(`${VM}/consist-status`)[0].query.get("from")).toBe("201");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("201"));
    expect(field("Text7")).toHaveValue("201");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "5");   // OUT
    expect(field("Text4")).toHaveValue("2026-11-09");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("The data record has been successfully Updated")).toBeInTheDocument();
    expect(mw.calls(`${VM}/consist-status/update`)[0].body).toMatchObject({ conNo: "201", status: "OUT", dateInsrvRev: "2026-11-09", dateOutsrv: "2026-11-09", noCarsInd: "N" });
  });
});

describe("Consist history table maintenance (old VHVM19I), drawn as the old screen", () => {
  it("proposes the revenue date, retrieves the history and updates the selected consist", async () => {
    const mw = fakeMiddleware({ ...csrf,
      [`GET ${VM}/consist-history/options`]: () => ({ body: { revDate: "11-13-2026", statuses: STATUSES, columns: COLUMNS } }),
      [`GET ${VM}/consist-history`]: () => ({ body: { rows: ROWS, message: "" } }),
      [`POST ${VM}/consist-history/update`]: () => ({ body: { message: "The Consist History Record was Updated" } }),
    });
    renderScreen("VHVM19I"); await onScreen("VHVM19I");
    await waitFor(() => expect(field("Text11")).toHaveValue("11-13-2026"));
    await userEvent.type(field("Text5"), "201");
    await userEvent.click(button("Retrieve"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")).toHaveLength(2));
    expect(mw.calls(`${VM}/consist-history`)[0].query.get("revDate")).toBe("11-13-2026");
    await userEvent.click(screen.getByText("202"));
    await userEvent.type(field("Text10"), "Y");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("The Consist History Record was Updated")).toBeInTheDocument();
    expect(mw.calls(`${VM}/consist-history/update`)[0].body).toMatchObject({ conNo: "202", dashNo: 2, dateInsrv: "2026-11-10", timeInsrv: "06.00.00", noCarsInd: "Y" });
  });
});
