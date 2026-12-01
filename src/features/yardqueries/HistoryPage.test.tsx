import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";

describe("yard vehicle status history (old VHYT33I), drawn as the old screen", () => {
  it("loads the history for the passed yard and dates and names a car (and date) once for its run", async () => {
    const row = (time: string) => ({ car: "1101", dateChanged: "2026-11-02", timeChanged: time, track: "T-3", newStatus: "GO", previousStatus: "BO", reason: "FIXED", reasonCode: "" });
    const mw = fakeMiddleware({ "GET /api/v1/yard-queries/status-history": () => ({ body: { yard: "HY", from: "2026-11-01", to: "2026-11-12", maxRowsReached: false,
      rows: [row("09:00"), row("10:00")] } }) });
    renderScreen("VHYT33I?yrdTrkgYrd=HY&startDate=11-01-2026&endDate=11-12-2026"); await onScreen("VHYT33I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")).toHaveLength(2));
    expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[0]).toEqual(["1101", "2026-11-02", "09:00", "BO", "GO", "T-3", "FIXED", "HY"]);
    expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[1].slice(0, 3)).toEqual(["", "", "10:00"]);
    expect(Object.fromEntries(mw.calls("/api/v1/yard-queries/status-history")[0].query)).toMatchObject({ yard: "HY", from: "2026-11-01", to: "2026-11-12" });
    expect(field("Text5")).toHaveValue("HAYWARD YARD");
    expect(field("Text4")).toHaveValue("2 Rows Returned");
  });
});
