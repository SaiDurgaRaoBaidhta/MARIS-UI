import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { HaywardYardMapPage } from "./PseudoTrainPages";

const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

/** opens the page the way another screen does (egl:CODE?pass values), then shows it; the front page's key is visible */
function Opened({ k, children }: { k: string; children: ReactNode }) {
  const app = useApp();
  const [ready, setReady] = useState(false);
  useEffect(() => { app.open({ kind: "screen", key: k, label: k }); setReady(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = app.stack[app.stack.length - 1];
  return <>{ready && children}<output aria-label="front">{top.kind === "screen" ? top.key : top.kind}</output></>;
}

const consist = (n: number) => ({ consist: String(200 + n), track: "T-1" + n, yard: "HY", dateLastUpdated: "2026-11-10", timeLastUpdated: "10.00.00",
  cars: [{ position: 1, car: "<11" + String(n).padStart(2, "0"), homeYard: "HY", colour: "BLACK" }, { position: 2, car: "12" + String(n).padStart(2, "0") + ">", homeYard: "RY", colour: "RED" }] });

describe("pseudo status train (old VHYT09I + VHYT01I), drawn as the old screens", () => {
  it("lists a passed yard at once, four consists a page, and prints on the chosen printer (VHYT01I)", async () => {
    const mw = fakeMiddleware({ ...base,
      "GET /api/v1/yard-tracking/pseudo-trains/options": () => ({ body: { yards: ["HY", "RY", "ALL"], yard: "RY", message: "Please select the Yard you want to display.", pageSize: 4 } }),
      "GET /api/v1/yard-tracking/pseudo-trains": () => ({ body: { yard: "RY", consists: [1, 2, 3, 4, 5].map(consist), message: "RY  Yard is selected.", printable: true } }),
      "GET /api/v1/yard-tracking/pseudo-trains/printers": () => ({ body: [{ description: "YARD PRINTER", vtam: "PRT2" }] }),
      "POST /api/v1/yard-tracking/pseudo-trains/print": () => ({ body: { submitted: true } }) });
    renderScreen("VHYT09I?yrdTrkgYrd=RY"); await onScreen("VHYT09I");
    await waitFor(() => expect(field("Text3")).toHaveValue("201"));                      // CON-1.CON-NO
    expect(mw.calls("/api/v1/yard-tracking/pseudo-trains")[0].query.get("yard")).toBe("RY");
    expect(field("Text1")).toHaveValue("RY  Yard is selected.");
    expect(field("Text11")).toHaveValue("1201>");                                        // CON-1.CAR-NO-2
    expect(field("Text11")).toHaveStyle({ color: "rgb(255, 0, 0)" });
    expect(field("Text33")).toHaveValue("204");                                          // CON-4
    expect(field("Text29")).toHaveValue("5");
    expect(field("Text28")).toHaveValue("2");
    await userEvent.click(button("Nxt Page"));
    expect(field("Text3")).toHaveValue("205");
    expect(field("Text31")).toHaveValue("");
    await userEvent.click(button("Print"));
    await onScreen("VHYT01I");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[0]).toEqual(["YARD PRINTER", "PRT2"]));
    expect(field("Text1")).toHaveValue("RY");
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("YARD PRINTER"));
    await userEvent.click(button("Hard Copy"));
    await waitFor(() => expect(mw.calls("/api/v1/yard-tracking/pseudo-trains/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/yard-tracking/pseudo-trains/print")[0].body).toEqual({ yard: "RY", printer: "PRT2" });
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    await userEvent.click(button("Return"));
    await onScreen("VHYT09I");
    expect(field("Text3")).toHaveValue("205");                                           // the list is kept
  });

  it("starts with the yard list and the old prompt when no yard is passed", async () => {
    const mw = fakeMiddleware({ ...base,
      "GET /api/v1/yard-tracking/pseudo-trains/options": () => ({ body: { yards: ["HY", "ALL"], yard: "HY", message: "Please select the Yard you want to display.", pageSize: 4 } }) });
    renderScreen("VHYT09I"); await onScreen("VHYT09I");
    await waitFor(() => expect(field("Text1")).toHaveValue("Please select the Yard you want to display."));
    expect(field<HTMLSelectElement>("Drop-down_List1").value).toBe("1");
    expect(mw.calls("/api/v1/yard-tracking/pseudo-trains")).toHaveLength(0);
    expect(button("Print")).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Hayward yard map (old Vhyt07i)", () => {
  it("shows cars on their tracks and opens a track's detail with its track and yard", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/yard-tracking/hayward-yard-map": () => ({ body: {
      screen: "Vhyt07i", yard: "HY", pseudoTrainYard: "HY", printYard: "HY",
      tracks: [{ track: "T-10", spots: [1, 2] }], spots: [{ caption: "T-10", track: "T-10" }, { caption: "PSEUDO TRACK", track: "T-95" }],
      cars: [{ track: "T-10", position: 1, car: "1234", consist: "", orientation: "<", label: "$<1234", status: "GO", moveReason: "", homeYard: "HY", colour: "GREEN", background: "GREY90" }] } }) });
    render(<AppProvider><Opened k="egl:VHYT07I"><HaywardYardMapPage /></Opened></AppProvider>);
    expect(await screen.findByText("$<1234")).toHaveStyle({ color: "rgb(0, 128, 0)" });
    await userEvent.click(screen.getByRole("button", { name: "PSEUDO TRACK" }));
    expect(screen.getByLabelText("front")).toHaveTextContent("egl:VHYT08I?yrdSubLoc=T-95&yrdTrkgYrd=HY");
  });
});

