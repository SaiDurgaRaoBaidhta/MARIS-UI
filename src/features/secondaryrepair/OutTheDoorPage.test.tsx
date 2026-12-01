import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };
const options = { doc: 1, faultCodes: ["F01", "F02"], workTypes: [{ code: "BENCH", description: "BENCH TEST" }] };
const open = { jobNo: "J12345", doc: 2, status: "OPN", canGoOut: true, message: "", dateIn: "11-01-2026", qtyIn: 1, dateOut: "2026-11-14", qtyOut: 1, qtyScrapped: 0 };

describe("sub job out the door (old VHSR04I), drawn as the old screen", () => {
  it("finds an open sub job when the Doc No. loses focus, fills the old defaults and logs it out", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/out-the-door/options": () => ({ body: options }),
      "GET /api/v1/secondary-repair/out-the-door/sub-job": () => ({ body: open }),
      "POST /api/v1/secondary-repair/out-the-door": () => ({ body: { message: "Sub Job J12345 - 02 has been successfully logged Out The Door.", status: "OUT" } }) });
    renderScreen("VHSR04I"); await onScreen("VHSR04I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtJobNo"), "j12345");
    await userEvent.clear(field("txtDocNo")); await userEvent.type(field("txtDocNo"), "2");
    await userEvent.tab();
    await waitFor(() => expect(field("txtDateOut")).toHaveValue("11-14-2026"));
    expect(field("txtSubJobStat")).toHaveValue("OPN");
    expect(field("txtCntCmpntsOut")).toHaveValue("1");
    await userEvent.selectOptions(field<HTMLSelectElement>("cmbCmpntFaultCd"), "2");
    await userEvent.selectOptions(field<HTMLSelectElement>("cmbDiagnosticWorkType"), "1");
    await userEvent.type(field("txtQAInspectId"), "q1");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Sub Job J12345 - 02 has been successfully logged Out The Door.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/secondary-repair/out-the-door")[0].body).toMatchObject({ jobNo: "J12345", doc: 2, dateOut: "2026-11-14", qtyOut: 1, faultCode: "F02",
      workType: "BENCH", inspector: "Q1", disposition: null });
  });

  it("shows why a sub job cannot go out and keeps Update off", async () => {
    fakeMiddleware({ ...csrf,
      "GET /api/v1/secondary-repair/out-the-door/options": () => ({ body: options }),
      "GET /api/v1/secondary-repair/out-the-door/sub-job": () => ({ body: { ...open, status: "CLO", canGoOut: false, message: "Sub Job closed.", dateOut: null } }) });
    renderScreen("VHSR04I"); await onScreen("VHSR04I");
    await userEvent.type(field("txtJobNo"), "J12345");
    await userEvent.click(field("txtDocNo")); await userEvent.tab();
    expect(await screen.findByText("Sub Job closed.")).toBeInTheDocument();
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });
});
