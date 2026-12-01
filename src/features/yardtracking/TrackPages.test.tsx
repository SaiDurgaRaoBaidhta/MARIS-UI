import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { slotWidgets } from "./trackSlots";

/** a widget of the screen in front by its EGL name */
const w = (name: string) => {
  const e = document.querySelector<HTMLElement>(`.frame [data-w="${name}"], .frame [name="${name}"]`);
  if (!e) throw new Error(`no widget ${name}`);
  return e;
};
const front = () => document.querySelector("[data-page]")?.getAttribute("data-page");

const pos = (slot: number, car = "", status = "") => ({ slot, position: slot, carShown: car ? `<${car}` : "", car, pseudoTrain: car ? "201" : "", status,
  previousStatus: "", homeYard: car ? "CY" : "", usable: false, alert: status === "NO GO" });
const TRACK = { yard: "SW", yardDescription: "CONCORD YARD", subLocation: "T-12", subLocationDescription: "TRACK TWELVE", pseudoCaption: "Pseudo Train", page: 1,
  previous: false, next: true, positions: Array.from({ length: 30 }, (_, i) => pos(i + 1, i < 4 ? String(1101 + i) : "", i < 4 ? "NO GO" : "")),
  locations: [{ code: "T-13", description: "TRACK THIRTEEN" }], userMayChange: true, canMoveCar: true, canMoveYard: true, canFixOrder: true, message: "" };
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("track window (old VHYT08I), drawn as the old screen", () => {
  it("maps the 30 slots to the old widgets", () => {
    expect(slotWidgets(1)).toEqual({ pos: "Push_Button3", car: "Text210112", con: "Text2101132", home: "Text21212", stat: "Push_Button3122" });
    expect(slotWidgets(13)).toEqual({ pos: "Push_Button314", car: "Text221111", con: "Text2211131", home: "Text22211", stat: "Push_Button3311" });
    expect(slotWidgets(30)).toEqual({ pos: "Push_Button332", car: "Text29111", con: "Text291113", home: "Text2921", stat: "Push_Button3101" });
  });

  it("shows a track's positions and moves the clicked cars to a location", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/track": () => ({ body: TRACK }),
      "POST /api/v1/yard-tracking/track/actions": () => ({ body: { message: "  Car(s) selected are moved ", with: {}, track: TRACK } }) });
    renderScreen("VHYT08I?yrdTrkgYrd=SW&yrdSubLoc=T-12"); await onScreen("VHYT08I");
    await waitFor(() => expect(field("Text211112")).toHaveValue("<1102"));          // CAR-NO-2
    expect(Object.fromEntries(mw.calls("/api/v1/yard-tracking/track")[0].query)).toEqual({ yard: "SW", subLocation: "T-12", page: "1" });
    expect(field("Text2")).toHaveValue("SW");
    expect(field("Text1")).toHaveValue("T-12");
    expect(w("Push_Button2")).toHaveAttribute("aria-disabled", "true");             // Prv off on page 1
    await userEvent.click(w("Push_Button31"));                                       // position 2
    await userEvent.click(w("Push_Button33"));                                       // position 4
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.click(button("Move Car"));
    expect(await screen.findByText(/Car\(s\) selected are moved/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/track/actions")[0].body).toEqual({ yard: "SW", subLocation: "T-12", page: 1, slots: [2, 4], action: "move-car", toLocation: "T-13" });
  });

  it("opened on its own, shows the yard and track typed", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/track": () => ({ body: TRACK }) });
    renderScreen("VHYT08I"); await onScreen("VHYT08I");
    await userEvent.type(field("Text2"), "sw");
    await userEvent.type(field("Text1"), "t-12");
    await userEvent.tab();
    await waitFor(() => expect(field("Text210112")).toHaveValue("<1101"));
    expect(Object.fromEntries(mw.calls("/api/v1/yard-tracking/track")[0].query)).toEqual({ yard: "SW", subLocation: "T-12", page: "1" });
  });

  it("Change Reason opens the reason window (VHYT06I) with the old pass values; Return reads the track again", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/track": () => ({ body: TRACK }),
      "POST /api/v1/yard-tracking/track/actions": () => ({ body: { message: "", opens: "VHYT06I", with: { yrdTrkgYrd: "SW", yrdSubLoc: "T-12", carNo: "1103", posnNo: 3 }, track: TRACK } }),
      "GET /api/v1/yard-tracking/move-reasons/car": () => ({ body: { reasons: [], car: null, message: "" } }) });
    renderScreen("VHYT08I?yrdTrkgYrd=SW&yrdSubLoc=T-12"); await onScreen("VHYT08I");
    await waitFor(() => expect(field("Text221112")).toHaveValue("<1103"));
    await userEvent.click(w("Push_Button32"));
    await userEvent.click(button("Change Reason"));
    await onScreen("VHYT06I");
    expect(Object.fromEntries(mw.calls("/api/v1/yard-tracking/move-reasons/car")[0].query)).toEqual({ yard: "SW", subLocation: "T-12", car: "1103", position: "3" });
    await userEvent.click(button("Return"));
    await onScreen("VHYT08I");
    await waitFor(() => expect(mw.calls("/api/v1/yard-tracking/track")).toHaveLength(2));
  });
});

