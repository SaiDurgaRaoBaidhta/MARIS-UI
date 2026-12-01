import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { CSRF, off, press, PRINTERS, w } from "./testkit";

const OPTIONS = { yards: ["CY", "HY"], statuses: [{ status: "GO", description: "GO CAR" }], narrChoices: ["N", "Y"], narr: "N", carFrom: "", carTo: "",
  titles: ["Base", "Status", "NOGO", "Summary"], printers: PRINTERS };
const checked = (option: string, yard = "CY") => ({ option, yard, status: "", narr: "Y", carFrom: "", carTo: "", title: `VHYS0xI - ${option}` });
const H = "/api/v1/vehicle-queries/home-yard-status", Y = "/api/v1/vehicle-queries/yard-status";

describe("Home yard status (old VHYS01I .. VHYS05I), drawn as the old screens", () => {
  it("Base: Display opens VHYS02I with the car, its incidents (VHYS02A) and the first incident's narrative (VHYS02B)", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${H}/options`]: () => ({ body: OPTIONS }),
      [`GET ${H}/cars`]: () => ({ body: { criteria: checked("BASE"), cars: [{ car: "1101", status: "NO GO  T", location: "CY01", ato: "Y", hours: 12, minutes: 5, mtbi: 7, homeYard: "CY" }] } }),
      [`GET ${H}/cars/1101/incidents`]: () => ({ body: { car: "1101", incidents: [{ incident: "29990010", symptom: "B1", location: "CY01", date: "10-02-2026", time: "10:15", status: "OPN OPEN", direction: "N" }] } }),
      [`GET ${H}/narrative`]: () => ({ body: ["DOOR STUCK", "PAGE TWO"] }) });
    renderScreen("VHYS01I"); await onScreen("VHYS01I");
    await waitFor(() => expect(field<HTMLSelectElement>("cboYard1").options.length).toBeGreaterThan(1));
    expect(off("pbtHardcopy")).toBe(true);
    await userEvent.click(w("tbnHomeYardBase").querySelector("input")!);
    await userEvent.selectOptions(field<HTMLSelectElement>("cboYard1"), "1");
    await userEvent.selectOptions(field<HTMLSelectElement>("ddlNarrBase"), "Y");
    await press("pbtDisplay");
    await onScreen("VHYS02I");
    expect(Object.fromEntries(mw.calls(`${H}/cars`)[0].query)).toMatchObject({ option: "base", yard: "CY", narr: "Y" });
    await waitFor(() => expect(rowsOf("cntIncdDetails")[0]?.[0]).toBe("29990010"));
    expect(field("txtCarNo")).toHaveValue("1101");
    expect(field("txtCummHrs")).toHaveValue("12:05");
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleIncdNarr")).toHaveValue("DOOR STUCK"));
    expect(Object.fromEntries(mw.calls(`${H}/narrative`)[0].query)).toEqual({ car: "1101", incident: "29990010", homeYard: "CY" });
    await press("pbtNarrNext");
    expect(field<HTMLTextAreaElement>("mleIncdNarr")).toHaveValue("PAGE TWO");
  });

  it("Summary: VHYS04I shows two cars a row and its Summary opens VHYS05I", async () => {
    fakeMiddleware({ ...CSRF, [`GET ${H}/options`]: () => ({ body: OPTIONS }),
      [`GET ${H}/summary`]: () => ({ body: { criteria: checked("SUMMARY"), header: "CONCORD", cars: [
        { car: "1101", atoMissing: true, status: "GO", location: "CY01", homeYard: "CY" }, { car: "1102", atoMissing: false, status: "GO", location: "CY02", homeYard: "CY" }] } }),
      [`GET ${H}/type-summary`]: () => ({ body: { yard: "CY", header: "CONCORD", types: [], headings: [], rows: [{ row: 1, name: "GO", byType: [1, 2, 0, 0, 0, 0, 0, 0], total: 3 }] } }) });
    renderScreen("VHYS01I"); await onScreen("VHYS01I");
    await waitFor(() => expect(field<HTMLSelectElement>("cboYard4").options.length).toBeGreaterThan(1));
    await userEvent.click(w("tbnHomeYardSummary").querySelector("input")!);
    await userEvent.selectOptions(field<HTMLSelectElement>("cboYard4"), "1");
    await press("pbtDisplay");
    await onScreen("VHYS04I");
    await waitFor(() => expect(rowsOf("cntIncdDetails")[0]).toEqual(["1101*", "GO", "CY01", "CY", "1102", "GO", "CY02", "CY"]));
    await press("pbtHomeYrdSummary");
    await onScreen("VHYS05I");
    await waitFor(() => expect(rowsOf("cntCarsSummary")[0]).toEqual(["GO", "1", "2", "0", "0", "0", "0", "0", "0", "3"]));
  });

  it("Print submits VHYS01C with the ticked option on the chosen printer", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${H}/options`]: () => ({ body: OPTIONS }), [`POST ${H}/print`]: () => ({ body: { message: "SUBMITTED" } }) });
    renderScreen("VHYS01I"); await onScreen("VHYS01I");
    await waitFor(() => expect(field<HTMLSelectElement>("cboYard3").options.length).toBeGreaterThan(1));
    await userEvent.click(w("tbnHomeYardNogo").querySelector("input")!);
    await userEvent.selectOptions(field<HTMLSelectElement>("cboYard3"), "2");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("pbtHardcopy");
    await waitFor(() => expect(mw.calls(`${H}/print`)[0]?.body).toMatchObject({ option: "nogo", yard: "HY", printer: "DUBLNHP1" }));
  });
});

describe("Yard status (old VHYS06I .. VHYS10I)", () => {
  it("NOGO: Display opens VHYS08I with the incidents and the first one's narrative", async () => {
    const mw = fakeMiddleware({ ...CSRF, [`GET ${Y}/options`]: () => ({ body: OPTIONS }),
      [`GET ${Y}/nogo`]: () => ({ body: { criteria: checked("NOGO", "HY"), cars: 1, incidents: [{ car: "1101", incidentCar: "1101", status: "NO GO", homeYard: "CY",
        incident: "29990010", incidentLocation: "HY01", date: "10-02-2026", time: "10:15", direction: "N" }] } }),
      [`GET ${Y}/narrative`]: () => ({ body: ["BRAKES"] }) });
    renderScreen("VHYS06I"); await onScreen("VHYS06I");
    await waitFor(() => expect(field<HTMLSelectElement>("cboYardNoGo").options.length).toBeGreaterThan(1));
    await userEvent.click(w("tbnOptYardNogo").querySelector("input")!);
    await userEvent.selectOptions(field<HTMLSelectElement>("cboYardNoGo"), "2");
    await press("pbtDisplay");
    await onScreen("VHYS08I");
    expect(Object.fromEntries(mw.calls(`${Y}/nogo`)[0].query)).toMatchObject({ option: "nogo", yard: "HY" });
    await waitFor(() => expect(rowsOf("cntIncdDetails")[0]).toEqual(["1101", "NO GO", "CY", "10-02-2026", "10:15", "HY01", "N", "29990010"]));
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleIncdNarr")).toHaveValue("BRAKES"));
  });
});
