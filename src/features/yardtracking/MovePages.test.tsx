import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

/** a widget of the screen in front by its EGL name */
const w = (name: string) => {
  const e = document.querySelector<HTMLElement>(`.frame [data-w="${name}"], .frame [name="${name}"]`);
  if (!e) throw new Error(`no widget ${name}`);
  return e;
};

const position = (slot: number, car = "", extra: object = {}) => ({
  slot, position: car ? slot : 0, carShown: car ? `<${car}` : "", car, pseudoTrain: "", status: car ? "GO" : "", previousStatus: "",
  homeYard: car ? "CY" : "", color: "GREY80", statusColor: "", enabled: true, ...extra,
});
const TRACK = {
  yard: "CY", yardDescription: "CONCORD YARD", subLocation: "T-12", subLocationDescription: "TRACK TWELVE", toSubLocation: "T-13",
  pseudoCaption: "Pseudo Train", page: 1, previous: false, next: false,
  positions: Array.from({ length: 30 }, (_, i) => position(i + 1, i < 3 ? String(1101 + i) : "")),
  moveTo: [{ code: "T-13", description: "TRACK THIRTEEN" }, { code: "T-14", description: "TRACK FOURTEEN" }],
  canPseudoTrain: true, canMoveYard: false, message: "",
};
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("car move (old VHYT11I), drawn as the old screen", () => {
  it("shows the track opened from a map and sends the clicked positions with Move", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/car-moves": () => ({ body: TRACK }),
      "POST /api/v1/yard-tracking/car-moves/actions": () => ({ body: { message: "Car(s) moved", question: null, opens: null, with: {}, track: TRACK } }) });
    renderScreen("VHYT11I?yrdTrkgYrd=CY&yrdSubLoc=T-12&toYrdSubLoc=T-13"); await onScreen("VHYT11I");
    await waitFor(() => expect(field("Text2131211")).toHaveValue("<1102"));            // CAR-NO-2
    expect(Object.fromEntries(mw.calls("/api/v1/yard-tracking/car-moves")[0].query)).toEqual({ yard: "CY", subLocation: "T-12", toSubLocation: "T-13", page: "1" });
    expect(field<HTMLSelectElement>("Drop-down_List1").value).toBe("1");                // Move to Location: T-13
    expect(w("Push_Button61")).not.toBeVisible();                                      // Mve Yrd hidden for this group
    await userEvent.click(w("Push_Button182"));                                         // position 11
    await userEvent.click(button("Move"));
    expect(await screen.findByText("Car(s) moved")).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/car-moves/actions")[0].body).toMatchObject({ yard: "CY", subLocation: "T-12", toSubLocation: "T-13", page: 1, slots: [11], action: "move" });
  });

  it("opens the orientation window (VHYT13I) with the values the old window passes, and changes the mark", async () => {
    const o = { yard: "CY", subLocation: "T-12", cars: ["<1101", "<1102"], car: "1102", orientations: ["<", ">"], current: "<", canChange: true, message: "" };
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/car-moves": () => ({ body: TRACK }),
      "POST /api/v1/yard-tracking/car-moves/actions": () => ({ body: { message: "", question: null, opens: "VHYT13I",
        with: { yrdTrkgYrd: "CY", yrdSubLoc: "T-12", carNo: "1102", posnNo: 2 }, track: TRACK } }),
      "GET /api/v1/yard-tracking/orientation": () => ({ body: o }),
      "POST /api/v1/yard-tracking/orientation": () => ({ body: { ...o, current: ">", message: "Orientation changed" } }) });
    renderScreen("VHYT11I?yrdTrkgYrd=CY&yrdSubLoc=T-12"); await onScreen("VHYT11I");
    await waitFor(() => expect(field("Text2131211")).toHaveValue("<1102"));
    await userEvent.click(button("Orientation"));
    await onScreen("VHYT13I");
    expect(Object.fromEntries(mw.calls("/api/v1/yard-tracking/orientation")[0].query)).toEqual({ yard: "CY", subLocation: "T-12", carNo: "1102" });
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List2").value).toBe("2"));
    expect(w("pbChange")).toHaveAttribute("aria-disabled", "true");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(button("Change"));
    await waitFor(() => expect(field("Text1")).toHaveValue("Orientation changed"));
    expect(mw.calls("/api/v1/yard-tracking/orientation").find(c => c.method === "POST")?.body).toEqual({ yard: "CY", subLocation: "T-12", carNo: "1102", orientation: ">" });
  });
});

describe("yard print (old VHYT24I)", () => {
  it("prints the yard's car list on the printer chosen", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/yard-print": () => ({ body: { yard: "CY", printers: [{ location: "CONCORD SHOP", name: "CONCHP1" }] } }),
      "POST /api/v1/yard-tracking/yard-print": () => ({ body: { yard: "CY" } }) });
    renderScreen("VHYT24I?yrdTrkgYrd=CY"); await onScreen("VHYT24I");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[0]).toEqual(["CONCORD SHOP", "CONCHP1"]));
    expect(field("Text1")).toHaveValue("CY");
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("CONCORD SHOP"));
    await userEvent.click(button("Hard Copy"));
    expect(await screen.findByText(/The report is sumitted/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-tracking/yard-print").find(c => c.method === "POST")?.body).toEqual({ yard: "CY", printer: "CONCHP1" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHYT11I", "VHYT13I", "VHYT24I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
