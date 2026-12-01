import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { CSRF, off, press, PRINTERS } from "./testkit";

const V = "/api/v1/vehicle-queries";

describe("Consist orientation (old VHCO01I)", () => {
  it("opens with the revenue dates and prints (VHCO011) on the chosen printer", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${V}/consist-orientation/options`]: () => ({ body: { title: "", fromDate: "2026-11-16", toDate: "2026-11-17", all: "ALL", printers: PRINTERS } }),
      [`POST ${V}/consist-orientation/print`]: () => ({ body: { message: "OK" } }) });
    renderScreen("VHCO01I"); await onScreen("VHCO01I");
    await waitFor(() => expect(field("Text2")).toHaveValue("11-16-2026"));
    await userEvent.type(field("txtFromdate"), "201");
    expect(off("pbtHardcopy")).toBe(true);
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls(`${V}/consist-orientation/print`)[0]?.body).toEqual({ from: "201", to: "", fromDate: "2026-11-16", toDate: "2026-11-17", printer: "DUBLNHP1" }));
  });
});

describe("D & C sheet (old VHDC01I)", () => {
  it("OK prints the car's sheet on the chosen printer and clears", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${V}/dnc-sheet/options`]: () => ({ body: { title: "", yes: "Y", no: "N", printers: [{ location: "DUBLIN TMZ", vtam: "DUBLNHP1" }] } }),
      [`POST ${V}/dnc-sheet/print`]: () => ({ body: { message: "PRINTING" } }) });
    renderScreen("VHDC01I"); await onScreen("VHDC01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("N"));
    await userEvent.type(field("Text2"), "1101");
    await userEvent.type(field("Text3"), "29990010");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("Push_Button1");
    await waitFor(() => expect(mw.calls(`${V}/dnc-sheet/print`)[0]?.body).toEqual({ blankForm: "N", car: "1101", incident: "29990010", printer: "DUBLNHP1" }));
    expect(await screen.findByText("PRINTING")).toBeInTheDocument();
  });
});

describe("SCRAM (old VHSCM1I)", () => {
  it("List Details shows a home yard at a time with its totals", async () => {
    const yard = (h: string) => ({ homeYard: h, rows: [{ homeYard: h, cells: [1, 2, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }], totals: [{ scheduled: 1, actual: 2, difference: -1 }], message: null });
    const mw = fakeMiddleware({ ...CSRF, [`GET ${V}/scram/options`]: () => ({ body: { title: "", day: "MO", time: "AM", days: [], times: [], homeYards: [], homeYardHeading: "", groups: [], columns: [] } }),
      [`GET ${V}/scram`]: () => ({ body: { day: "MO", time: "AM", yards: [yard("CY"), yard("HY")] } }) });
    renderScreen("VHSCM1I"); await onScreen("VHSCM1I");
    await waitFor(() => expect(field("txtDay")).toHaveValue("MO"));
    await press("pbtList");
    await waitFor(() => expect(rowsOf("cntScram")[0]?.[0]).toBe("CY"));
    expect(Object.fromEntries(mw.calls(`${V}/scram`)[0].query)).toEqual({ day: "MO", time: "AM" });
    expect(field("txtDiff1")).toHaveValue("-1");
    expect(off("pbtPrv")).toBe(true);
    await press("pbtNxt");
    expect(rowsOf("cntScram")[0][0]).toBe("HY");
  });
});

describe("Change car status (old VHCHG1I)", () => {
  it("reads the car when its field is left (VHVM1A2) and updates after the old question (VHVM1A1)", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${V}/car-status-change/options`]: () => ({ body: { title: "", statuses: ["GO", "NO GO"], message: "", question: "DO YOU WISH TO MAKE THIS CHANGE" } }),
      [`GET ${V}/car-status-change/cars/1101`]: () => ({ body: { car: "1101", status: "GO", previousStatus: "NO GO", message: "" } }),
      [`POST ${V}/car-status-change/cars/1101`]: () => ({ body: { message: "UPDATED" } }) });
    renderScreen("VHCHG1I"); await onScreen("VHCHG1I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBeGreaterThan(1));
    expect(field<HTMLSelectElement>("Drop-down_List1")).toBeDisabled();
    await userEvent.type(field("Text1"), "1101");
    await userEvent.tab();
    await waitFor(() => expect(field("Text2")).toHaveValue("GO"));
    expect(field("Text3")).toHaveValue("NO GO");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await press("Push_Button1");
    await userEvent.click(await screen.findByRole("button", { name: /yes|ok/i }));
    await waitFor(() => expect(mw.calls(`${V}/car-status-change/cars/1101`).filter(c => c.method === "POST")[0]?.body).toEqual({ status: "NO GO" }));
  });
});
