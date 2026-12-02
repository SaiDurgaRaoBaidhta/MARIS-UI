import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = { yards: ["", "HY", "CY"], tranCodes: ["", "05"], locations: ["", "HY01"], scanners: [{ id: "", scannerId: "", location: "", direction: "" }, { id: "A-HY01-N", scannerId: "A", location: "HY01", direction: "N" }],
  processedCodes: ["", "Y"], fromDate: "11-14-2026", fromTime: "09:00:00", toTime: "12:00:00", warnings: [] };
const LISTING = { messages: [{ tsMsgRcvd: "2026-11-14-10.15.00.000000", msgTranCd: "05", conNo: "201", conCurrYrd: "HY", conCurrLoc: "HY01", scanner: "A",
  scanDirection: "N", msgProcessedCd: "Y", msgLength: 42, dateTrans: "2026-11-14", msgData: "OLD" }], message: "", compareFrom: "2026-11-14-09.00.00.000000",
  compareTo: "2026-11-14-12.00.00.000000", threshold: 50, toBeProcessed: 3 };
const routes = (extra = {}) => fakeMiddleware({ "GET /api/v1/tables-2/messages/options": () => ({ body: OPTIONS }),
  "POST /api/v1/tables-2/messages/list": () => ({ body: LISTING }), "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...extra });

describe("MRS messages received (old VHCCS04I and its windows), drawn as the old screens", () => {
  it("proposes MARIS's date and times and lists the messages for the criteria in the old table", async () => {
    const mw = routes();
    renderScreen("VHCCS04I"); await onScreen("VHCCS04I");
    await waitFor(() => expect(field("Text2")).toHaveValue("11-14-2026"));
    expect(field("Text3")).toHaveValue("09:00:00");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List4"), "2");   // Scan Id: the second entry
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[0]).toBe("2026-11-14-10.15.00.000000"));
    expect(rowsOf("VAGen_Container_Details1")[0][19]).toBe("201");                     // ConNo column
    expect(mw.calls("/api/v1/tables-2/messages/list")[0].body).toMatchObject({ fromDate: "11-14-2026", scanner: "A-HY01-N" });
    expect(field("Text5")).toHaveValue("3");                                            // Number of Msgs To Be Processed
    expect(field("Text7")).toHaveValue("50");
  });

  it("View Details opens the message's own screen (VHCCS05I) and Update saves it", async () => {
    const mw = routes({ "POST /api/v1/tables-2/messages/update": () => ({ body: { ok: true, message: "UPDATE SUCCESSFUL" } }) });
    renderScreen("VHCCS04I"); await onScreen("VHCCS04I");
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("201"));
    await userEvent.click(button("View Details"));
    await onScreen("VHCCS05I");
    expect(field("Text1")).toHaveValue("2026-11-14-10.15.00.000000");
    const data = field<HTMLTextAreaElement>("Multi-line_Edit1");
    await userEvent.clear(data); await userEvent.type(data, "NEW");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("UPDATE SUCCESSFUL")).toBeInTheDocument();
    expect(mw.calls("/api/v1/tables-2/messages/update")[0].body).toMatchObject({ tsMsgRcvd: "2026-11-14-10.15.00.000000", msgData: "NEW" });
  });

  it("opens with only Update and Delete off (and the drop-downs filled from the backend); a pick turns Update on; View Details with no pick asks for a row", async () => {
    routes();
    renderScreen("VHCCS04I"); await onScreen("VHCCS04I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBe(3));   // yards from /options
    expect(field<HTMLSelectElement>("Drop-down_List4").options.length).toBe(2);
    for (const c of ["Update", "Delete"]) expect(button(c)).toHaveAttribute("aria-disabled", "true");
    for (const c of ["View Details", "List", "Clear", "Return", "Print"]) expect(button(c), c).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("View Details"));
    expect(await screen.findByText("PLEASE SELECT AN ROW")).toBeInTheDocument();
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("201"));
    expect(button("Update")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Delete")).toHaveAttribute("aria-disabled", "true");
  });

  it("shows a refused list's old message", async () => {
    routes({ "POST /api/v1/tables-2/messages/list": () => ({ status: 400, body: { detail: "INVALID FROM DATE" } }) });
    renderScreen("VHCCS04I"); await onScreen("VHCCS04I");
    await userEvent.click(button("List"));
    expect(await screen.findByText("INVALID FROM DATE")).toBeInTheDocument();
  });

  it("Msg Rcv Cars lists the cars of the messages listed; the hard copy needs a printer", async () => {
    const mw = routes({
      "GET /api/v1/tables-2/messages/cars": () => ({ body: { cars: [{ timestamp: "T", carNo: "1101", carOrder: 1, conNo: "201", dashNo: 2,
        dateInService: "2026-11-14", orientation: "<", orientationDirection: "N" }], orientations: ["<", ">"] } }),
      "GET /api/v1/tables-2/messages/print-options": () => ({ body: { printers: [{ name: "DUBLIN", vtam: "DUBLNHP1" }], tranCodes: [], yards: [], locations: [],
        scanners: [], processedCodes: [], sorts: ["Date - Time", "Consist Number"], warnings: [] } }),
      "POST /api/v1/tables-2/messages/print": () => ({ body: { submitted: true } }),
    });
    renderScreen("VHCCS04I"); await onScreen("VHCCS04I");
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("201"));
    await userEvent.click(button("Msg Rcv Cars"));
    await onScreen("VHCCS06I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[1]).toBe("1101"));
    expect(mw.calls("/api/v1/tables-2/messages/cars")[0].query.get("timestamp")).toBe("2026-11-14-10.15.00.000000");
    await userEvent.click(button("Return"));
    await onScreen("VHCCS04I");
    await userEvent.click(button("Print"));
    await onScreen("VHCCS18I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[0]).toBe("DUBLIN"));
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("DUBLIN"));
    await userEvent.click(button("Hard Copy"));
    await waitFor(() => expect(mw.calls("/api/v1/tables-2/messages/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/tables-2/messages/print")[0].body).toMatchObject({ printer: "DUBLNHP1", fromDate: "11-14-2026" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHCCS04I", "VHCCS05I", "VHCCS06I", "VHCCS07I", "VHCCS18I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
