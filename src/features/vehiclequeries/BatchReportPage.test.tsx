import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen } from "@/test/screens";
import { CSRF, off, press, PRINTERS } from "./testkit";

const option = (report: string, button: string, extra: object = {}) => ({
  report, screen: "VHMC01I", title: "VHMC01I - MT/CT and Yard Tracking Report", button, dates: true, fromDate: "2026-10-01", toDate: "2026-10-31",
  yards: [{ code: "CY", label: "CY - Concord Yard" }, { code: "HY", label: "HY - Hayward Yard" }], yardRequired: true, minutes: 10, printers: PRINTERS, ...extra,
});
const base = {
  "GET /api/v1/vehicle-queries/batch-reports/clear-train-moves/options": () => ({ body: option("clear-train-moves", "Clear Train - Print") }),
  "GET /api/v1/vehicle-queries/batch-reports/make-train-moves/options": () => ({ body: option("make-train-moves", "Make Train - Print") }),
  ...CSRF,
};

describe("Batch print reports (old VHMC01I and the other report screens), drawn as the old screens", () => {
  it("opens with the old screen's dates, the first yard and the minutes; Hard Copy waits for a printer", async () => {
    fakeMiddleware(base);
    renderScreen("VHMC01I"); await onScreen("VHMC01I");
    await waitFor(() => expect(field("Text4")).toHaveValue("10-01-2026"));
    expect(field("Text3")).toHaveValue("10-31-2026");
    expect(field("Text2")).toHaveValue("10");
    expect(field<HTMLSelectElement>("Drop-down_List1").value).toBe("1");
    expect(off("Push_Button11")).toBe(true);
    expect(off("Push_Button111")).toBe(true);
  });

  it("prints the chosen report with the criteria on the chosen printer (VHMC01E)", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/vehicle-queries/batch-reports/make-train-moves/print": () => ({ body: { message: "Job is submitted" } }) });
    renderScreen("VHMC01I"); await onScreen("VHMC01I");
    await waitFor(() => expect(field("Text4")).toHaveValue("10-01-2026"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("Push_Button111");
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-queries/batch-reports/make-train-moves/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/vehicle-queries/batch-reports/make-train-moves/print")[0].body)
      .toEqual({ fromDate: "2026-10-01", toDate: "2026-10-31", yard: "HY", minutes: 10, printer: "DUBLNHP1" });
    expect(await screen.findByText("Job is submitted")).toBeInTheDocument();
  });

  it("shows the old screen's message for bad criteria", async () => {
    fakeMiddleware({ ...base, "POST /api/v1/vehicle-queries/batch-reports/clear-train-moves/print": () => ({ status: 400, body: { detail: "INVALID TO DATE" } }) });
    renderScreen("VHMC01I"); await onScreen("VHMC01I");
    await userEvent.click(await screen.findByText("DUBLIN TMZ"));
    await press("Push_Button11");
    expect(await screen.findByText("INVALID TO DATE")).toBeInTheDocument();
  });

  it("maps every old report screen", () => {
    for (const code of ["VHCP01I", "VHDP01I", "VHFO01I", "VHMC01I", "VHMR01I", "VHMR02I", "VHMR03I", "VHNG01I", "VHOT01I", "VHPS01I", "VHRC03I", "VHPT01I", "VHYTOTI"])
      expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
