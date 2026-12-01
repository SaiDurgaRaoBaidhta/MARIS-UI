import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Consist Wash - Add (old VHCWA2I), drawn as the old screen", () => {
  const start = { washDate: "2026-11-14", yards: ["DY", "HY", "CY", "RY"], message: "Enter Data" };

  it("gets the consist's cars when the date is left and records the wash", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/consist-washes/consist": () => ({ body: { consist: "201", date: "2026-11-14", dashNo: 2, cars: ["1101", "1802", "1503"], found: true,
        alreadyWashed: false, message: "Enter Yard and Time Consist was Washed" } }),
      "POST /api/v1/car-wash/consist-washes": () => ({ body: { message: "Car Wash History Records Were Updated" } }),
    });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    await waitFor(() => expect(field("Text2")).toHaveValue("1503"));          // CAR-NO3
    expect(field("Text7")).toHaveValue("1101");
    expect(field("txtTodate")).toHaveValue("2");
    expect(mw.calls("/api/v1/car-wash/consist-washes/consist")[0].query.get("date")).toBe("2026-11-14");
    await userEvent.type(field("Text4"), "hy");
    await userEvent.type(field("Text1"), "0715");
    await userEvent.click(button("Update"));
    expect(await screen.findAllByText("Car Wash History Records Were Updated")).not.toHaveLength(0);
    expect(mw.calls("/api/v1/car-wash/consist-washes").at(-1)?.body).toEqual({ consist: "201", date: "2026-11-14", time: "0715", yard: "HY" });
  });

  it("does not offer Update for a consist already washed", async () => {
    fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/consist-washes/consist": () => ({ body: { consist: "201", date: "2026-11-14", dashNo: 2, cars: ["1101"], found: true,
        alreadyWashed: true, message: "This Consist Has Already Been Washed on the Date You Entered" } }),
    });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    await waitFor(() => expect(field("Text5")).toHaveValue("This Consist Has Already Been Washed on the Date You Entered"));
    await userEvent.type(field("Text4"), "HY"); await userEvent.type(field("Text1"), "0715");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Dummy Consist Wash - Add (old VHCWA3I), drawn as the old screen", () => {
  const start = { washDate: "2026-11-14", consist: "088", yards: ["DY", "HY", "CY", "RY"], message: "Please Enter Data" };

  it("checks the time when it is left, then records the cars", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/car-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: { time: "07:15:00", valid: true, message: "Enter Car numbers and press Update button to update" } }),
      "POST /api/v1/car-wash/car-washes": () => ({ body: { message: "Car Wash History records were updated. Enter more data.", cars: ["1101"] } }),
    });
    renderScreen("VHCWA3I"); await onScreen("VHCWA3I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    expect(field("txtFromdate")).toHaveValue("088");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text4"), "CY");
    await userEvent.type(field("Text1"), "0715"); await userEvent.tab();
    await waitFor(() => expect(field("Text1")).toHaveValue("07:15:00"));
    await userEvent.type(field("Text7"), "1101");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Car Wash History records were updated. Enter more data.")).toBeInTheDocument();
    const body = mw.calls("/api/v1/car-wash/car-washes").at(-1)?.body as { cars: string[]; consist: string; date: string; yard: string };
    expect(body.cars).toHaveLength(10);
    expect(body).toMatchObject({ consist: "088", date: "2026-11-14", yard: "CY" });
    expect(body.cars[0]).toBe("1101");
  });

  it("keeps Update off while the time is wrong, and marks an invalid car with B", async () => {
    let valid = false;
    fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/car-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: valid ? { time: "07:15:00", valid: true, message: "ok" } : { time: "25:01:00", valid: false, message: "THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE" } }),
      "POST /api/v1/car-wash/car-washes": () => ({ status: 400, body: { detail: "Car with B is invalid car number; Please re enter the correct car number", invalidBoxes: [3] } }),
    });
    renderScreen("VHCWA3I"); await onScreen("VHCWA3I");
    await userEvent.type(field("Text1"), "2501"); await userEvent.tab();
    expect(await screen.findByText("THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE")).toBeInTheDocument();
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    valid = true;
    await userEvent.clear(field("Text1")); await userEvent.type(field("Text1"), "0715"); await userEvent.tab();
    await waitFor(() => expect(button("Update")).not.toHaveAttribute("aria-disabled", "true"));
    await userEvent.type(field("Text2"), "9999");
    await userEvent.click(button("Update"));
    expect(await screen.findByText(/Car with B is invalid car number/)).toBeInTheDocument();
    await waitFor(() => expect(field("Text17")).toHaveValue("B"));            // BAD3
  });

  it("are the pages of the old screens", () => { for (const c of ["VHCWA2I", "VHCWA3I"]) expect(CLEAN_PAGES[c]).toBeDefined(); });
});
