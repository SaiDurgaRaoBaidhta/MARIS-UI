import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const result = (extra: object = {}) => ({ message: "", notices: [], question: null, fields: {}, cars: [], swaps: [], ...extra });
const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("consist maintenance (old VHMT01I, VHCM01I, VHCT01I, VHCC01I, VHSC01I, VHTS01I, VHCY01I), drawn as the old screens", () => {
  it("routes the old screens to these pages", () => {
    for (const code of ["VHMT01I", "VHCM01I", "VHCT01I", "VHCC01I", "VHSC01I", "VHTS01I", "VHCY01I", "VHLT01I", "VHTR01I", "VHTR02I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });

  it("make train checks the consist on leaving it, Create sends consist, date, time and cars and shows the cars' columns", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "POST /api/v1/consist/make-train/check": () => ({ body: result({ fields: { consist: "201", date: "11-17-2026", time: "0900" } }) }),
      "POST /api/v1/consist/make-train": () => ({ body: result({ message: "TRAIN CREATED", fields: { consist: "201", date: "11-17-2026", time: "0900" },
        cars: [{ position: "1", car: "1101", location: "CY", orientation: "<", softwareVersion: "V2", error: "" }] }) }) });
    renderScreen("VHMT01I"); await onScreen("VHMT01I");
    await userEvent.type(field("ConNotxt1"), "201");
    await userEvent.tab();
    await waitFor(() => expect(field("DateSrvtxt1")).toHaveValue("11-17-2026"));
    await userEvent.type(field("CarsNumTXT1"), "1101");
    await userEvent.click(button("Create"));
    expect(await screen.findByText("TRAIN CREATED")).toBeInTheDocument();
    expect(field("VehStatusTXT1")).toHaveValue("CY");
    expect(field("SoftVerTXT1")).toHaveValue("V2");
    expect(mw.calls("/api/v1/consist/make-train")[0].body).toMatchObject({ consist: "201", date: "11-17-2026", time: "0900", cars: ["1101", "", "", "", "", "", "", "", "", ""] });
  });

  it("clear train proposes the time, asks the old screen's question and sends the call again with the answer", async () => {
    let n = 0;
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/consist/clear-train": () => ({ body: result({ fields: { consist: "", time: "1430", yard: "", madeInError: "N" } }) }),
      "POST /api/v1/consist/clear-train": () => ({ body: n++ === 0
        ? result({ question: { name: "vhct01_con_trouble", text: "Consist has open trouble - want to continue (Y/N)?" } })
        : result({ message: "Clear Train completed" }) }) });
    renderScreen("VHCT01I"); await onScreen("VHCT01I");
    await waitFor(() => expect(field("Text2")).toHaveValue("1430"));
    expect(field("Text14")).toHaveValue("N");
    await userEvent.type(field("Text1"), "201");
    // as MARIS: no Yard Code answers "-YARD INVALID" in the message line, and nothing is sent
    await userEvent.click(button("Clear Train"));
    expect(field("Text15")).toHaveValue("-YARD INVALID");
    expect(mw.calls("/api/v1/consist/clear-train").filter(c => c.method === "POST")).toHaveLength(0);
    await userEvent.type(field("Text13"), "CY");
    await userEvent.click(button("Clear Train"));
    await userEvent.click(await screen.findByRole("button", { name: /yes|ok/i }));
    expect(await screen.findByText("Clear Train completed")).toBeInTheDocument();
    const calls = mw.calls("/api/v1/consist/clear-train").filter(c => c.method === "POST");
    expect(calls).toHaveLength(2);
    expect(calls[1].body).toMatchObject({ consist: "201", time: "1430", yard: "CY", madeInError: "N", answers: { vhct01_con_trouble: true } });
  });

  it("change consist lists the consist's cars, then opens the new car boxes and sends them", async () => {
    const listed = result({ fields: { consist: "201", dash: "1", time: "0900", date: "11-17-2026" }, cars: [{ position: "1", car: "1101", newCar: "", location: "CY", orientation: "<", error: "" }] });
    const mw = fakeMiddleware({ ...csrf, "POST /api/v1/consist/change/list": () => ({ body: listed }),
      "POST /api/v1/consist/change": () => ({ body: result({ message: "CONSIST UPDATED" }) }) });
    renderScreen("VHCC01I"); await onScreen("VHCC01I");
    expect(field("Text15")).toHaveAttribute("readonly");
    await userEvent.type(field("Text1"), "201");
    await userEvent.tab();
    await waitFor(() => expect(field("Text5")).toHaveValue("1101"));
    expect(field("Text262")).toHaveValue("CY");
    expect(field("Text15")).not.toHaveAttribute("readonly");
    await userEvent.type(field("Text15"), "1202");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("CONSIST UPDATED")).toBeInTheDocument();
    expect((mw.calls("/api/v1/consist/change")[0].body as { newCars: string[] }).newCars[0]).toBe("1202");
  });

  it("train swap adds each pair to the list, then Update swaps them", async () => {
    const mw = fakeMiddleware({ ...csrf, "POST /api/v1/consist/swap": req => ({ body: (req.body as { update: boolean }).update
      ? result({ message: "Swap done" }) : result({ swaps: [{ "CON-FROM": "201", "CON-TO": "305", "CAR-NO1": "1101" }] }) }) });
    renderScreen("VHTS01I"); await onScreen("VHTS01I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtFrom"), "201");
    await userEvent.type(field("txtTo"), "305");
    await userEvent.click(button("Swap Consists"));
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.slice(0, 3)).toEqual(["201", "305", "1101"]));
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Swap done")).toBeInTheDocument();
    expect(mw.calls("/api/v1/consist/swap")[1].body).toMatchObject({ pairs: [["201", "305"]], update: true });
  });

  it("split consist lists the cars, a split square moves the rest to the right consist, Update sends the split car", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "POST /api/v1/consist/split/list": () => ({ body: result({ fields: { dash: "1", time: "0900" },
        cars: ["1101", "1102", "1103", "1104"].map((c, i) => ({ position: String(i + 1), left: c, right: "" })) }) }),
      "POST /api/v1/consist/split": () => ({ body: result({ message: "SPLIT DONE" }) }) });
    renderScreen("VHSC01I"); await onScreen("VHSC01I");
    await userEvent.type(field("txtConNo"), "201");
    await userEvent.tab();
    await waitFor(() => expect(field("txtLeftCon4")).toHaveValue("1104"));
    await userEvent.type(field("txtLeftCon"), "201");
    await userEvent.type(field("txtRightCon"), "202");
    await userEvent.click(document.querySelector<HTMLElement>('[data-w="pbtSplitButton3"]')!);
    expect(field("txtRightCon1")).toHaveValue("1103");
    expect(field("txtLeftCon3")).toHaveValue("");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("SPLIT DONE")).toBeInTheDocument();
    expect(mw.calls("/api/v1/consist/split")[0].body).toMatchObject({ consist: "201", leftConsist: "201", rightConsist: "202", atCar: 3 });
  });

  it("change car location looks the car up when it loses focus, opens New Location and moves it", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/consist/car-location/1101": () => ({ body: { car: "1101", currentLocation: "CY", track: "T1", position: "2", movable: true, message: "" } }),
      "POST /api/v1/consist/car-location/1101/move": () => ({ body: { message: "CAR 1101 CHANGED FROM CY TO RY", notices: [], moved: true } }) });
    renderScreen("VHCY01I"); await onScreen("VHCY01I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    expect(field("NewLoc")).toHaveAttribute("readonly");
    await userEvent.type(field("CarText"), "1101");
    await userEvent.tab();
    await waitFor(() => expect(field("CurLoc")).toHaveValue("CY"));
    expect(field("TrackNo")).toHaveValue("T1");
    expect(field("PositionNo")).toHaveValue("2");
    await userEvent.type(field("NewLoc"), "ry");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("CAR 1101 CHANGED FROM CY TO RY")).toBeInTheDocument();
    expect(mw.calls("/api/v1/consist/car-location/1101/move")[0].body).toMatchObject({ location: "RY" });
  });
});
