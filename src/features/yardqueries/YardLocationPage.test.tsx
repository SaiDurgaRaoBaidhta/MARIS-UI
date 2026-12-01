import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const table = (headings: string[], rows: string[][]) => ({ headings, rows });
const REPORT = {
  title: "YARD LOCATION STATUS REPORT FOR:", yardName: "HAYWARD YARD", runDate: "11-15-2026", runTime: "14:30:00",
  totalCaption: "STORAGE TRACKS / YARD TOTAL", totalCars: "2", testTracksNote: "(Includes Test Tracks)",
  cars: table(["Sub Loc"], [["T-1", "1", "<1101", "HY", "GO", "2026-11-14", "08:00", "1-Days 2-Hrs", ""]]),
  reasons: table(["Summary By Out of Service Reason"], [["BR  BRAKES", "1", "0", "1", "2"]]),
  homeYards: table(["Out of Town Summary By Car Type"], [["A CARS", "1", "0", "0", "0", "1"]]),
  exchangeTitle: "SHOP / YARD EXCHANGE", exchange: table(["Origin"], [["YARD", "T-24", "2", "2001>", "GO", "", "", "", ""]]),
  homeYardsButton: "Hm Yrd Sum", reasonsButton: "Out Srv Sum",
};
// a widget the page hides keeps its place (visibility: hidden), or the layout captured it hidden (display: none)
const visible = (name: string) => { const e = document.querySelector<HTMLElement>(`.frame [data-w="${name}"], .frame [name="${name}"]`);
  return !!e && e.style.display !== "none" && e.style.visibility !== "hidden"; };

describe("yard location status report (old VHYT26I), drawn as the old screen", () => {
  it("shows the yard's report in the old tables; the two buttons switch the summary", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/yard-queries/yard-location": () => ({ body: REPORT }) });
    renderScreen("VHYT26I?yrdTrkgYrd=HY"); await onScreen("VHYT26I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA")[0][2]).toBe("<1101"));
    expect(mw.calls("/api/v1/yard-queries/yard-location")[0].query.get("yard")).toBe("HY");
    expect(field("Text1")).toHaveValue("HAYWARD YARD");
    expect(field("Text4")).toHaveValue("2");
    expect(rowsOf("VAGen_Container_Details_DATA1")[0][3]).toBe("2001>");
    expect(visible("VAGen_Container_Details_DATA_ROW")).toBe(true);
    expect(visible("VAGen_Container_Details_DATA_ROW1")).toBe(false);
    expect(button("Out Srv Sum")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Hm Yrd Sum"));
    expect(visible("VAGen_Container_Details_DATA_ROW1")).toBe(true);
    expect(visible("VAGen_Container_Details_DATA_ROW")).toBe(false);
    expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[0][0]).toBe("A CARS");
  });
});
