import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const DEFAULTS = { yards: ["CY", "DY", "HY", "RY"], yard: "HY", date: "11-10-2026", time: "10.15", maxCars: 20 };
const base = { "GET /api/v1/car-bright/thorough-cleanings/defaults": () => ({ body: DEFAULTS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Car Thorough Clean Processing (old VHCBP1I), drawn as the old screen", () => {
  it("opens with the old screen's yard, revenue date and time", async () => {
    fakeMiddleware(base);
    renderScreen("VHCBP1I"); await onScreen("VHCBP1I");
    await waitFor(() => expect(field("txtDate")).toHaveValue("11-10-2026"));
    expect(field("txtTime")).toHaveValue("10.15");
    expect(field<HTMLSelectElement>("Drop-down_List1").selectedOptions[0].textContent).toBe("HY");
  });

  it("adds the cars entered and starts again", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/car-bright/thorough-cleanings": () => ({ body: { message: "Car Thorough Cleaing records added successfully", cars: 2 } }) });
    renderScreen("VHCBP1I"); await onScreen("VHCBP1I");
    await waitFor(() => expect(field("txtDate")).toHaveValue("11-10-2026"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.clear(field("txtTime")); await userEvent.type(field("txtTime"), "09:30");
    await userEvent.type(field("txtCar1"), "1101");
    await userEvent.type(field("txtCar3"), "1102");
    await userEvent.click(button("Add"));
    expect(await screen.findByText("Car Thorough Cleaing records added successfully")).toBeInTheDocument();
    const body = mw.calls("/api/v1/car-bright/thorough-cleanings")[0].body as { yard: string; time: string; cars: string[] };
    expect(body.yard).toBe("CY");
    expect(body.time).toBe("09:30");
    expect(body.cars.slice(0, 3)).toEqual(["1101", "", "1102"]);
    await waitFor(() => expect(field("txtCar1")).toHaveValue(""));
  });

  it("shows the old screen's joined messages when the add is refused", async () => {
    fakeMiddleware({ ...base, "POST /api/v1/car-bright/thorough-cleanings": () => ({ status: 400, body: { detail: "Time cannot be blank, First car no field cannot be blank" } }) });
    renderScreen("VHCBP1I"); await onScreen("VHCBP1I");
    await userEvent.click(button("Add"));
    expect(await screen.findByText(/First car no field cannot be blank/)).toBeInTheDocument();
  });

  it("is the page of the old screen", () => { expect(CLEAN_PAGES.VHCBP1I).toBeDefined(); });
});
