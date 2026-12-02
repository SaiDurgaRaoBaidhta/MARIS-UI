import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };
const sub = (doc: number) => ({ doc, stockNo: "STK", serialNo: "S" + doc, faultCode: "", quantityIn: 1, quantityOut: 0, quantityScrapped: 0, dateIn: "11-01-2026", dateOut: "",
  area: "S1", workType: "REPAIR", status: "OPN", diagnosticWorkType: "", qaInspector: "", dateToVendor: "", vendor: "", warrantyTime: "", longTermStorage: "N" });
const JOB = { job: "A12345", status: "OPN", car: "1101", dept: "", equipmentType: "", equipmentLocation: "", equipmentId: "", incident: "", printControlNo: "P1", openDocs: 2,
  count: 2, subJobs: [sub(1), sub(2)] };
const details = (doc: number) => ({ job: "A12345", doc, narrative: [`NARR ${doc}`], repairNarrative: [], repairs: [], labor: [] });

describe("secondary repair inquiries (old VHSR05I, VHSR10I, VHSR11I, VHSR15I), drawn as the old screens", () => {
  it("routes the old screens to these pages", () => {
    for (const code of ["VHSR05I", "VHSR10I", "VHSR11I", "VHSR15I", "VHSR01I", "VHSR08I", "VHSR02I", "VHSR09I", "VHSR03I", "VHSR04I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });

  it("integer count boxes open at 0, not blank (old INIT/CLEAR empty the work area): Rec Found, Total Qty, Total Sub Job(s), Open Sub Doc(s)", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/secondary-repair/stock-inquiry/options": () => ({ body: { statuses: [], longTermStorage: ["Y", "N"] } }) });
    // first test to open VHSR05I / VHSR11I in this file: the pages keep their last list in module state
    const first = renderScreen("VHSR05I"); await onScreen("VHSR05I");
    expect(field("txtRecfound")).toHaveValue("0"); expect(field("txtTotqty")).toHaveValue("0");
    first.unmount();
    renderScreen("VHSR11I"); await onScreen("VHSR11I");
    expect(field("txtTotalSubJobs")).toHaveValue("0"); expect(field("txtOpenSubDocs")).toHaveValue("0");
  });

  it("inquiry stock lists the jobs of a stock; a job opens its history (VHSR10I) with Prv / Nxt", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/stock-inquiry/options": () => ({ body: { statuses: [{ code: "OPN", description: "OPEN" }], longTermStorage: ["Y", "N"] } }),
      "GET /api/v1/secondary-repair/stock-inquiry": () => ({ body: { stockNo: "STK123", description: "BRAKE CALIPER", count: 1, totalQuantityIn: 2, note: null, message: null,
        jobs: [{ job: "A12345", doc: 1, serialNo: "S1", quantityIn: 2, from: "HY", workType: "REPAIR", dateIn: "", carOrEquipment: "1101", area: "S1", status: "OPN", dateOut: "" }] } }),
      "GET /api/v1/secondary-repair/jobs/A12345/history": () => ({ body: JOB }),
      "GET /api/v1/secondary-repair/jobs/A12345/sub-jobs/1": () => ({ body: details(1) }),
      "GET /api/v1/secondary-repair/jobs/A12345/sub-jobs/2": () => ({ body: details(2) }) });
    renderScreen("VHSR05I"); await onScreen("VHSR05I");
    await userEvent.type(field("txtstockno"), "stk123");
    await waitFor(() => expect(field<HTMLSelectElement>("Combo_Box1").options.length).toBeGreaterThan(1));
    await userEvent.selectOptions(field<HTMLSelectElement>("Combo_Box1"), "1");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("txtDescription")).toHaveValue("BRAKE CALIPER"));
    expect(field("txtRecfound")).toHaveValue("1");
    expect(Object.fromEntries(mw.calls("/api/v1/secondary-repair/stock-inquiry")[0].query)).toEqual({ stockNo: "STK123", status: "OPN" });
    await userEvent.click(screen.getByText("A12345"));
    await onScreen("VHSR10I");
    await waitFor(() => expect(rowsOf("cntJobNarr")[0]).toEqual(["NARR 1"]));
    expect(field("txtLoc")).toHaveValue("1101");
    await userEvent.click(button("Nxt"));
    await waitFor(() => expect(rowsOf("cntJobNarr")[0]).toEqual(["NARR 2"]));
    await userEvent.click(button("Return"));
    await onScreen("VHSR05I");
    await waitFor(() => expect(field("txtDescription")).toHaveValue("BRAKE CALIPER"));
  });

  it("inquiry stock shows a refused list's old message", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/secondary-repair/stock-inquiry/options": () => ({ body: { statuses: [], longTermStorage: ["Y", "N"] } }),
      "GET /api/v1/secondary-repair/stock-inquiry": () => ({ status: 400, body: { detail: "Stock Number does not exist" } }) });
    renderScreen("VHSR05I"); await onScreen("VHSR05I");
    await userEvent.type(field("txtstockno"), "X");
    await userEvent.click(button("List"));
    expect(await screen.findByText("Stock Number does not exist")).toBeInTheDocument();
  });

  it("status job lists an open job, its sub jobs and the current sub job's comments", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/secondary-repair/jobs/A12345": () => ({ body: JOB }),
      "GET /api/v1/secondary-repair/jobs/A12345/sub-jobs/1": () => ({ body: details(1) }) });
    renderScreen("VHSR11I"); await onScreen("VHSR11I");
    await userEvent.type(field("txtJobNo"), "a12345");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("txtTotalSubJobs")).toHaveValue("2"));
    expect(rowsOf("cntIncdreprdet")[1].slice(0, 2)).toEqual(["2", "OPN"]);
    await waitFor(() => expect(rowsOf("cntIncdNarr")[0]).toEqual(["NARR 1"]));
    expect(button("Print")).toHaveAttribute("aria-disabled", "true");
  });

  it("reprint needs a printer, then prints the job form", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/reprint/options": () => ({ body: { printers: [{ description: "SHOP", vtam: "SHOPHP1" }], defaultPrinter: null } }),
      "POST /api/v1/secondary-repair/jobs/A12345/reprint": () => ({ body: { message: "Job form sent to printer" } }) });
    renderScreen("VHSR15I"); await onScreen("VHSR15I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]).toEqual(["SHOP", "SHOPHP1"]));
    expect(button("Print")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("ReprintJobNo"), "A12345");
    await userEvent.click(screen.getByText("SHOP"));
    await userEvent.click(button("Print"));
    expect(await screen.findByText("Job form sent to printer")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/jobs/A12345/reprint")[0].body).toEqual({ doc: 1, printer: "SHOPHP1" });
  });

  it("reprint with a printer picked but no Job No. gives the old message and sends nothing (VHSR15IS-VALIDATE)", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/reprint/options": () => ({ body: { printers: [{ description: "SHOP", vtam: "SHOPHP1" }], defaultPrinter: null } }) });
    renderScreen("VHSR15I"); await onScreen("VHSR15I");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]).toEqual(["SHOP", "SHOPHP1"]));
    await userEvent.click(screen.getByText("SHOP"));
    await userEvent.click(button("Print"));
    expect(await screen.findByText("Enter a valid Job No.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/jobs//reprint")).toHaveLength(0);
    expect(mw.calls("/reprint")).toHaveLength(0);
  });
});
