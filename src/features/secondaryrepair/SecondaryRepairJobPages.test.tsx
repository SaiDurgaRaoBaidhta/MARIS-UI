import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { toIso } from "./SecondaryRepairJobPages";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };
const LISTS = { workTypes: [{ code: "REPAIR", description: "" }], repairAreas: [{ code: "R1", description: "ELECTRONICS" }], workType: "REPAIR" };
const JOB = { job: "B00042", status: "OPN", car: "1101", dept: "", equipmentType: "", equipmentId: "", equipmentLocation: "", incident: "", printControlNo: "", sentFrom: "HY",
  nextDoc: 2, repairArea: "R1", subJobs: [{ doc: 1, repairArea: "R1", comment: "FIRST" }] };

describe("job split (VHSR08I) Batch Qty default", () => {
  it("opens with Batch Qty 0 (VHSR08IS-INIT), becomes 1 when a job loads, and Clear from the menu goes back to 0", async () => {
    fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/job-split/options": () => ({ body: LISTS }),
      "GET /api/v1/secondary-repair/job-split/B00042": () => ({ body: JOB }) });
    renderScreen("VHSR08I"); await onScreen("VHSR08I");
    expect(field("txtBatchQty")).toHaveValue("0");
    await userEvent.type(field("txtJobNo"), "b00042"); await userEvent.tab();
    await waitFor(() => expect(field("txtBatchQty")).toHaveValue("1"));
    await userEvent.click(button("Clear"));
    expect(field("txtBatchQty")).toHaveValue("0");
  });
});

describe("in the door (old VHSR01I) -> job split (VHSR08I) -> comments (VHSR02I)", () => {
  it("creates a job, opens Job Split for it, creates a sub job, and opens a sub job's comments", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/in-door/options": () => ({ body: { ...LISTS, departments: ["A", "W"], equipmentIdDepartments: ["A"] } }),
      "POST /api/v1/secondary-repair/jobs": () => ({ body: { job: "B00042", message: "Job No B00042 has been created.", overThreshold: false } }),
      "GET /api/v1/secondary-repair/job-split/options": () => ({ body: LISTS }),
      "GET /api/v1/secondary-repair/job-split/B00042": () => ({ body: JOB }),
      "GET /api/v1/secondary-repair/job-split/B00042/sub-jobs/1": () => ({ body: { job: "B00042", doc: 1, status: "OPN", workType: "REPAIR", repairArea: "R1", dateIn: "11-01-2026",
        stockNo: "STK", serialNo: "", quantity: 1, comments: [{ number: 1, text: "FIRST COMMENT", date: "11-01-2026", time: "10:00:00", userGroup: "G" }] } }),
      "POST /api/v1/secondary-repair/job-split/B00042/sub-jobs": () => ({ body: { doc: 2, message: "Sub job 2 created.", overThreshold: false,
        job: { ...JOB, nextDoc: 3, subJobs: [...JOB.subJobs, { doc: 2, repairArea: "R1", comment: "SECOND" }] } } }),
      "GET /api/v1/secondary-repair/comments/kinds": () => ({ body: ["JOB", "REPAIR"] }),
      "GET /api/v1/secondary-repair/comments": () => ({ body: { job: "B00042", doc: 1, kind: "JOB", count: 0, comment: null } }) });
    renderScreen("VHSR01I"); await onScreen("VHSR01I");
    expect(button("Job Split")).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(field<HTMLSelectElement>("cmbReprArea").options.length).toBeGreaterThan(1));
    await userEvent.selectOptions(field<HTMLSelectElement>("cmbReprArea"), "1");
    await userEvent.clear(field("txtDateIn")); await userEvent.type(field("txtDateIn"), "11-14-2026");
    await userEvent.type(field("txtCarNo"), "1101");
    await userEvent.type(field("txtStockNo"), "stk");
    await userEvent.click(button("Create"));
    expect(await screen.findByText("Job No B00042 has been created.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/jobs")[0].body).toMatchObject({ workType: "REPAIR", repairArea: "R1", dateIn: "2026-11-14", car: "1101", stockNo: "STK", quantity: 1 });
    await userEvent.click(button("Job Split"));
    await onScreen("VHSR08I");
    await waitFor(() => expect(rowsOf("cntPrevSubJobAction")[0]).toEqual(["1", "FIRST"]));
    expect(field("txtDocNo")).toHaveValue("2");
    expect(field("txtSentFrom")).toHaveValue("HY");
    await userEvent.type(field("txtStockNo"), "stk2");
    await userEvent.click(button("Create"));
    expect(await screen.findByText("Sub job 2 created.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/job-split/B00042/sub-jobs")[0].body).toMatchObject({ workType: "REPAIR", repairArea: "R1", stockNo: "STK2", quantity: 1 });
    await userEvent.click(screen.getByText("FIRST"));
    await waitFor(() => expect(field("mleJobNarrative")).toHaveValue("FIRST COMMENT"));
    await userEvent.click(button("Comments"));
    await onScreen("VHSR02I");
    await waitFor(() => expect(mw.calls("/api/v1/secondary-repair/comments").length).toBe(1));
    expect(Object.fromEntries(mw.calls("/api/v1/secondary-repair/comments")[0].query)).toEqual({ jobNo: "B00042", doc: "1", kind: "JOB" });
    expect(field("txtJobNo")).toHaveValue("B00042");
    await userEvent.click(button("Return"));
    await onScreen("VHSR08I");
    await waitFor(() => expect(rowsOf("cntPrevSubJobAction")[0]).toEqual(["1", "FIRST"]));
    await userEvent.click(button("Return"));
  });

  it("comments: Nxt shows the next comment, Update and Add send the old fields", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/comments/kinds": () => ({ body: ["JOB", "REPAIR"] }),
      "GET /api/v1/secondary-repair/comments": () => ({ body: { job: "A1", doc: 1, kind: "REPAIR", count: 2, comment: { number: 1, text: "ONE", userGroup: "G", date: "", time: "" } } }),
      "GET /api/v1/secondary-repair/comments/2": () => ({ body: { number: 2, text: "TWO", userGroup: "G", date: "", time: "" } }),
      "POST /api/v1/secondary-repair/comments/2": () => ({ body: { message: "Job repr comment updated successfully" } }),
      "POST /api/v1/secondary-repair/comments": () => ({ body: { message: "Job repr comment added successfully.", comments: { job: "A1", doc: 1, kind: "REPAIR", count: 3,
        comment: { number: 3, text: "THREE", userGroup: "G", date: "", time: "" } } } }) });
    renderScreen("VHSR02I"); await onScreen("VHSR02I");
    await userEvent.type(field("txtJobNo"), "a1");
    await userEvent.click(document.querySelectorAll<HTMLInputElement>('input[name="radio:rbtSel"]')[1]);
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("mleCurrentNarr")).toHaveValue("ONE"));
    await userEvent.click(button("Nxt"));
    await waitFor(() => expect(field("mleCurrentNarr")).toHaveValue("TWO"));
    await userEvent.type(field("mleCurrentNarr"), "!");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Job repr comment updated successfully")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/comments/2").find(c => c.method === "POST")?.body).toEqual({ jobNo: "A1", doc: 1, kind: "REPAIR", text: "TWO!" });
    await userEvent.type(field("mleNewNarr"), "THREE");
    await userEvent.click(button("Add"));
    await waitFor(() => expect(field("mleCurrentNarr")).toHaveValue("THREE"));
    expect(mw.calls("/api/v1/secondary-repair/comments").find(c => c.method === "POST")?.body).toEqual({ jobNo: "A1", doc: 1, kind: "REPAIR", text: "THREE" });
  });
});