describe("verify pseudo train (old VHYT12I), drawn as the old screen", () => {
  const state = (extra: object = {}) => ({ cars: [{ position: 1, car: "<1101", colour: "BLACK", consist: "", consistColour: "RED", location: "", homeYard: "HY" }],
    consist: "", message: "", verifyEnabled: true, resetEnabled: false, question: null, notice: null, closed: false, ...extra });

  it("sends the cars picked, asks the old question and verifies on Yes", async () => {
    let n = 0;
    const mw = fakeMiddleware({ ...base,
      "POST /api/v1/yard-tracking/consist-verify/open": () => ({ body: state() }),
      "POST /api/v1/yard-tracking/consist-verify/verify": () => ({ body: n++ === 0
        ? state({ question: { key: "override", title: "Consist number has already been identified", text: "Train 345 has already been identified: 3 cars.  Do you want to override the train number?" } })
        : state({ message: "Pseudo train is verified", verifyEnabled: false, resetEnabled: true }) }) });
    renderScreen("VHYT12I?yrdTrkgYrd=HY&yrdSubLoc=T-10&fromPos=1&toPos=4"); await onScreen("VHYT12I");
    await waitFor(() => expect(field("Text4")).toHaveValue("<1101"));
    expect(mw.calls("/api/v1/yard-tracking/consist-verify/open")[0].body).toMatchObject({ yard: "HY", track: "T-10", fromPosition: 1, toPosition: 4 });
    expect(field("Text152")).toHaveValue("HY");
    await userEvent.type(field("Text2"), "345");
    await userEvent.click(button("Verify"));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("override the train number");
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => expect(field<HTMLTextAreaElement>("Multi-line_Edit1")).toHaveValue("Pseudo train is verified"));
    const posts = mw.calls("/api/v1/yard-tracking/consist-verify/verify");
    expect(posts.map(p => (p.body as { answers: Record<string, string> }).answers)).toEqual([{}, { override: "yes" }]);
    expect(posts[1].body).toMatchObject({ consist: "345" });
    expect(button("Verify")).toHaveAttribute("aria-disabled", "true");
    expect(button("Reset")).not.toHaveAttribute("aria-disabled");
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHYT09I", "VHYT01I", "VHYT12I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});
