import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const ACTIONS = ["NO ACTION SELECTED", "LIST DATA", "TRUCK,AXLE, MOTOR, DISC - SERIAL OFF", "TRUCK,AXLE, MOTOR, DISC - SERIAL ON", "GEOMETRY DATA"];
const OPTIONS = { actions: ACTIONS, trucks: ["Truck X", "Truck Y"], locations: ["CY", "DY", "HY", "RY"] };
const CAR = { message: "", homeYard: "HY", values: { "X-TRUCK-SERIAL": "TRKX1", "AXLE-SERIAL-01": "AX1", "FLANGE-1": "0.000" }, highlighted: {}, updatable: true, notices: [] };
const base = (extra = {}) => fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  "GET /api/v1/config-tracking/cars/options": () => ({ body: OPTIONS }), ...extra });

describe("car configuration (old VHCF01I, VFCF05I), drawn as the old screens", () => {
  it("are the pages of both old screens", () => {
    for (const code of ["VHCF01I", "VFCF05I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });

  it("lists a car with the action and truck, highlights a part and sends the highlights, employee and location to Update", async () => {
    const mw = base({
      "GET /api/v1/config-tracking/cars/1101": () => ({ body: CAR }),
      "POST /api/v1/config-tracking/cars/1101": () => ({ body: { ...CAR, message: "COMPONENT(S) SELECTED ARE REMOVED" } }),
    });
    renderScreen("VHCF01I"); await onScreen("VHCF01I");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "3");     // SERIAL OFF
    await userEvent.click(screen.getByLabelText("Truck Y"));
    await userEvent.click(button("List / Refresh"));
    await waitFor(() => expect(field("Text211")).toHaveValue("TRKX1"));
    expect(field("Text11")).toHaveValue("HY");
    expect(field("Text551")).toHaveValue("0.000");
    expect(Object.fromEntries(mw.calls("/api/v1/config-tracking/cars/1101")[0].query)).toEqual({ action: ACTIONS[2], truck: "Y" });
    await userEvent.click(button("Axle Ser#1"));
    await userEvent.type(field("Text34"), "12345");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List3"), "3");     // HY
    await userEvent.click(button("Update"));
    expect(await screen.findByText("COMPONENT(S) SELECTED ARE REMOVED")).toBeInTheDocument();
    expect(mw.calls("/api/v1/config-tracking/cars/1101").at(-1)?.body).toEqual({
      action: ACTIONS[2], truck: "Y", values: {}, highlight: ["AXLE1"], employee: "12345", location: "HY",
    });
  });

  it("GEOMETRY DATA opens the readings for typing and sends only the changed ones", async () => {
    const mw = base({
      "GET /api/v1/config-tracking/cars/1101": () => ({ body: CAR }),
      "POST /api/v1/config-tracking/cars/1101": () => ({ body: CAR }),
    });
    renderScreen("VHCF01I"); await onScreen("VHCF01I");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "5");
    await userEvent.click(button("List / Refresh"));
    await waitFor(() => expect(field("Text551")).toHaveValue("0.000"));
    expect(field("Text551")).not.toHaveAttribute("readonly");
    expect(field("Text211")).toHaveAttribute("readonly");                         // serials stay closed
    await userEvent.clear(field("Text551")); await userEvent.type(field("Text551"), "1.2");
    await userEvent.click(button("Update"));
    await waitFor(() => expect((mw.calls("/api/v1/config-tracking/cars/1101").at(-1)?.body as { values: unknown })?.values).toEqual({ "FLANGE-1": "1.2" }));   // the old box takes 3 characters
  });

  it("keeps Update off until MARIS enables it", async () => {
    base({ "GET /api/v1/config-tracking/cars/1101": () => ({ body: { ...CAR, updatable: false } }) });
    renderScreen("VHCF01I"); await onScreen("VHCF01I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.click(button("List / Refresh"));
    await waitFor(() => expect(field("Text211")).toHaveValue("TRKX1"));
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });

  it("Print opens the printer window (VFCF05I) for the car and submits the report", async () => {
    const mw = base({
      "GET /api/v1/config-tracking/printers": () => ({ body: { printers: [{ description: "SHOP", vtamName: "PRT01" }], warnings: [] } }),
      "POST /api/v1/config-tracking/cars/1101/print": () => ({ status: 202 }),
    });
    renderScreen("VHCF01I"); await onScreen("VHCF01I");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.click(button("Print"));
    await onScreen("VFCF05I");
    expect(field("Text1")).toHaveValue("1101");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[0]).toEqual(["SHOP", "PRT01"]));
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("SHOP"));
    await userEvent.click(button("Hard Copy"));
    await waitFor(() => expect(mw.calls("/api/v1/config-tracking/cars/1101/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/config-tracking/cars/1101/print")[0].body).toEqual({ printer: "PRT01" });
  });
});
