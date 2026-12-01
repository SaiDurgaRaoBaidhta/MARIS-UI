import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = { equipmentTypes: ["TRUCK", "AXLE"], stocks: [{ stock: "12-34-56789", description: "TRUCK ASSY" }], serialStatuses: ["ACT", "SCR"],
  homeYards: ["CY", "DY", "HY", "RY"], warnings: [] };
const ROW = { car: "1001", homeYard: "CY", equipmentType: "TRUCK", serial: "SN1", trackingCode: "T1", dateRebuilt: "01-02-2020", employee: "E1", lastRemovedBy: "",
  manufacturerSerial: "", parentEquipmentType: "", parentPosition: "", parentSerial: "", parentStock: "", position: "A", purchaseOrder: "", configured: "Y",
  status: "ACT", shopLocation: "S1", stock: "12-34-56789", hours: 1234 };

describe("Config Component Inquiry (old VHCF16I), drawn as the old screen", () => {
  it("lists the components for the criteria in the old columns", async () => {
    const mw = fakeMiddleware({
      "GET /api/v1/config-queries/component-options": () => ({ body: OPTIONS }),
      "GET /api/v1/config-queries/components": () => ({ body: { limitReached: false, rows: [ROW] } }),
    });
    renderScreen("VHCF16I"); await onScreen("VHCF16I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List3").options.length).toBe(2));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List3"), "2");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");    // CY
    await userEvent.type(field("Text1"), "SN1");
    await userEvent.click(screen.getByLabelText("Stock No., Component Hours descending"));
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA-ROW")[0]?.slice(0, 5)).toEqual(["1001", "CY", "TRUCK", "12-34-56789", "SN1"]));
    expect(rowsOf("VAGen_Container_Details_DATA-ROW")[0][8]).toBe("1234");
    expect(rowsOf("VAGen_Container_Details_DATA-ROW")[0][16]).toBe("S1");
    expect(Object.fromEntries(mw.calls("/api/v1/config-queries/components")[0].query))
      .toEqual({ stock: "12-34-56789", serial: "SN1", status: "", homeYard: "CY", equipmentType: "", sort: "2" });
  });

  it("keeps the old rule: a home yard needs a stock number", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/config-queries/component-options": () => ({ body: OPTIONS }) });
    renderScreen("VHCF16I"); await onScreen("VHCF16I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBe(5));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(button("List"));
    expect(await screen.findByText("IF YOU ENTER A HOME YARD YOU MUST ALSO ENTER A STOCK NUMBER")).toBeInTheDocument();
    expect(mw.calls("/api/v1/config-queries/components")).toHaveLength(0);
  });

  it("shows MARIS's message", async () => {
    fakeMiddleware({ "GET /api/v1/config-queries/component-options": () => ({ body: OPTIONS }),
      "GET /api/v1/config-queries/components": () => ({ body: { limitReached: false, rows: [], message: "No Data Available For the Selected Criteria" } }) });
    renderScreen("VHCF16I"); await onScreen("VHCF16I");
    await userEvent.click(button("List"));
    expect(await screen.findByText("No Data Available For the Selected Criteria")).toBeInTheDocument();
  });

  it("is the page of the old screen", () => { expect(CLEAN_PAGES.VHCF16I).toBeDefined(); });
});
