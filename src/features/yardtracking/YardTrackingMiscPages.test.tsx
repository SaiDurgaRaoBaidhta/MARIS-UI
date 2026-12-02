import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const PRINTERS = [{ index: 1, name: "PRT01", description: "SHOP CONCORD" }, { index: 2, name: "PRT02", description: "OFFICE" }];

describe("yard tracking windows (old VHYT31I, VHYT23I, VHYT22I, VHYT52I, VHYT54I), drawn as the old screens", () => {
  it("lists a yard's shop activity for a day and prints it from its report window (VHYT23I)", async () => {
    const mw = fakeMiddleware({
      "GET /api/v1/yard-tracking/shop-activity/options": () => ({ body: { yards: [{ code: "HY", name: "HAYWARD" }, { code: "CY", name: "CONCORD" }], yard: "HY", yardName: "HAYWARD", date: "11-14-2026", message: "" } }),
      "POST /api/v1/yard-tracking/shop-activity/list": () => ({ body: { yard: "CY", date: "11-14-2026", message: "", printable: true,
        totals: { arrivals: 4, departures: 3, releases: 2, remaining: 3, production: 5, productionGainLoss: -1, availabilityGainLoss: 2, available0400: 7, remaining3: 3 },
        cars: [{ car: "<1101", availabilityDate: "", availabilityTime: "", status: "GO", track: "S-1", position: 1, inShopDate: "", inShopTime: "", outShopDate: "", outShopTime: "", moveReason: "PM  PM INSPECTION" }] } }),
      "GET /api/v1/yard-tracking/printers": () => ({ body: PRINTERS }),
      "POST /api/v1/yard-tracking/shop-activity/print": () => ({ body: { printer: "PRT02" } }),
    });
    renderScreen("VHYT31I"); await onScreen("VHYT31I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA-ROW")[0]?.[0]).toBe("<1101"));
    expect(rowsOf("VAGen_Container_Details_DATA-ROW")[0][10]).toBe("PM  PM INSPECTION");
    expect(mw.calls("/api/v1/yard-tracking/shop-activity/list")[0].body).toEqual({ yard: "CY", date: "11-14-2026" });
    expect(field("Text51")).toHaveValue("-1");
    expect(field("Text4")).toHaveValue("4");
    await userEvent.click(button("Print"));
    await onScreen("VHYT23I");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[1]).toEqual(["OFFICE", "PRT02"]));
    await userEvent.click(screen.getByText("OFFICE"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText(/The report is sumitted/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/shop-activity/print")[0].body).toEqual({ yard: "CY", date: "11-14-2026", printer: 2 });
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    await userEvent.click(button("Return"));
    await onScreen("VHYT31I");
    expect(rowsOf("VAGen_Container_Details_DATA-ROW")[0]?.[0]).toBe("<1101");               // the list is kept
  });

  it("prints a car's history for the car the status window passed", async () => {
    const mw = fakeMiddleware({
      "GET /api/v1/yard-tracking/printers": () => ({ body: PRINTERS }),
      "POST /api/v1/yard-tracking/car-history/print": () => ({ body: { printer: "PRT01" } }),
    });
    renderScreen("VHYT22I?carNo=1101&yrdTrkgYrd=HY"); await onScreen("VHYT22I");
    expect(field("Text11")).toHaveValue("1101");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[0]).toEqual(["SHOP CONCORD", "PRT01"]));
    await userEvent.click(screen.getByText("SHOP CONCORD"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText(/The report is sumitted/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/car-history/print").at(-1)?.body).toEqual({ car: "1101", printer: 1 });
  });

  it("lists in-service trains and retrieves the selected one's cars", async () => {
    const mw = fakeMiddleware({
      "GET /api/v1/yard-tracking/pseudo-correction": () => ({ body: { yard: "", yardChoosable: false, message: "",
        trains: [{ consist: "201-01", cars: ["<1101", "1102>"], status: "INS", noCars: "N" }, { consist: "305-02", cars: ["<1201"], status: "CON", noCars: "N" }] } }),
      "POST /api/v1/yard-tracking/pseudo-correction/retrieve": () => ({ body: { message: "Process started  Cars will be placed in your pseudo track", trains: [] } }),
    });
    renderScreen("VHYT52I"); await onScreen("VHYT52I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[1]?.slice(0, 2)).toEqual(["305-02", "<1201"]));
    expect(button("Retrieve Consist")).toHaveAttribute("aria-disabled", "true");
    expect(field<HTMLSelectElement>("Drop-down_List1")).toBeDisabled();
    await userEvent.click(screen.getByText("305-02"));
    await userEvent.click(button("Retrieve Consist"));
    expect(await screen.findByText(/Process started/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/pseudo-correction/retrieve")[0].body).toMatchObject({ row: 2 });
  });

  it("opened from the Trouble Desk menu (no yard) it says so (WHICH-GUI VH001I), so the dispatch location and List are available; from a yard it does not", async () => {
    const reply = () => ({ body: { yard: "", yardChoosable: true, message: "", trains: [] } });
    let mw = fakeMiddleware({ "GET /api/v1/yard-tracking/pseudo-correction": reply });
    const { unmount } = renderScreen("VHYT52I"); await onScreen("VHYT52I");
    await waitFor(() => expect(mw.calls("/api/v1/yard-tracking/pseudo-correction").length).toBeGreaterThan(0));
    expect(mw.calls("/api/v1/yard-tracking/pseudo-correction")[0].query.get("whichGui")).toBe("VH001I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1")).not.toBeDisabled());   // the dispatch location can be chosen
    expect(button("List")).toHaveAttribute("aria-disabled", "true");                                  // List is there, off until a location is picked
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "CY");
    await waitFor(() => expect(button("List")).not.toHaveAttribute("aria-disabled", "true"));
    unmount();
    mw = fakeMiddleware({ "GET /api/v1/yard-tracking/pseudo-correction": reply });
    renderScreen("VHYT52I?yrdTrkgYrd=HY"); await onScreen("VHYT52I");
    await waitFor(() => expect(mw.calls("/api/v1/yard-tracking/pseudo-correction").length).toBeGreaterThan(0));
    expect(mw.calls("/api/v1/yard-tracking/pseudo-correction")[0].query.get("whichGui")).toBeNull();
    expect(mw.calls("/api/v1/yard-tracking/pseudo-correction")[0].query.get("yard")).toBe("HY");
  });

  it("force clears a train once the location is entered, and shows the old screen's message", async () => {
    const mw = fakeMiddleware({ "POST /api/v1/yard-tracking/force-clear": () => ({ body: { message: "Process started. Train 101 will be cleared to CY" } }) });
    renderScreen("VHYT54I"); await onScreen("VHYT54I");
    expect(button("Force Clear")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "101");
    await userEvent.type(field("Text2"), "cy");
    await userEvent.tab();
    await userEvent.click(button("Force Clear"));
    await waitFor(() => expect(document.querySelector(".frame [data-w=\"Text3\"]")).toHaveTextContent(/will be cleared to CY/));
    expect(mw.calls("/api/v1/yard-tracking/force-clear")[0].body).toEqual({ train: "101", location: "CY" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHYT31I", "VHYT23I", "VHYT22I", "VHYT52I", "VHYT54I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
