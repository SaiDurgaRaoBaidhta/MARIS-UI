import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = {
  revenueDate: "2026-11-12",
  printers: [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1", name: "DUBLNHP1", server: "S1" }, { description: "IT", vtam: "LKS11HP1", name: "LKS11HP1", server: "S1" }],
  yards: [{ code: "CY", description: "CONCORD YARD" }, { code: "ALL", description: "ALL YARDS" }],
  locations: [{ code: "A07", description: "A05, A07 AND A09" }, { code: "ALL", description: "ALL LOCATIONS" }],
  messageCodes: [{ code: "1F", description: "TRAIN DISPATCH" }, { code: "ALL", description: "ALL MESSAGES" }],
  warnings: [],
};
const MESSAGE = { received: "11-10-2026 00:58:14", type: "1F", consist: "532-01", consistTo: "", size: 4, location: "C55", icsLocation: "045",
  direction: "S", inZone: "", created: "11-10-2026 00:57:10", icsCreated: "11-10-2026 00:57:11", sequence: 948143, processed: "Y",
  function: "AUTO MT", completed: "11-10-2026 00:59:11", revenueDate: "11-10-2026", cars: ["3198}"] };
const routes = (extra = {}) => fakeMiddleware({ "GET /api/v1/ics/options": () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...extra });
const radio = (set: string, n: number) => document.querySelectorAll<HTMLInputElement>(`.frame input[name="radio:${set}"]`)[n - 1];

describe("ICS reports (old VHIC32I, VHIC30I, VHIC31I), drawn as the old screens", () => {
  it("opens the criteria from the sub-menu with MARIS's revenue date, the lists on ALL and the printers", async () => {
    routes();
    renderScreen("VHIC32I"); await onScreen("VHIC32I");
    await userEvent.click(screen.getByTitle("ICS / Maris Messages Received Report"));
    await onScreen("VHIC30I");
    await waitFor(() => expect(field("Text3")).toHaveValue("11-12-2026"));
    expect(field<HTMLSelectElement>("Drop-down_List1").selectedOptions[0].text).toBe("ALL - ALL YARDS");
    expect(field<HTMLSelectElement>("Drop-down_List2").selectedOptions[0].text).toBe("ALL - ALL MESSAGES");
    expect(rowsOf("Container_Details1")[0]).toEqual(["DUBLIN TMZ", "DUBLNHP1"]);
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");   // no printer yet
  });

  it("consist order turns the message code list and the yard / location choice off; location turns the yard list off", async () => {
    routes();
    renderScreen("VHIC30I"); await onScreen("VHIC30I");
    await waitFor(() => expect(field("Text3")).toHaveValue("11-12-2026"));
    await userEvent.click(radio("Radio_Button_Set2", 2));
    expect(field("Drop-down_List1")).toBeDisabled();
    expect(field("Drop-down_List3")).toBeEnabled();
    await userEvent.click(radio("Radio_Button_Set1", 2));
    expect(field("Drop-down_List2")).toBeDisabled();
    expect(radio("Radio_Button_Set2", 1)).toBeDisabled();
    await userEvent.click(button("Return"));   // closing the window forgets its criteria
  });

  it("Display opens the report (VHIC31I) for the criteria and lists the messages in the old columns", async () => {
    const mw = routes({ "GET /api/v1/ics/messages": () => ({ body: { revenueDate: "2026-11-10", count: 1, maxRowsReached: false, messages: [MESSAGE] } }) });
    renderScreen("VHIC30I"); await onScreen("VHIC30I");
    await waitFor(() => expect(field("Text3")).toHaveValue("11-12-2026"));
    const date = field("Text3");
    await userEvent.clear(date); await userEvent.type(date, "11-10-2026");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");   // CY
    await userEvent.click(button("Display"));
    await onScreen("VHIC31I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]?.[0]).toBe("11-10-2026"));
    const q = mw.calls("/api/v1/ics/messages")[0].query;
    expect(Object.fromEntries(q)).toMatchObject({ revenueDate: "2026-11-10", yard: "CY", location: "ALL", messageCode: "ALL", order: "time", groupBy: "yard" });
    const row = rowsOf("VAGen_Container_Details_DATA_ROW")[0];
    expect(row.slice(0, 4)).toEqual(["11-10-2026", "00:58:14", "1F", "532-01"]);
    expect(row[19]).toBe("3198}");                                  // Car 1
    expect(row[29]).toBe("11-10-2026");                             // Date Inserv Rev
    expect(field("Text1")).toHaveValue("11-10-2026");
    expect(field("Text3")).toHaveValue("CY");
    expect(field("Text4")).toHaveValue("1");
    await userEvent.click(button("Return"));
    await onScreen("VHIC30I");
    expect(field("Text3")).toHaveValue("11-10-2026");               // the criteria are kept
    await userEvent.click(button("Return"));
  });

  it("refuses a future revenue date with the old message, before asking MARIS", async () => {
    const mw = routes();
    renderScreen("VHIC30I"); await onScreen("VHIC30I");
    await waitFor(() => expect(field("Text3")).not.toHaveValue(""));
    const date = field("Text3");
    await userEvent.clear(date); await userEvent.type(date, "12-31-2099");
    await userEvent.click(button("Display"));
    expect(await screen.findByText(/You Have Entered an Invalid Date/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/ics/messages")).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    await userEvent.click(button("Return"));
  });

  it("Hard Copy needs a printer and submits the report to it", async () => {
    const mw = routes({ "POST /api/v1/ics/messages/print": () => ({ body: { message: "ok" } }) });
    renderScreen("VHIC30I"); await onScreen("VHIC30I");
    await waitFor(() => expect(rowsOf("Container_Details1")).toHaveLength(2));
    await userEvent.click(screen.getByText("IT"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText(/The Report You Requested Has Been Submitted/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/ics/messages/print")[0].body).toMatchObject({ printer: "LKS11HP1", revenueDate: "2026-11-12", yard: "ALL" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHIC30I", "VHIC31I", "VHIC32I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