describe("move reason window (old VHYT06I)", () => {
  it("shows the car and updates it to the chosen reason", async () => {
    const car = { car: "1103", position: 3, orientation: "<", status: "USABLE", yard: "SW", subLocation: "T-12", reasonCode: "M1", reasonDescription: "MOVED FOR PM" };
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/move-reasons/car": () => ({ body: { reasons: [{ code: "M1", description: "MOVED FOR PM" },
      { code: "M2", description: "WAITING FOR PARTS" }], car, message: "" } }),
      "POST /api/v1/yard-tracking/move-reasons/change": () => ({ body: { message: "Reason code M1   for car 1103 has been changed to M2", updated: true, car: { ...car, reasonCode: "M2" } } }) });
    renderScreen("VHYT06I?yrdTrkgYrd=SW&yrdSubLoc=T-12&carNo=1103&posnNo=3"); await onScreen("VHYT06I");
    await waitFor(() => expect(field("Text7")).toHaveValue("USABLE"));
    expect(field("Text3")).toHaveValue("M1   MOVED FOR PM");
    expect(w("Push_Button1")).toHaveAttribute("aria-disabled", "true");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(button("Update"));
    await waitFor(() => expect(field("Text6")).toHaveValue("Reason code M1   for car 1103 has been changed to M2"));
    expect(mw.calls("/api/v1/yard-tracking/move-reasons/change")[0].body).toEqual({ yard: "SW", subLocation: "T-12", car: "1103", position: 3, reasonCode: "M2" });
  });
});

describe("fix order window (old VHYT14I)", () => {
  it("asks before un-making a pseudo train, and moves on Yes", async () => {
    const view = { cars: [{ index: 1, car: "1101", position: 1, pseudoTrain: "", partial: false }, { index: 2, car: "1102", position: 2, pseudoTrain: "201", partial: false }],
      selected: 1, message: "" };
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/fix-order": () => ({ body: view }),
      "POST /api/v1/yard-tracking/fix-order": req => ({ body: (req.body as { confirm: boolean }).confirm
        ? { message: "Car order changed", moved: true, track: view }
        : { message: "", question: "Car 1102 is in a pseudo train. Continue?", moved: false, track: view } }) });
    renderScreen("VHYT14I?yrdTrkgYrd=SW&yrdSubLoc=T-12&posnNo=1"); await onScreen("VHYT14I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List2").value).toBe("1"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(screen.getByLabelText("after Car", { exact: false }));
    await userEvent.click(button("Fix Order"));
    expect(await screen.findByText("Car 1102 is in a pseudo train. Continue?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => expect(field("Text1")).toHaveValue("Car order changed"));
    const posts = mw.calls("/api/v1/yard-tracking/fix-order").filter(c => c.method === "POST");
    expect(posts.map(p => p.body)).toEqual([
      { yard: "SW", subLocation: "T-12", position: 1, carIndex: 1, relativeIndex: 2, after: true, confirm: false },
      { yard: "SW", subLocation: "T-12", position: 1, carIndex: 1, relativeIndex: 2, after: true, confirm: true }]);
  });
});

describe("report printer window (old VHYT02I)", () => {
  it("needs a printer, then prints the track's report there", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/track-report/options": () => ({ body: { printers: [{ description: "CONCORD SHOP", vtam: "CONCHP1" }],
      yards: ["SW", "HY"], yard: "SW", subLocations: ["ALL", "T-12"] } }),
      "POST /api/v1/yard-tracking/track-report/print": () => ({ body: { message: "" } }) });
    renderScreen("VHYT02I?yrdTrkgYrd=SW&yrdSubLoc=T-12"); await onScreen("VHYT02I");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[0]).toEqual(["CONCORD SHOP", "CONCHP1"]));
    expect(field<HTMLSelectElement>("Drop-down_List2").value).toBe("2");
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("CONCORD SHOP"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText(/The report is sumitted/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/track-report/print")[0].body).toEqual({ yard: "SW", subLocation: "T-12", printer: "CONCHP1" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHYT08I", "VHYT02I", "VHYT06I", "VHYT14I"]) expect(CLEAN_PAGES[code]).toBeDefined();
    expect(front()).toBeFalsy();
  });
});
