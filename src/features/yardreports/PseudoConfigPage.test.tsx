import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const car = (no: string, extra: object = {}) => ({ car: no, leftEnd: "", rightEnd: "", type: "B1", ato: false, incident: false, status: "GO", homeYard: "CY", serviceable: true, ...extra });
const CONFIG = {
  yard: "CY", message: "", warnings: [],
  tracks: [{ track: "ST-07", description: "STORAGE 7" }, { track: "ALL", description: "" }],
  consists: [
    { consist: "532", dash: 1, display: "532-01", track: "T-95", indicator: "P", resettable: false,
      cars: [car("1001", { leftEnd: "<" }), car("1002"), car("1003", { rightEnd: ">" })] },
    { consist: "446", dash: 0, display: "446-X", track: "T-95", indicator: "C", resettable: true, cars: [car("3456", { status: "BO" })] },
  ],
};
const routes = (extra: Record<string, () => { status?: number; body?: unknown }> = {}) => fakeMiddleware({
  "GET /api/v1/yard-reports/pseudo-config/CY": () => ({ body: CONFIG }),
  "GET /api/v1/yard-reports/pseudo-config/CY/cars": () => ({ body: [car("4001", { rightEnd: ">" }), car("4002"), car("4003")] }),
  "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  ...extra,
});

async function open() {
  renderScreen("VHYT53I?yrdTrkgYrd=CY"); await onScreen("VHYT53I");
  await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")).toHaveLength(2));
}

describe("configure pseudo trains (old VHYT53I), drawn as the old screen", () => {
  it("lists the yard's consists; Include puts a consist's cars into the new pseudo from the starting car", async () => {
    routes();
    await open();
    expect(field("Text1")).toHaveValue("CY");
    expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0].slice(0, 5)).toEqual(["532-01", "T-95", "<1001", "1002", "1003>"]);
    await userEvent.click(screen.getByText("532-01"));
    expect(field("Text3")).toHaveValue("532");
    expect(field("Text4")).toHaveValue("3");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List21"), "2");   // from the second car: two cars
    expect(field("Text4")).toHaveValue("2");
    await userEvent.click(button("Include"));
    expect(field("Text9")).toHaveValue("1002");
    expect(field("Text91")).toHaveValue("1003>");
    await userEvent.click(screen.getByText("532-01"));
    await userEvent.click(button("Include"));
    expect(await screen.findByText(/already exist in the new pseudo train/)).toBeInTheDocument();
  });

  it("Add takes cars from a track; Create sends the new pseudo and reads the consists again", async () => {
    const mw = routes({ "POST /api/v1/yard-reports/pseudo-config/CY/consists": () => ({ body: { done: true, message: "Pseudo 777 created" } }) });
    await open();
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List11"), "1");     // ST-07
    await waitFor(() => expect(field("Text7")).toHaveValue("3"));
    await userEvent.click(button("Add"));
    expect(field("Text92")).toHaveValue("4003");
    await userEvent.type(field("Text2"), "777");
    await userEvent.click(button("Create Complete Pseudo"));
    expect(await screen.findByText("Pseudo 777 created")).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-reports/pseudo-config/CY/consists")[0].body).toMatchObject({ consist: "777", partial: false,
      cars: [{ car: "4001" }, { car: "4002" }, { car: "4003" }] });
    expect(mw.calls("/api/v1/yard-reports/pseudo-config/CY").length).toBe(2);
  });

  it("Reset is on only for a consist marked for it", async () => {
    const mw = routes({ "POST /api/v1/yard-reports/pseudo-config/CY/resets": () => ({ body: { done: true } }) });
    await open();
    expect(button("Reset")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("446-X"));
    await userEvent.click(button("Reset"));
    await waitFor(() => expect(mw.calls("/api/v1/yard-reports/pseudo-config/CY/resets")[0].body).toEqual({ consist: "446", track: "T-95", indicator: "C" }));
  });
});