describe("repair detail (old VHSR09I) -> labor detail (VHSR03I)", () => {
  it("lists and adds repairs, opens Labor Detail, adds labor and closes the job", async () => {
    const labor = { job: "A1", doc: 1, status: "REP", dateIn: "2026-11-01", dateOut: "2026-11-10", labor: [{ date: "11-02-2026", employee: "12345", hours: 2 }], canClose: true,
      note: null, comments: [{ number: 1, text: "C", userGroup: "G", date: "", time: "" }] };
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/repair-detail": () => ({ body: { job: "A1", doc: 1, status: "REP", repairs: [] } }),
      "POST /api/v1/secondary-repair/repair-detail": () => ({ body: { message: "Repair Details added.", detail: { job: "A1", doc: 1, status: "REP",
        repairs: [{ stockNo: "444", serialNo: "", component: "", faultCode: "", quantity: 1 }] } } }),
      "GET /api/v1/secondary-repair/labor": () => ({ body: labor }),
      "POST /api/v1/secondary-repair/labor": () => ({ body: { message: "Labor added.", details: labor } }),
      "POST /api/v1/secondary-repair/labor/close": () => ({ body: { message: "Job Closed." } }) });
    renderScreen("VHSR09I"); await onScreen("VHSR09I");
    await userEvent.type(field("txtJobNo"), "a1");
    await userEvent.type(field("txtDocNo"), "1");
    await userEvent.click(button("List"));
    await waitFor(() => expect(mw.calls("/api/v1/secondary-repair/repair-detail")).toHaveLength(1));
    await userEvent.type(field("txtStockNo1"), "444");
    expect(field("txtQty")).toHaveValue("1");
    await userEvent.click(button("Add Repair"));
    await waitFor(() => expect(rowsOf("DETAILS")[0]?.[0]).toBe("444"));
    expect(mw.calls("/api/v1/secondary-repair/repair-detail").find(c => c.method === "POST")?.body).toMatchObject({ jobNo: "A1", doc: 1, noRepair: false,
      lines: [{ stockNo: "444", quantity: 1 }] });
    await userEvent.click(button("Labor Detail"));
    await onScreen("VHSR03I");
    await waitFor(() => expect(rowsOf("cntLaborDetails")[0]).toEqual(["11-02-2026", "12345", "2"]));
    expect(field("mleJobReprNarr")).toHaveValue("C");
    await userEvent.type(field("txtWorkDate"), "11-03-26");
    await userEvent.type(field("txtEmplNo"), "12345");
    await userEvent.type(field("txtLaborHrs"), "1.5");
    await userEvent.click(button("Add Labor"));
    expect(await screen.findByText("Labor added.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/labor").find(c => c.method === "POST")?.body).toMatchObject({ jobNo: "A1", doc: 1,
      lines: [{ date: "2026-11-03", employee: "12345", hours: 1.5 }] });
    await userEvent.click(button("Close Job"));
    expect(await screen.findByText("Job Closed.")).toBeInTheDocument();
    await userEvent.click(button("Return"));
    await onScreen("VHSR09I");
    await userEvent.click(button("Return"));
  });

  it("repair detail opens with Doc No and every Qty at 1 and Add Repair, No Repair, Labor Detail and Kit off; List turns them on; Clear restores", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/repair-detail": () => ({ body: { job: "A1", doc: 1, status: "REP", repairs: [] } }),
      "POST /api/v1/secondary-repair/repair-detail": () => ({ body: { message: "Repair Details added.", detail: { job: "A1", doc: 1, status: "REP", repairs: [] } } }) });
    renderScreen("VHSR09I"); await onScreen("VHSR09I");
    const off = (c: string) => expect(button(c)).toHaveAttribute("aria-disabled", "true");
    expect(field("txtDocNo")).toHaveValue("1");
    for (const q of ["txtQty", "txtQty1", "txtQty2", "txtQty3", "txtQty4", "txtQty5"]) expect(field(q)).toHaveValue("1");
    off("Add Repair"); off("No Repair"); off("Labor Detail");
    expect(button("Clear")).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtStockNo1"), "444");               // typing in a row does not turn Add Repair on
    off("Add Repair");
    await userEvent.type(field("txtJobNo"), "a1");
    await userEvent.click(button("List"));
    await waitFor(() => expect(button("Add Repair")).not.toHaveAttribute("aria-disabled", "true"));
    expect(button("No Repair")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Labor Detail")).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.clear(field("txtQty")); await userEvent.type(field("txtQty"), "0");
    await userEvent.click(button("Add Repair"));                      // Quantity must be > 0 stops it before the server
    expect(await screen.findByText("Line: 1 - Quantity must be > 0.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/repair-detail").filter(c => c.method === "POST")).toHaveLength(0);
    await userEvent.clear(field("txtQty")); await userEvent.tab();     // emptied Qty goes back to 1
    expect(field("txtQty")).toHaveValue("1");
    await userEvent.click(button("Clear"));
    expect(field("txtDocNo")).toHaveValue("1"); expect(field("txtJobNo")).toHaveValue(""); expect(field("txtStockNo1")).toHaveValue("");
    expect(field("txtQty3")).toHaveValue("1");
    off("Add Repair"); off("No Repair"); off("Labor Detail");
  });

  it("repair detail shows the server's message when the sub job does not exist and keeps the buttons off", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/secondary-repair/repair-detail": () => ({ status: 404, body: { detail: "Sub Job does not exist." } }) });
    renderScreen("VHSR09I"); await onScreen("VHSR09I");
    await userEvent.type(field("txtJobNo"), "zz");
    await userEvent.click(button("List"));
    expect(await screen.findByText("Sub Job does not exist.")).toBeInTheDocument();
    expect(button("Add Repair")).toHaveAttribute("aria-disabled", "true");
  });

  it("labor keeps Comments off until a sub job is listed and shows the old note", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/secondary-repair/labor": () => ({ body: { job: "A1", doc: 1, status: "REP", dateIn: "", dateOut: "", labor: [], canClose: false,
      note: "Repair Details required to Close this job.", comments: [] } }) });
    renderScreen("VHSR03I"); await onScreen("VHSR03I");
    expect(button("Comments")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtJobNo"), "a1");
    await userEvent.type(field("txtDocNo"), "1");
    await userEvent.click(button("List"));
    expect(await screen.findByText("Repair Details required to Close this job.")).toBeInTheDocument();
    expect(button("Comments")).not.toHaveAttribute("aria-disabled", "true");
  });

  it("reads the old screens' dates", () => {
    expect(toIso("11-03-2026")).toBe("2026-11-03");
    expect(toIso("11032026")).toBe("2026-11-03");
    expect(toIso("11/03/26")).toBe("2026-11-03");
    expect(toIso("2026-11-03")).toBe("2026-11-03");
  });
});
